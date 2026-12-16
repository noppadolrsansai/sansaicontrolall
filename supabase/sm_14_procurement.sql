-- sm_14_procurement.sql
-- เพิ่มบทบาท "เจ้าหน้าที่พัสดุ" (procurement) สำหรับงานที่อยู่ในสถานะ รออะไหล่/รอจัดซื้อ และ ส่งซ่อมภายนอก
--  * พัสดุเห็นเฉพาะใบงานที่อยู่ในสถานะดังกล่าว (และงานที่เคยผ่านขั้นพัสดุ) ไม่เห็นงานอื่น
--  * พัสดุบันทึกความคืบหน้าจัดซื้อ/ส่งซ่อมภายนอกได้ แต่เปลี่ยนสถานะใบงานเองไม่ได้ (ช่างยังเป็นผู้กด "อะไหล่พร้อม เริ่มซ่อม")
--  * ระบบสร้างรายการพัสดุให้อัตโนมัติเมื่อใบงานเข้าสถานะรออะไหล่/ส่งซ่อมภายนอก และแจ้งเตือนพัสดุทุกคน
--  * ทุกบทบาทเห็นความคืบหน้าพัสดุในหน้ารายละเอียดใบงาน

-- 1) บทบาทใหม่
alter table sm_users drop constraint if exists sm_users_role_check;
alter table sm_users add constraint sm_users_role_check
  check (role in ('reporter','technician','coordinator','admin','executive','procurement'));

-- 2) ตารางข้อมูลพัสดุ (หนึ่งแถวต่อหนึ่งใบงาน)
create table if not exists sm_procure(
  ticket_id uuid primary key references sm_tickets(id) on delete cascade,
  kind text not null check (kind in ('parts','outsource')),
  step text not null default 'pending',
  pr_no text not null default '',
  po_no text not null default '',
  vendor text not null default '',
  items text not null default '',
  est_cost numeric check (est_cost is null or est_cost>=0),
  cost numeric check (cost is null or cost>=0),
  expected_date date,
  note text not null default '',
  received_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references sm_users(id),
  constraint sm_procure_step_ok check (
    (kind='parts' and step in ('pending','requested','ordered','received')) or
    (kind='outsource' and step in ('pending','sent','returned')))
);
alter table sm_procure enable row level security;
create index if not exists sm_procure_step_idx on sm_procure(step);

create or replace function sm_h_pj(p sm_procure) returns jsonb language sql stable set search_path to 'public' as
$$ select to_jsonb(p)||jsonb_build_object('updated_by_name',(select display_name from sm_users where id=p.updated_by)) $$;

-- 3) สร้าง/รีเซ็ตรายการพัสดุอัตโนมัติเมื่อใบงานเข้าสถานะรออะไหล่หรือส่งซ่อมภายนอก
create or replace function sm_trg_procure() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare k text; r sm_procure;
begin
  if new.status not in ('waiting_parts','outsourced') then return new; end if;
  if tg_op='UPDATE' and old.status is not distinct from new.status then return new; end if;
  k:=case new.status when 'waiting_parts' then 'parts' else 'outsource' end;
  select * into r from sm_procure where ticket_id=new.id;
  if not found then
    insert into sm_procure(ticket_id,kind,vendor,items) values (new.id,k,coalesce(new.vendor,''),coalesce(new.parts_note,''));
  elsif r.kind<>k or r.step in ('received','returned') then
    update sm_procure set kind=k,step='pending',pr_no='',po_no='',items='',est_cost=null,cost=null,expected_date=null,note='',received_at=null,created_at=now(),updated_at=now() where ticket_id=new.id;
  end if;
  return new;
end $$;
drop trigger if exists sm_trg_procure on sm_tickets;
create trigger sm_trg_procure after insert or update of status on sm_tickets for each row execute function sm_trg_procure();

-- งานที่อยู่ในสถานะดังกล่าวอยู่แล้ว ณ วันนี้
insert into sm_procure(ticket_id,kind,vendor,items)
select id, case status when 'waiting_parts' then 'parts' else 'outsource' end, coalesce(vendor,''), coalesce(parts_note,'')
from sm_tickets where status in ('waiting_parts','outsourced') on conflict (ticket_id) do nothing;

