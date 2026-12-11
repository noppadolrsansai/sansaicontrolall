-- sm_12_avatar.sql  (ใช้กับโปรเจกต์ xfqhyuxljqvgemrjpain แล้ว ผ่าน migration sm_12_avatar)
-- เพิ่ม "รูปประจำตัว" ของผู้ใช้แต่ละไอดี
--   sm_users.avatar  text  (ว่างได้) เก็บเป็น data URL แบบ JPEG ขนาดเล็ก (ฝั่งเว็บย่อเหลือ 192x192 ก่อนส่ง)
--   sm_h_uj          เพิ่มคีย์ avatar ในข้อมูลผู้ใช้ (me / login / รายการผู้ใช้ของแอดมิน)
--   sm_api_set_avatar(p_token, p_avatar)  ผู้ใช้เปลี่ยน/ลบรูปของ "ตัวเอง" เท่านั้น (ส่งค่าว่างเพื่อลบรูป)
ALTER TABLE public.sm_users ADD COLUMN IF NOT EXISTS avatar text;

CREATE OR REPLACE FUNCTION public.sm_h_uj(u sm_users)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'extensions'
AS $function$ select jsonb_build_object('id',u.id,'username',u.username,'display_name',u.display_name,'role',u.role,'department',u.department,'phone',u.phone,'must_change',u.must_change,'avatar',u.avatar) $function$;

CREATE OR REPLACE FUNCTION public.sm_api_set_avatar(p_token text, p_avatar text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare u sm_users; a text; begin
  u:=sm_h_auth(p_token); a:=nullif(trim(coalesce(p_avatar,'')),'');
  if a is not null then
    if a !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' then raise exception 'รูปต้องเป็นไฟล์ภาพ JPEG'; end if;
    if length(a)>80000 then raise exception 'รูปใหญ่เกินไป กรุณาเลือกรูปอื่น'; end if;
  end if;
  update sm_users set avatar=a where id=u.id;
  return jsonb_build_object('ok',true,'avatar',a);
end$function$;
