import { createClient } from 'npm:@supabase/supabase-js@2'
// Webhook ของ LINE: ตรวจลายเซ็น แล้วบันทึก userId ของคนที่เพิ่มเพื่อน/ทักมา ลง sm_line_inbox เพื่อให้แอดมินผูกกับช่าง
Deno.serve(async (req) => {
  const body = await req.text()
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: cfg } = await sb.from('sm_line_settings').select('key,value').in('key', ['messaging_channel_secret', 'messaging_access_token'])
  const c = Object.fromEntries((cfg || []).map((x) => [x.key, x.value]))
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', enc.encode(c.messaging_channel_secret || ''), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(body)))))
  if (!c.messaging_channel_secret || sig !== req.headers.get('x-line-signature')) return new Response('bad signature', { status: 401 })
  const H = { Authorization: 'Bearer ' + c.messaging_access_token, 'Content-Type': 'application/json' }
  for (const e of JSON.parse(body).events || []) {
    const uid = e.source?.userId
    if (!uid || !['follow', 'message'].includes(e.type)) continue
    const { data: ex } = await sb.from('sm_line_inbox').select('line_user_id').eq('line_user_id', uid).maybeSingle()
    const p = await fetch('https://api.line.me/v2/bot/profile/' + uid, { headers: H }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
    await sb.from('sm_line_inbox').upsert({ line_user_id: uid, display_name: p.displayName, picture_url: p.pictureUrl, last_seen: new Date().toISOString(), last_text: e.type === 'message' ? e.message?.text?.slice(0, 80) : null })
    if (!ex && e.replyToken) await fetch('https://api.line.me/v2/bot/message/reply', { method: 'POST', headers: H,
      body: JSON.stringify({ replyToken: e.replyToken, messages: [{ type: 'text', text: 'ลงทะเบียนรับแจ้งเตือนงานซ่อมแล้ว กรุณาแจ้งผู้ดูแลระบบเพื่อผูกกับบัญชีช่างของท่าน' }] }) })
  }
  return new Response('ok')
})