-- 4) สิทธิ์การมองเห็นใบงาน
create or replace function sm_h_see(u sm_users, t sm_tickets) returns boolean language sql stable set search_path to 'public','extensions' as $$
 select coalesce(u.role in ('admin','coordinator','executive') or t.reporter_id=u.id
   or (u.role='technician' and (t.assigned_to=u.id or sm_h_in_team(u.id,t.team_id)))
   or (u.role='procurement' and (t.status in ('waiting_parts','outsourced') or exists(select 1 from sm_procure p where p.ticket_id=t.id))),false) $$;

-- 5) การแจ้งเตือน: เพิ่มชนิด procure และแจ้งพัสดุเมื่อใบงานเข้าขั้นรออะไหล่/ส่งซ่อมภายนอก
create or replace function sm_h_notify() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare t sm_tickets; m text; begin
 if new.kind not in ('created','status','assign','comment','procure') then return new; end if;
 select * into t from sm_tickets where id=new.ticket_id; if not found then return new; end if;
 m:=case new.kind when 'created' then 'มีใบแจ้งซ่อมใหม่' when 'status' then coalesce((select name from sm_statuses where key=new.to_status),'')||case when new.message<>'' then ' — '||new.message else '' end else new.message end;
 insert into sm_notifs(user_id,ticket_id,kind,message) select x.id,new.ticket_id,new.kind,left(m,300) from (
   select t.reporter_id as id union select t.assigned_to
   union select id from sm_users where role in ('admin','coordinator') and status='active'
   union select user_id from sm_team_members where team_id=t.team_id
   union select id from sm_users where role='procurement' and status='active'
         and (new.to_status in ('waiting_parts','outsourced') or exists(select 1 from sm_procure p where p.ticket_id=t.id and p.step not in ('received','returned')))
 ) x join sm_users u on u.id=x.id and u.status='active' where x.id is not null and x.id is distinct from new.actor_id;
 return new; end$$;

