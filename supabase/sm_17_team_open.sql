-- sm_17: ระบบทีมแบบเปิด (ต่อจาก sm_14_teams)  · Applied to project xfqhyuxljqvgemrjpain (2026-12-16)
--  1) ทุกทีมต้องมีหัวหน้า 1 คน (sm_teams.lead_id NOT NULL) และกันการลบ/ปิด/เปลี่ยนบทบาทของหัวหน้าทีมโดยไม่ย้ายหัวหน้าก่อน
--  2) สมาชิกทีมคนใดก็ได้รับงาน / กำหนดผู้รับผิดชอบหลัก / ปล่อยให้ทั้งทีมรับร่วมกันได้เอง ไม่ต้องรอหัวหน้า
--  3) sm_api_transfer_now: โอนงานทันที (ไม่ต้องรอยอมรับ ไม่ต้องให้หัวหน้าอนุมัติ) ไปยังช่างคนอื่นหรือทีมอื่น
--     ทำได้โดยผู้รับผิดชอบ/สมาชิกทีมของงานนั้น (และผู้ดูแลระบบ/ผู้ประสานงาน) แจ้งเตือนผู้เกี่ยวข้องและหัวหน้าทีมทั้งสองฝั่ง
alter table sm_teams drop constraint if exists sm_teams_lead_id_fkey;
alter table sm_teams alter column lead_id set not null;
alter table sm_teams add constraint sm_teams_lead_id_fkey foreign key (lead_id) references sm_users(id);

create or replace function public.sm_trg_lead_guard() returns trigger language plpgsql as $f$
begin
 if exists(select 1 from sm_teams where lead_id=old.id) and (tg_op='DELETE' or new.role<>'technician' or new.status<>'active') then
  raise exception 'ผู้ใช้นี้เป็นหัวหน้าทีม กรุณาเปลี่ยนหัวหน้าทีมก่อน'; end if;
 if tg_op='DELETE' then return old; end if; return new; end$f$;
drop trigger if exists sm_users_lead_guard on sm_users;
create trigger sm_users_lead_guard before update of role,status or delete on sm_users for each row execute function sm_trg_lead_guard();

create or replace function public.sm_api_save_team(p_token text, p jsonb) returns jsonb
language plpgsql security definer set search_path to 'public','extensions' as $f$
declare u sm_users; tm sm_teams; v_id uuid; v_name text; v_lead uuid; v_active boolean; mem uuid[]; x uuid; begin
 u:=sm_h_auth(p_token); v_id:=nullif(p->>'id','')::uuid;
 if v_id is not null then select * into tm from sm_teams where id=v_id for update; if not found then raise exception 'ไม่พบทีมนี้'; end if; end if;
 if not (u.role='admin' or (v_id is not null and u.role='technician' and tm.lead_id=u.id)) then raise exception 'เฉพาะผู้ดูแลระบบ หรือหัวหน้าทีม (เฉพาะการจัดการสมาชิก)'; end if;
 mem:=coalesce(array(select distinct x2::uuid from jsonb_array_elements_text(coalesce(p->'members','[]'::jsonb)) x2),'{}');
 if u.role='admin' then
  v_name:=left(trim(coalesce(p->>'name','')),60); if length(v_name)<2 then raise exception 'กรุณาตั้งชื่อทีมอย่างน้อย 2 ตัวอักษร'; end if;
  v_lead:=nullif(p->>'lead_id','')::uuid;
  if v_lead is null then raise exception 'ทีมต้องมีหัวหน้า 1 คน กรุณาเลือกหัวหน้าทีม'; end if;
  if not exists(select 1 from sm_users where id=v_lead and role='technician' and status='active') then raise exception 'หัวหน้าทีมต้องเป็นช่างที่ใช้งานอยู่'; end if;
  v_active:=coalesce((p->>'active')::boolean,true);
 else v_name:=tm.name; v_lead:=tm.lead_id; v_active:=tm.active; end if;
 mem:=array(select distinct e from unnest(mem||v_lead) e);
 foreach x in array mem loop if not exists(select 1 from sm_users where id=x and role='technician' and status='active') then raise exception 'สมาชิกทีมต้องเป็นช่างที่ใช้งานอยู่'; end if; end loop;
 if v_id is not null and not v_active and exists(select 1 from sm_tickets where team_id=v_id and status not in ('closed','unrepairable')) then raise exception 'ทีมนี้ยังมีงานค้าง กรุณาย้ายงานไปทีมอื่นก่อนปิดทีม'; end if;
 begin
  if v_id is null then insert into sm_teams(name,lead_id,active) values (v_name,v_lead,v_active) returning * into tm; v_id:=tm.id;
  else update sm_teams set name=v_name,lead_id=v_lead,active=v_active where id=v_id returning * into tm; end if;
 exception when unique_violation then raise exception 'มีทีมชื่อนี้อยู่แล้ว'; end;
 delete from sm_team_members where team_id=v_id and not (user_id = any(mem));
 insert into sm_team_members(team_id,user_id) select v_id,e from unnest(mem) e on conflict do nothing;
 update sm_tickets set assigned_to=null,updated_at=now() where team_id=v_id and assigned_to is not null and not (assigned_to = any(mem)) and status not in ('closed','unrepairable');
 return sm_h_teamj(tm,u.id); end$f$;

