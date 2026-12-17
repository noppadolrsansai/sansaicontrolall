-- sm_22: เพิ่มบทบาท procurement (เจ้าหน้าที่พัสดุ) ให้ sm_line_bind (รันบน Supabase แล้วเมื่อ 2026-12-17 ไม่ต้องรันซ้ำ)
-- sm_21 / sm_21b: ผูก LINE ที่ผูกอยู่กับบัญชีชั่วคราว (line_xxxx ที่สร้างจากชื่อ LINE) ไปยังผู้ใช้จริงในระบบ
-- (รันบน Supabase แล้วเมื่อ 2026-12-17 ไม่ต้องรันซ้ำ — เก็บไว้เป็นบันทึกของ migration)
-- เมื่อย้าย: ย้ายหัวหน้า/สมาชิกทีม/งานค้าง/ประเภทงานประจำมาที่ผู้ใช้ใหม่ "ก่อน" แล้วจึงปิดบัญชีชั่วคราวเดิม + ล้าง session
-- (ทริกเกอร์ sm_trg_lead_guard ห้ามปิดบัญชีหัวหน้าทีม จึงต้องย้ายก่อน) ไม่แตะบัญชีของผู้ที่กำลังทำรายการอยู่
create or replace function public.sm_line_bind(p_line text, p_role text, p_user uuid, p_name text, p_actor uuid) returns jsonb language plpgsql security definer set search_path to 'public','extensions' as $f$
declare v_user uuid := p_user; v_created boolean := false; cur sm_users; old record;
begin
  if coalesce(p_line,'')='' then raise exception 'ไม่มี LINE ID'; end if;
  if p_role not in ('admin','coordinator','procurement','technician','executive') then raise exception 'บทบาทไม่ถูกต้อง'; end if;
  if v_user is null then select user_id into v_user from sm_line_map where line_user_id=p_line; end if;
  if v_user is null then
    insert into sm_users(username,pass_hash,display_name,role,status,must_change)
    values ('line_'||substr(md5(p_line),1,10), crypt(gen_random_uuid()::text,gen_salt('bf',10)), left(coalesce(nullif(trim(p_name),''),'ผู้ใช้ LINE'),100), p_role, 'active', false)
    on conflict (username) do update set role=excluded.role returning id into v_user;
    v_created := true;
  else
    select * into cur from sm_users where id=v_user; if not found then raise exception 'ไม่พบบัญชีผู้ใช้'; end if;
    if cur.status='disabled' then raise exception 'บัญชีนี้ถูกปิดใช้งาน เปิดใช้งานที่หน้าผู้ใช้งานก่อน'; end if;
    if v_user=p_actor and p_role<>'admin' then raise exception 'ไม่สามารถลดสิทธิ์ของตัวเองได้'; end if;
    update sm_users set role=p_role, status='active' where id=v_user;
    if p_role<>'technician' then update sm_categories set technician_id=null where technician_id=v_user; end if;
  end if;
  for old in select m.user_id from sm_line_map m join sm_users x on x.id=m.user_id
             where m.line_user_id=p_line and m.user_id<>v_user and x.username like 'line\_%' and m.user_id is distinct from p_actor loop
    if p_role='technician' then
      update sm_categories set technician_id=v_user where technician_id=old.user_id;
      update sm_tickets set assigned_to=v_user, updated_at=now() where assigned_to=old.user_id and status not in ('closed','unrepairable');
      insert into sm_team_members(team_id,user_id) select team_id, v_user from sm_team_members where user_id=old.user_id on conflict do nothing;
      update sm_teams set lead_id=v_user where lead_id=old.user_id;
    else
      update sm_categories set technician_id=null where technician_id=old.user_id;
    end if;
    update sm_users set status='disabled' where id=old.user_id;
    delete from sm_sessions where user_id=old.user_id;
  end loop;
  delete from sm_line_map where line_user_id=p_line and user_id<>v_user;
  insert into sm_line_map(user_id,line_user_id,updated_at) values (v_user,p_line,now())
    on conflict (user_id) do update set line_user_id=excluded.line_user_id, updated_at=now();
  return jsonb_build_object('ok',true,'user_id',v_user,'created',v_created);
end $f$;
