-- sm_16: เจ้าหน้าที่พัสดุแนบรูป/เอกสารประกอบ (kind = 'procure') · ไม่บังคับ
-- Applied to project xfqhyuxljqvgemrjpain (2026-12-16)
-- สิทธิ์แนบ: procurement (เฉพาะงานที่มีข้อมูลพัสดุ sm_procure), admin, coordinator · สูงสุด 12 ไฟล์
alter table sm_photos drop constraint if exists sm_photos_kind_check;
alter table sm_photos add constraint sm_photos_kind_check check (kind in ('before','after','form','procure'));

create or replace function public.sm_api_check_upload(p_token text, p_ticket uuid, p_kind text)
returns text language plpgsql security definer set search_path to 'public','extensions' as $f$
declare u sm_users; t sm_tickets; begin u:=sm_h_auth(p_token); t:=sm_h_load(p_token,p_ticket,false);
 if p_kind not in ('before','after','form','procure') then raise exception 'ประเภทรูปไม่ถูกต้อง'; end if;
 if p_kind='procure' then
  if not (u.role in ('admin','coordinator') or (u.role='procurement' and exists(select 1 from sm_procure where ticket_id=t.id))) then raise exception 'ไม่มีสิทธิ์แนบไฟล์พัสดุในงานนี้'; end if;
 else
  if p_kind='after' and not sm_h_work(u,t) then raise exception 'เฉพาะช่างผู้รับผิดชอบเท่านั้นที่แนบรูปหลังซ่อมได้'; end if;
  if p_kind in ('before','form') and not (sm_h_work(u,t) or t.reporter_id=u.id) then raise exception 'ไม่มีสิทธิ์แนบรูปในงานนี้'; end if;
 end if;
 if (select count(*) from sm_photos where ticket_id=t.id and kind=p_kind)>=12 then raise exception 'แนบได้สูงสุด 12 ไฟล์ต่อประเภท'; end if; return t.no; end$f$;

create or replace function public.sm_api_add_photo(p_token text, p_ticket uuid, p_kind text, p_drive_id text, p_name text)
returns jsonb language plpgsql security definer set search_path to 'public','extensions' as $f$
declare u sm_users; p sm_photos; begin u:=sm_h_auth(p_token); perform sm_api_check_upload(p_token,p_ticket,p_kind);
 insert into sm_photos(ticket_id,kind,drive_id,name,uploaded_by) values (p_ticket,p_kind,p_drive_id,left(coalesce(p_name,''),200),u.id) returning * into p; update sm_tickets set updated_at=now() where id=p_ticket;
 perform sm_h_ev(p_ticket,u.id,'photo',null,null,case p_kind when 'before' then 'แนบรูปก่อนซ่อม' when 'form' then 'แนบรูปใบแจ้งซ่อม' when 'procure' then 'แนบไฟล์พัสดุ' else 'แนบรูปหลังซ่อม' end);
 return jsonb_build_object('id',p.id,'kind',p.kind,'drive_id',p.drive_id,'name',p.name,'uploaded_by',p.uploaded_by,'by_name',u.display_name,'created_at',p.created_at); end$f$;

create or replace function public.sm_api_remove_photo(p_token text, p_id uuid)
returns text language plpgsql security definer set search_path to 'public','extensions' as $f$
declare u sm_users; p sm_photos; t sm_tickets; begin u:=sm_h_auth(p_token); select * into p from sm_photos where id=p_id; if not found then raise exception 'ไม่พบรูปนี้'; end if; t:=sm_h_load(p_token,p.ticket_id,false);
 if not (u.role in ('admin','coordinator') or p.uploaded_by=u.id) then raise exception 'ลบได้เฉพาะไฟล์ที่ตัวเองแนบ'; end if; delete from sm_photos where id=p_id;
 perform sm_h_ev(t.id,u.id,'photo',null,null,'ลบ'||case p.kind when 'before' then 'รูปก่อนซ่อม' when 'form' then 'รูปใบแจ้งซ่อม' when 'procure' then 'ไฟล์พัสดุ' else 'รูปหลังซ่อม' end); return p.drive_id; end$f$;
