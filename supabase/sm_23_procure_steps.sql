-- sm_23: ปรับขั้นตอนพัสดุ (รออะไหล่) — รันบน Supabase แล้วเมื่อ 2026-12-17 ไม่ต้องรันซ้ำ
--   pending(ได้รับต้นเรื่องแล้ว) → requested(ระหว่างเสนอ) → ordered(ได้รับอนุมัติ) → awaiting(รออะไหล่) → received(เสร็จสิ้นกระบวนการ)
--   เลิกใช้เลขที่ PR (คอลัมน์ pr_no ยังเก็บไว้ ข้อมูลเดิมไม่หาย) · "วันที่คาดว่าจะได้รับ" เปลี่ยนชื่อเป็น "วันที่ครบกำหนด"
alter table sm_procure drop constraint sm_procure_step_ok;
alter table sm_procure add constraint sm_procure_step_ok check (
 (kind='parts' and step in ('pending','requested','ordered','awaiting','received'))
 or (kind='outsource' and step in ('pending','sent','returned')));
-- ฟังก์ชัน sm_api_procure_save: รับ step 'awaiting', ไม่รับ/ไม่แสดง pr_no, ต้องระบุร้านค้าเมื่อ ordered/awaiting/sent,
-- ข้อความบันทึกเหตุการณ์ใช้ชื่อสถานะใหม่และคำว่า "ครบกำหนด" (ดูนิยามล่าสุดได้จาก pg_get_functiondef ในฐานข้อมูล)