create or replace function public.sm_api_team_assign(p_token text, p_id uuid, p_member uuid) returns jsonb
language plpgsql security definer set search_path to 'public','extensions' as $f$
declare u sm_users; t sm_tickets; mn text; begin u:=sm_h_auth(p_token); t:=sm_h_load(p_token,p_id,false);
 if t.team_id is null then raise exception 'งานนี้ไม่ได้มอบหมายให้ทีม'; end if;
 if t.status in ('closed','unrepairable') then raise exception 'งานที่ปิดแล้วเปลี่ยนผู้รับผิดชอบไม่ได้'; end if;
 if not (u.role in ('admin','coordinator') or sm_h_team_lead(u.id,t.team_id) or (u.role='technician' and sm_h_in_team(u.id,t.team_id))) then raise exception 'เฉพาะสมาชิกของทีมนี้เท่านั้นที่กำหนดผู้รับผิดชอบได้'; end if;
 if p_member is not null then select display_name into mn from sm_users where id=p_member and status='active'; if mn is null or not exists(select 1 from sm_team_members where team_id=t.team_id and user_id=p_member) then raise exception 'ผู้รับผิดชอบต้องเป็นสมาชิกของทีมนี้'; end if; end if;
 update sm_tickets set assigned_to=p_member,updated_at=now() where id=t.id returning * into t;
 update sm_transfers set status='cancelled',resolved_at=now() where ticket_id=t.id and status='pending';
 perform sm_h_ev(t.id,u.id,'assign',null,null,case when p_member is null then u.display_name||' ปล่อยงานให้ทั้งทีมรับผิดชอบร่วมกัน' when p_member=u.id then u.display_name||' รับงานนี้' else u.display_name||' กำหนดให้ '||mn||' เป็นผู้รับผิดชอบหลัก' end);
 if p_member is not null and p_member<>u.id then insert into sm_notifs(user_id,ticket_id,kind,message) values (p_member,t.id,'assign','งาน '||t.no||' ถูกกำหนดให้คุณเป็นผู้รับผิดชอบหลักโดย '||u.display_name); end if;
 return sm_h_tj(t); end$f$;

create or replace function public.sm_api_transfer_now(p_token text, p_id uuid, p_to uuid default null, p_team uuid default null, p_note text default '') returns jsonb
language plpgsql security definer set search_path to 'public','extensions' as $f$
declare u sm_users; t sm_tickets; tu sm_users; tm sm_teams; old_team uuid; old_asg uuid; msg text; note text; begin
 u:=sm_h_auth(p_token); t:=sm_h_load(p_token,p_id,false); old_team:=t.team_id; old_asg:=t.assigned_to; note:=left(trim(coalesce(p_note,'')),300);
 if not (u.role in ('admin','coordinator') or (u.role='technician' and (t.assigned_to=u.id or sm_h_in_team(u.id,t.team_id)))) then raise exception 'เฉพาะผู้รับผิดชอบหรือสมาชิกทีมของงานนี้เท่านั้นที่โอนงานได้'; end if;
 if t.status in ('closed','unrepairable') then raise exception 'งานที่ปิดแล้วโอนไม่ได้'; end if;
 if (p_to is null) = (p_team is null) then raise exception 'กรุณาเลือกช่างหรือทีมปลายทางอย่างใดอย่างหนึ่ง'; end if;
 if p_to is not null then
  select * into tu from sm_users where id=p_to and role='technician' and status='active'; if not found then raise exception 'ไม่พบช่างที่เลือก'; end if;
  if t.assigned_to is not distinct from tu.id then raise exception 'งานนี้อยู่กับช่างคนนี้แล้ว'; end if;
  update sm_tickets set assigned_to=tu.id, team_id=case when t.team_id is not null and sm_h_in_team(tu.id,t.team_id) then t.team_id else null end, updated_at=now() where id=t.id returning * into t;
  msg:=u.display_name||' โอนงานให้ '||tu.display_name||case when t.team_id is null and old_team is not null then ' (ออกจากทีมเดิม)' else '' end;
  insert into sm_notifs(user_id,ticket_id,kind,message) select tu.id,t.id,'transfer','งาน '||t.no||' ถูกโอนมาให้คุณโดย '||u.display_name||case when note<>'' then ' — '||note else '' end where tu.id<>u.id;
 else
  select * into tm from sm_teams where id=p_team and active; if not found then raise exception 'ไม่พบทีมที่เลือก'; end if;
  if not exists(select 1 from sm_team_members where team_id=tm.id) then raise exception 'ทีมนี้ยังไม่มีสมาชิก'; end if;
  if t.team_id is not distinct from tm.id and t.assigned_to is null then raise exception 'งานนี้อยู่กับทีมนี้แล้ว'; end if;
  update sm_tickets set team_id=tm.id, assigned_to=case when t.team_id is not distinct from tm.id then assigned_to else null end, updated_at=now() where id=t.id returning * into t;
  msg:=u.display_name||' โอนงานให้ทีม '||tm.name;
  insert into sm_notifs(user_id,ticket_id,kind,message) select m.user_id,t.id,'transfer','งาน '||t.no||' ถูกโอนมาให้ทีม '||tm.name||' โดย '||u.display_name||case when note<>'' then ' — '||note else '' end from sm_team_members m join sm_users x on x.id=m.user_id and x.status='active' where m.team_id=tm.id and m.user_id<>u.id;
 end if;
 update sm_transfers set status='cancelled',resolved_at=now() where ticket_id=t.id and status='pending';
 perform sm_h_ev(t.id,u.id,'transfer',null,null,msg||case when note<>'' then ' — '||note else '' end);
 -- แจ้งผู้รับผิดชอบเดิมและหัวหน้าทีมเดิม (รับทราบ ไม่ต้องอนุมัติ)
 insert into sm_notifs(user_id,ticket_id,kind,message)
  select x.id,t.id,'transfer','งาน '||t.no||': '||msg from (select old_asg as id union select lead_id from sm_teams where id=old_team) x
  join sm_users su on su.id=x.id and su.status='active' where x.id is not null and x.id<>u.id and x.id is distinct from p_to;
 return sm_h_tj(t); end$f$;
