import { createClient } from 'npm:@supabase/supabase-js@2'
const ST: Record<string, string> = { new: 'รอรับเรื่อง', accepted: 'รับเรื่องแล้ว', in_progress: 'กำลังซ่อม', waiting_parts: 'รออะไหล่/จัดซื้อ', outsourced: 'ส่งซ่อมภายนอก', ready_return: 'ซ่อมเสร็จ รอส่งคืน', closed: 'ปิดงาน', unrepairable: 'ซ่อมไม่ได้/เสนอจำหน่าย', inspecting: 'กำลังตรวจสอบ' }
const hex = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, '0')).join('')
const ago = (d: string) => { const m = Math.floor((Date.now() - +new Date(d)) / 6e4), D = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60); return D ? `${D} วัน ${h} ชม.` : h ? `${h} ชม.` : `${m} นาที` }
// Webhook ของ LINE: บันทึกคนที่ทักมา + คำสั่งจาก Rich Menu ("เข้าระบบ", "ตารางงานของฉัน")
Deno.serve(async (req) => {
  const body = await req.text()
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: cfg } = await sb.from('sm_line_settings').select('key,value')
  const c = Object.fromEntries((cfg || []).map((x) => [x.key, x.value]))
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', enc.encode(c.messaging_channel_secret || ''), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(body)))))
  if (!c.messaging_channel_secret || sig !== req.headers.get('x-line-signature')) return new Response('bad signature', { status: 401 })
  const H = { Authorization: 'Bearer ' + c.messaging_access_token, 'Content-Type': 'application/json' }
  const reply = (tok: string, text: string) => fetch('https://api.line.me/v2/bot/message/reply', { method: 'POST', headers: H, body: JSON.stringify({ replyToken: tok, messages: [{ type: 'text', text }] }) })
  for (const e of JSON.parse(body).events || []) {
    const uid = e.source?.userId
    if (!uid || !['follow', 'message'].includes(e.type)) continue
    const txt = (e.type === 'message' && e.message?.type === 'text' ? String(e.message.text) : '').trim()
    const { data: ex } = await sb.from('sm_line_inbox').select('line_user_id').eq('line_user_id', uid).maybeSingle()
    const p = await fetch('https://api.line.me/v2/bot/profile/' + uid, { headers: H }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
    await sb.from('sm_line_inbox').upsert({ line_user_id: uid, display_name: p.displayName, picture_url: p.pictureUrl, last_seen: new Date().toISOString(), last_text: txt.slice(0, 80) || null })
    const { data: m } = await sb.from('sm_line_map').select('user_id').eq('line_user_id', uid).maybeSingle()
    if (txt === 'เข้าระบบ' || txt === 'ตารางงานของฉัน') {
      if (!m) { await reply(e.replyToken, 'LINE นี้ยังไม่ได้กำหนดบทบาท กรุณาแจ้งผู้ดูแลระบบ'); continue }
      if (txt === 'เข้าระบบ') {
        if (!c.site_url) { await reply(e.replyToken, 'ระบบยังไม่ได้ตั้งค่าที่อยู่เว็บ กรุณาแจ้งผู้ดูแลระบบ'); continue }
        const tok = [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, '0')).join('')
        await sb.from('sm_line_otp').insert({ token_hash: await hex(tok), user_id: m.user_id, expires_at: new Date(Date.now() + 10 * 6e4).toISOString() })
        await reply(e.replyToken, `เข้าสู่ระบบงานซ่อม (ลิงก์ใช้ได้ครั้งเดียว ภายใน 10 นาที อย่าส่งต่อ)\n${c.site_url.replace(/\/$/, '')}/?lt=${tok}`)
      } else {
        const { data: usr } = await sb.from('sm_users').select('role,status').eq('id', m.user_id).maybeSingle()
        if (!usr || usr.status !== 'active') { await reply(e.replyToken, 'บัญชีของท่านถูกปิดใช้งาน กรุณาแจ้งผู้ดูแลระบบ'); continue }
        if (usr.role !== 'technician') {
          // admin / ผู้ประสานงาน / ผู้บริหาร: สรุปภาพรวมงานค้าง (งานที่แจกให้ทีมแล้วไม่นับเป็น "ยังไม่มอบหมาย")
          const { data: all } = await sb.from('sm_tickets').select('no,title,status,assigned_to,team_id,due_date,created_at').not('status', 'in', '(closed,unrepairable)').order('created_at', { ascending: true }).limit(500)
          const today = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10)
          const o = all || [], un = o.filter((t) => !t.assigned_to && !t.team_id).length, od = o.filter((t) => t.due_date && t.due_date < today && t.status !== 'ready_return').length
          await reply(e.replyToken, o.length ? `📊 ภาพรวมงานซ่อม\nงานค้างทั้งหมด ${o.length} · ยังไม่มอบหมาย ${un} · เกินกำหนด ${od}\n\nงานค้างนานที่สุด\n` + o.slice(0, 5).map((t) => `🔧 ${t.no} ${t.title}\n   ${ST[t.status] || t.status} · ค้าง ${ago(t.created_at)}`).join('\n\n') + '\n\nพิมพ์ "เข้าระบบ" เพื่อเปิดแดชบอร์ด' : 'ตอนนี้ไม่มีงานค้าง')
          continue
        }
        // ช่าง: งานที่มอบหมายให้ตัวเอง + งานของทีมที่สังกัด
        const { data: tm } = await sb.from('sm_team_members').select('team_id').eq('user_id', m.user_id)
        const tids = (tm || []).map((x) => x.team_id)
        let q = sb.from('sm_tickets').select('no,title,location,status,priority,team_id,created_at,updated_at').not('status', 'in', '(closed,unrepairable)').order('updated_at', { ascending: false }).limit(8)
        q = tids.length ? q.or(`assigned_to.eq.${m.user_id},team_id.in.(${tids.join(',')})`) : q.eq('assigned_to', m.user_id)
        const { data: tk } = await q
        await reply(e.replyToken, tk?.length ? `📋 งานของฉัน (${tk.length} รายการล่าสุด)\n\n` + tk.map((t) => `${t.priority === 'urgent' ? '🔴' : '🔧'} ${t.no} ${t.title}\n   ${t.location || '-'} · ${ST[t.status] || t.status}${t.team_id ? ' · งานทีม' : ''} · ค้าง ${ago(t.created_at)}`).join('\n\n') + '\n\nพิมพ์ "เข้าระบบ" เพื่อเปิดระบบรายงานงาน' : 'ตอนนี้ไม่มีงานที่ได้รับมอบหมาย')
      }
    } else if (!ex && e.replyToken) await reply(e.replyToken, 'ลงทะเบียนรับแจ้งเตือนงานซ่อมแล้ว กรุณาแจ้งผู้ดูแลระบบเพื่อกำหนดบทบาทของท่าน')
  }
  return new Response('ok')
})
