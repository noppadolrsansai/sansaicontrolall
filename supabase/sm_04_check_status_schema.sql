-- sm_04_check_status_schema.sql
-- ใช้ตรวจ (อ่านอย่างเดียว ไม่แก้ข้อมูล) ว่าฐานข้อมูลรองรับสถานะใหม่ "กำลังตรวจสอบ" (inspecting) หรือยัง
-- รันใน Supabase > SQL Editor แล้วนำผลลัพธ์ทั้ง 5 ส่วนมาให้ดู เพื่อเขียน migration ที่ตรงกับโครงสร้างจริง

-- 1) ตารางของระบบ
select table_name from information_schema.tables
where table_schema = 'public' and table_name like 'sm\_%' order by 1;

-- 2) ค่า enum ที่เกี่ยวกับสถานะ (ถ้า status เป็นชนิด enum)
select t.typname, e.enumlabel
from pg_type t join pg_enum e on e.enumtypid = t.oid
order by t.typname, e.enumsortorder;

-- 3) check constraint ที่อ้างถึง status
select conrelid::regclass as tbl, conname, pg_get_constraintdef(oid) as def
from pg_constraint
where contype = 'c' and connamespace = 'public'::regnamespace
  and pg_get_constraintdef(oid) ilike '%status%';

-- 4) ฟังก์ชันที่ควบคุมการเปลี่ยนสถานะและสิทธิ์
select proname, pg_get_functiondef(oid) as def
from pg_proc
where pronamespace = 'public'::regnamespace
  and proname in ('sm_api_move_ticket', 'sm_api_bootstrap', 'sm_api_create_ticket', 'sm_api_track', 'sm_api_public_repairs', 'sm_api_dashboard');

-- 5) จำนวนใบงานแยกตามสถานะ (ถ้าตารางชื่อ sm_tickets ให้เอาเครื่องหมายคอมเมนต์ออก)
-- select status, count(*) from public.sm_tickets group by 1 order by 2 desc;
