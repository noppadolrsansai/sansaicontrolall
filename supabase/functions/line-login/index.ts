import { createClient } from 'npm:@supabase/supabase-js@2'
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type' }
const hex = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, '0')).join('')
// เข้าสู่ระบบช่างผ่าน LINE: (ก) lt = ลิงก์ใช้ครั้งเดียวที่บอทส่งให้ หรือ (ข) code = LINE Login (ต้องมี LINE Login channel)
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const j = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } })
  try {
    const { lt, code, redirect_uri } = await req.json()
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    let uid: string | undefined
    if (lt) {
      const h = await hex(String(lt))
      const { data: o } = await sb.from('sm_line_otp').update({ used: true }).eq('token_hash', h).eq('used', false).gt('expires_at', new Date().toISOString()).select('user_id').maybeSingle()
      if (!o) return j({ error: 'ลิงก์หมดอายุหรือถูกใช้แล้ว พิมพ์ "เข้าระบบ" ใน LINE เพื่อขอลิงก์ใหม่' }, 401)
      uid = o.user_id
    } else if (code) {
      const { data: cfg } = await sb.from('sm_line_settings').select('key,value').in('key', ['login_channel_id', 'login_channel_secret'])
      const c = Object.fromEntries((cfg || []).map((x) => [x.key, x.value]))
      if (!c.login_channel_id || !c.login_channel_secret) return j({ error: 'ยังไม่ได้ตั้งค่า LINE Login' }, 500)
      const tk = await fetch('https://api.line.me/oauth2/v2.1/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri, client_id: c.login_channel_id, client_secret: c.login_channel_secret }) })
      const t = await tk.json(); if (!tk.ok || !t.id_token) return j({ error: 'LINE ปฏิเสธรหัส ลองใหม่อีกครั้ง' }, 401)
      const vf = await fetch('https://api.line.me/oauth2/v2.1/verify', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ id_token: t.id_token, client_id: c.login_channel_id }) })
      const p = await vf.json(); if (!vf.ok || !p.sub) return j({ error: 'ตรวจสอบตัวตน LINE ไม่ผ่าน' }, 401)
      const { data: m } = await sb.from('sm_line_map').select('user_id').eq('line_user_id', p.sub).maybeSingle()
      if (!m) return j({ error: 'LINE นี้ยังไม่ได้ผูกกับบัญชีช่าง ติดต่อผู้ดูแลระบบ' }, 403)
      uid = m.user_id
    } else return j({ error: 'bad request' }, 400)
    const { data, error } = await sb.rpc('sm_api_login_line', { p_user_id: uid })
    if (error || !data?.ok) return j({ error: data?.error || 'เข้าสู่ระบบไม่สำเร็จ' }, 403)
    return j({ token: data.token })
  } catch (e) { return j({ error: String(e) }, 500) }
})
