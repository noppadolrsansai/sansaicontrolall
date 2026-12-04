-- ต้องเขียนให้ตรงกับตาราง session/ผู้ใช้เดิมของระบบ (ดูจากฟังก์ชัน sm_api_login ที่มีอยู่)
-- ฟังก์ชันนี้ต้อง: หา user ตาม p_user_id, ต้อง role='technician' และ status='active',
-- สร้าง session token แบบเดียวกับ sm_api_login แล้วคืน {"ok":true,"token":"..."} (หรือ {"ok":false,"error":"..."})
create or replace function sm_api_login_line(p_user_id text) returns jsonb
language plpgsql security definer as $$
begin
  raise exception 'TODO: คัดลอกส่วนสร้าง session จาก sm_api_login';
end $$;
-- สำคัญ: เรียกได้เฉพาะ Edge Function (service role) ห้ามให้ anon เรียก ไม่งั้นใครก็ล็อกอินเป็นช่างได้
revoke all on function sm_api_login_line(text) from public, anon, authenticated;
grant execute on function sm_api_login_line(text) to service_role;
