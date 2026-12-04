-- sm_10_auto_accept_on_assign.sql  (ใช้กับโปรเจกต์ xfqhyuxljqvgemrjpain แล้ว ผ่าน migration sm_10_auto_accept_on_assign)
-- มอบหมายช่างให้ใบงานสถานะ "แจ้งซ่อม" (new) -> เปลี่ยนเป็น "รับเรื่องแล้ว" (accepted) อัตโนมัติ
-- ทำงานเฉพาะตอนสร้างใบงานที่มีช่างอยู่แล้ว หรือตอนเปลี่ยนค่า assigned_to เท่านั้น (ย้ายกลับเป็น "แจ้งซ่อม" ด้วยมือได้ตามเดิม)
-- ไม่ต้องรันซ้ำ
create or replace function public.sm_trg_auto_accept()
returns trigger language plpgsql set search_path to 'public','extensions' as $f$
begin
  if new.assigned_to is not null and new.status = 'new'
     and (tg_op = 'INSERT' or new.assigned_to is distinct from old.assigned_to) then
    new.status := 'accepted';
    new.accepted_at := coalesce(new.accepted_at, now());
  end if;
  return new;
end $f$;
revoke all on function public.sm_trg_auto_accept() from public, anon, authenticated;
drop trigger if exists sm_auto_accept on public.sm_tickets;
create trigger sm_auto_accept before insert or update of assigned_to on public.sm_tickets
for each row execute function public.sm_trg_auto_accept();
