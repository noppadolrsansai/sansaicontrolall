import { createClient } from 'npm:@supabase/supabase-js@2'
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type' }
const PR: Record<string, string> = { low: 'ต่ำ', normal: 'ปกติ', high: 'สูง', urgent: 'ด่วน' }
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const j = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } })
  try {
    const b = await req.json()
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    // ยืนยันตัวตนด้วย token ของระบบ: admin ทำได้ทุกอย่าง, ผู้ประสานงานทำได้เฉพาะ status / notify_assign
    const { data: boot, error } = await sb.rpc('sm_api_bootstrap', { p_token: b.token })
    const role = boot?.me?.role
    if (error || !['admin', 'coordinator'].includes(role)) return j({ error: 'ต้องเป็นผู้ดูแลระบบ' }, 403)
    if (role !== 'admin' && !['status', 'notify_assign'].includes(b.action)) return j({ error: 'ต้องเป็นผู้ดูแลระบบ' }, 403)
    const { data: cfg } = await sb.from('sm_line_settings').select('key,value')
    const c = Object.fromEntries((cfg || []).map((x) => [x.key, x.value]))
    const TOKEN = c.messaging_access_token || Deno.env.get('LINE_CHANNEL_ACCESS_TOKEN')
    const push = async (to: string, text: string, kind: string, no?: string) => {
      if (!TOKEN) return { sent: false, error: 'ยังไม่ได้ตั้ง Channel access token' }
      if (!to) return { sent: false, error: 'ไม่มี LINE ID ปลายทาง' }
      const r = await fetch('https://api.line.me/v2/bot/message/push', { method: 'POST',
        headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
        body: JSON.stringify({ to, messages: [{ type: 'text', text }] }) })
      const detail = r.ok ? '' : await r.text()
      await sb.from('sm_line_log').insert({ kind, to_id: to, ticket_no: no, ok: r.ok, detail })
      return r.ok ? { sent: true } : { sent: false, error: detail }
    }
    if (b.action === 'status') {
      const { data } = await sb.from('sm_line_map').select('*')
      return j({ configured: !!TOKEN, secret: !!c.messaging_channel_secret, site_url: c.site_url || '', login: !!(c.login_channel_id && c.login_channel_secret), webhook: Deno.env.get('SUPABASE_URL') + '/functions/v1/line-webhook', map: Object.fromEntries((data || []).map((x) => [x.user_id, x.line_user_id])) })
    }
    if (b.action === 'inbox') {
      const { data } = await sb.from('sm_line_inbox').select('*').order('last_seen', { ascending: false }).limit(40)
      return j({ inbox: data || [] })
    }
    if (b.action === 'log') {
      const { data } = await sb.from('sm_line_log').select('kind,to_id,ticket_no,ok,detail,created_at').order('id', { ascending: false }).limit(40)
      return j({ log: data || [] })
    }
    if (b.action === 'save_settings') {
      const ok = ['messaging_access_token', 'messaging_channel_secret', 'site_url', 'login_channel_id', 'login_channel_secret']
      const rows = Object.entries(b.values || {}).filter(([k, v]) => ok.includes(k) && typeof v === 'string' && v.trim()).map(([key, v]) => ({ key, value: String(v).trim() }))
      if (rows.length) await sb.from('sm_line_settings').upsert(rows)
      return j({ ok: true, saved: rows.length })
    }
    if (b.action === 'save_map') {
      if (!b.line_user_id) await sb.from('sm_line_map').delete().eq('user_id', b.user_id)
      else await sb.from('sm_line_map').upsert({ user_id: b.user_id, line_user_id: b.line_user_id, updated_at: new Date().toISOString() })
      return j({ ok: true })
    }
    // กำหนดบทบาทให้ LINE ID: สร้างบัญชีใหม่จากชื่อ LINE หรือผูก/เปลี่ยนบทบาทบัญชีเดิม (เฉพาะผู้ดูแลระบบ)
    if (b.action === 'bind_role') {
      const { data, error: e } = await sb.rpc('sm_line_bind', { p_line: b.line_user_id, p_role: b.role, p_user: b.user_id || null, p_name: b.name || null, p_actor: boot.me.id })
      return e ? j({ error: e.message }, 400) : j(data)
    }
    if (b.action === 'unbind') {
      const { data, error: e } = await sb.rpc('sm_line_unbind', { p_line: b.line_user_id, p_actor: boot.me.id })
      return e ? j({ error: e.message }, 400) : j(data)
    }
    if (b.action === 'test') return j(await push(b.to, b.text || 'ทดสอบ', 'test'))
    if (b.action === 'notify_assign') {
      const { data } = await sb.from('sm_line_map').select('line_user_id').eq('user_id', b.tech_id).maybeSingle()
      const t = b.ticket
      const text = `🔧 งานซ่อมใหม่ที่ได้รับมอบหมาย\nเลขที่: ${t.no}\nอาการ: ${t.title}\nสถานที่: ${t.location || '-'}\nความสำคัญ: ${PR[t.priority] || t.priority}`
      return j(await push(data?.line_user_id, text, 'assign', t.no))
    }
    return j({ error: 'unknown action' }, 400)
  } catch (e) { return j({ error: String(e) }, 500) }
})
