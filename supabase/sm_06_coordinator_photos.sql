-- sm_06_coordinator_photos.sql
-- ผู้ประสานงาน (coordinator) ลบรูปในใบงานได้เหมือนผู้ดูแลระบบ
-- ใช้กับโปรเจกต์ xfqhyuxljqvgemrjpain แล้ว (migration sm_06_coordinator_photos)
-- หมายเหตุ: รหัสผ่าน admin ตั้งแยกต่างหาก ไม่เก็บไว้ในไฟล์นี้ (ไฟล์อยู่ใน GitHub)
CREATE OR REPLACE FUNCTION public.sm_api_remove_photo(p_token text, p_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare u sm_users; p sm_photos; t sm_tickets; begin u:=sm_h_auth(p_token); select * into p from sm_photos where id=p_id; if not found then raise exception 'ไม่พบรูปนี้'; end if; t:=sm_h_load(p_token,p.ticket_id,false);
 if not (u.role in ('admin','coordinator') or p.uploaded_by=u.id) then raise exception 'ลบได้เฉพาะรูปที่ตัวเองแนบ'; end if; delete from sm_photos where id=p_id; perform sm_h_ev(t.id,u.id,'photo',null,null,'ลบรูป'||case p.kind when 'before' then 'ก่อนซ่อม' else 'หลังซ่อม' end); return p.drive_id; end$function$;
