import { createClient } from 'npm:@supabase/supabase-js@2'
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type' }
// เข้าสู่ระบบด้วย LINE Login: แลก code -> ตรวจ id_token -> หา user ที่ผูก LINE ID -> ขอ session token จาก RPC
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const j = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } })
  try {
    const { code, redirect_uri } = await req.json()
    const cid = Deno.env.get('LINE_LOGIN_CHANNEL_ID')!, sec = Deno.env.get('LINE_LOGIN_CHANNEL_SECRET')!
    if (!cid || !sec) return j({ error: 'ยังไม่ได้ตั้งค่า LINE Login' }, 500)
    const tk = await fetch('https://api.line.me/oauth2/v2.1/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri, client_id: cid, client_secret: sec }) })
    const t = await tk.json(); if (!tk.ok || !t.id_token) return j({ error: 'LINE ปฏิเสธรหัส (code) ลองใหม่อีกครั้ง' }, 401)
    const vf = await fetch('https://api.line.me/oauth2/v2.1/verify', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ id_token: t.id_token, client_id: cid }) })
    const p = await vf.json(); if (!vf.ok || !p.sub) return j({ error: 'ตรวจสอบตัวตน LINE ไม่ผ่าน' }, 401)
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const { data: m } = await sb.from('sm_line_map').select('user_id').eq('line_user_id', p.sub).maybeSingle()
    if (!m) return j({ error: 'LINE นี้ยังไม่ได้ผูกกับบัญชีช่าง ติดต่อผู้ดูแลระบบ' }, 403)
    const { data, error } = await sb.rpc('sm_api_login_line', { p_user_id: m.user_id })
    if (error || !data?.ok) return j({ error: data?.error || 'บัญชีนี้เข้าใช้งานไม่ได้ (ต้องเป็นช่างที่อนุมัติแล้ว)' }, 403)
    return j({ token: data.token })
  } catch (e) { return j({ error: String(e) }, 500) }
})