-- 6) บันทึกข้อมูลพัสดุ (เจ้าหน้าที่พัสดุ / ผู้ประสานงาน / ผู้ดูแลระบบ)
create or replace function sm_api_procure_save(p_token text, p_id uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path to 'public','extensions' as $$
declare u sm_users; t sm_tickets; o sm_procure; r sm_procure; stp text; msg text;
begin
 u:=sm_h_auth(p_token);
 if u.role not in ('procurement','admin','coordinator') then raise exception 'เฉพาะเจ้าหน้าที่พัสดุ ผู้ประสานงาน หรือผู้ดูแลระบบ'; end if;
 t:=sm_h_load(p_token,p_id,false);
 select * into o from sm_procure where ticket_id=t.id for update;
 if not found then raise exception 'งานนี้ไม่อยู่ในขั้นรออะไหล่หรือส่งซ่อมภายนอก'; end if;
 if t.status in ('closed','unrepairable') then raise exception 'งานนี้ปิดแล้ว แก้ไขข้อมูลพัสดุไม่ได้'; end if;
 r:=o; stp:=coalesce(nullif(p->>'step',''),o.step);
 if not ((o.kind='parts' and stp in ('pending','requested','ordered','received')) or (o.kind='outsource' and stp in ('pending','sent','returned'))) then raise exception 'ขั้นตอนไม่ถูกต้องสำหรับงานประเภทนี้'; end if;
 r.step:=stp;
 if p ? 'pr_no' then r.pr_no:=left(trim(coalesce(p->>'pr_no','')),60); end if;
 if p ? 'po_no' then r.po_no:=left(trim(coalesce(p->>'po_no','')),60); end if;
 if p ? 'vendor' then r.vendor:=left(trim(coalesce(p->>'vendor','')),200); end if;
 if p ? 'items' then r.items:=left(trim(coalesce(p->>'items','')),500); end if;
 if p ? 'note' then r.note:=left(trim(coalesce(p->>'note','')),500); end if;
 begin
  if p ? 'est_cost' then r.est_cost:=nullif(trim(coalesce(p->>'est_cost','')),'')::numeric; end if;
  if p ? 'cost' then r.cost:=nullif(trim(coalesce(p->>'cost','')),'')::numeric; end if;
  if p ? 'expected_date' then r.expected_date:=nullif(trim(coalesce(p->>'expected_date','')),'')::date; end if;
 exception when others then raise exception 'ตัวเลขหรือวันที่ไม่ถูกต้อง'; end;
 if coalesce(r.est_cost,0)<0 or coalesce(r.cost,0)<0 then raise exception 'จำนวนเงินต้องไม่ติดลบ'; end if;
 if r.step in ('ordered','sent') and r.vendor='' then raise exception 'กรุณาระบุร้านค้า/ผู้ให้บริการ'; end if;
 r.received_at:=case when r.step in ('received','returned') then coalesce(o.received_at,now()) else null end;
 update sm_procure set step=r.step,pr_no=r.pr_no,po_no=r.po_no,vendor=r.vendor,items=r.items,note=r.note,est_cost=r.est_cost,cost=r.cost,expected_date=r.expected_date,received_at=r.received_at,updated_at=now(),updated_by=u.id where ticket_id=t.id returning * into r;
 update sm_tickets set vendor=case when r.vendor<>'' then r.vendor else vendor end,parts_note=case when r.items<>'' then left(r.items,500) else parts_note end,updated_at=now() where id=t.id;
 if r.step is distinct from o.step or r.expected_date is distinct from o.expected_date or r.po_no is distinct from o.po_no or r.pr_no is distinct from o.pr_no or r.vendor is distinct from o.vendor then
  msg:='พัสดุ: '||case r.step when 'pending' then 'รอดำเนินการ' when 'requested' then 'ขอซื้อแล้ว (PR)' when 'ordered' then 'สั่งซื้อแล้ว (PO)' when 'received' then 'ได้รับอะไหล่แล้ว พร้อมซ่อมต่อ' when 'sent' then 'ส่งซ่อมภายนอกแล้ว' else 'รับของคืนจากร้านแล้ว' end
   ||case when r.pr_no<>'' then ' · PR '||r.pr_no else '' end||case when r.po_no<>'' then ' · PO '||r.po_no else '' end||case when r.vendor<>'' then ' · '||r.vendor else '' end
   ||case when r.expected_date is not null and r.step not in ('received','returned') then ' · คาดว่าจะได้รับ '||to_char(r.expected_date,'DD/MM/')||(extract(year from r.expected_date)::int+543) else '' end;
  perform sm_h_ev(t.id,u.id,'procure',null,null,msg);
 end if;
 return sm_h_pj(r);
end $$;
revoke all on function sm_api_procure_save(text,uuid,jsonb) from public;
grant execute on function sm_api_procure_save(text,uuid,jsonb) to anon, authenticated;

-- 7) แก้ฟังก์ชันเดิมแบบเพิ่มส่วน (ใช้ข้อความเดิมของฟังก์ชันแล้วแทนที่เฉพาะจุด)
do $$ declare d text; n text; begin
 -- bootstrap: ส่งรายการพัสดุให้ admin / ผู้ประสานงาน / ผู้บริหาร / พัสดุ
 d:=pg_get_functiondef('public.sm_api_bootstrap(text)'::regprocedure);
 n:=replace(d,'return r; end$function$','if u.role in (''admin'',''coordinator'',''executive'',''procurement'') then r:=r||jsonb_build_object(''procure'',(select coalesce(jsonb_agg(sm_h_pj(x) order by x.created_at desc),''[]''::jsonb) from sm_procure x join sm_tickets pt on pt.id=x.ticket_id where sm_h_see(u,pt))); end if; return r; end$function$');
 if n=d then raise exception 'bootstrap patch failed'; end if; execute n;
 -- ticket_detail: แนบข้อมูลพัสดุ
 d:=pg_get_functiondef('public.sm_api_ticket_detail(text,uuid)'::regprocedure);
 n:=replace(d,'where p.ticket_id=t.id)); end$function$','where p.ticket_id=t.id),''procure'',(select sm_h_pj(x) from sm_procure x where x.ticket_id=t.id)); end$function$');
 if n=d then raise exception 'ticket_detail patch failed'; end if; execute n;
 -- save_user: รับบทบาทใหม่
 d:=pg_get_functiondef('public.sm_api_save_user(text,jsonb)'::regprocedure);
 n:=replace(d,'''coordinator'',''admin'',''executive'')','''coordinator'',''admin'',''executive'',''procurement'')');
 if n=d then raise exception 'save_user patch failed'; end if; execute n;
end $$;
