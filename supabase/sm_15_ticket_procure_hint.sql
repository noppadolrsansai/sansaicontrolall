-- sm_15_ticket_procure_hint.sql (รันบนโปรเจกต์ xfqhyuxljqvgemrjpain แล้ว ผ่าน migration sm_15_ticket_procure_hint)
-- ให้ข้อมูลใบงานทุกใบมี proc_step / proc_eta เพื่อให้ช่างเห็นความคืบหน้าพัสดุบนการ์ด "งานของฉัน"
create or replace function sm_h_tj(t sm_tickets) returns jsonb language sql stable set search_path to 'public' as $$
 select to_jsonb(t)||jsonb_build_object('reporter_name',(select display_name from sm_users where id=t.reporter_id),'reporter_dept',(select department from sm_users where id=t.reporter_id),'assignee_name',(select display_name from sm_users where id=t.assigned_to),
  'photos_before',(select count(*) from sm_photos where ticket_id=t.id and kind='before'),'photos_after',(select count(*) from sm_photos where ticket_id=t.id and kind='after'),'photos_form',(select count(*) from sm_photos where ticket_id=t.id and kind='form'),
  'proc_step',(select step from sm_procure where ticket_id=t.id),'proc_eta',(select expected_date from sm_procure where ticket_id=t.id)) $$;
