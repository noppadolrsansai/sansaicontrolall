-- sm_13_form_required_other_activity.sql  (ใช้กับโปรเจกต์ xfqhyuxljqvgemrjpain แล้ว ผ่าน migration sm_13_form_required_other_activity)
-- 1) เลขที่ใบแจ้งซ่อม "บังคับกรอก" ตอนแจ้งซ่อมใหม่ (ใบงานเก่าที่ว่างอยู่ไม่ถูกแตะ; แก้ไขภายหลังลบเลขที่มีอยู่แล้วไม่ได้)
-- 2) ประเภท "อื่น ๆ" (key = other) ต้องระบุข้อความ  -> คอลัมน์ sm_tickets.category_other
-- 3) sm_api_activity(p_token, p_days, p_limit)  รายการใบงานที่มีความเคลื่อนไหวล่าสุด (1 แถวต่อ 1 ใบงาน)
--    เห็นเฉพาะใบงานที่ผู้ใช้มีสิทธิ์เห็น (sm_h_see) เหมือนหน้ารายการงาน
ALTER TABLE public.sm_tickets ADD COLUMN IF NOT EXISTS category_other text;
CREATE INDEX IF NOT EXISTS sm_events_created_at_idx ON public.sm_events (created_at DESC);

CREATE OR REPLACE FUNCTION public.sm_api_create_ticket(p_token text, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare u sm_users; c sm_categories; t sm_tickets; v_ym text; v_n int; rep uuid; tn text; co text; begin u:=sm_h_auth(p_token); if u.role='executive' then raise exception 'ผู้บริหารดูข้อมูลได้อย่างเดียว'; end if;
 if length(trim(coalesce(p->>'form_no','')))<1 then raise exception 'กรุณากรอกเลขที่ใบแจ้งซ่อม'; end if;
 if length(trim(coalesce(p->>'title','')))<3 then raise exception 'กรุณาระบุอาการ/ปัญหาที่พบ'; end if;
 select * into c from sm_categories where key=p->>'category'; if not found then raise exception 'กรุณาเลือกประเภทงานซ่อม'; end if;
 co:=case when c.key='other' then left(trim(coalesce(p->>'category_other','')),100) else '' end;
 if c.key='other' and length(co)<2 then raise exception 'กรุณาระบุประเภทงานซ่อม (อื่น ๆ)'; end if;
 rep:=case when u.role='admin' and coalesce(p->>'reporter_id','')<>'' then (p->>'reporter_id')::uuid else u.id end;
 v_ym:=lpad(((extract(year from now() at time zone 'Asia/Bangkok')::int+543)%100)::text,2,'0')||to_char(now() at time zone 'Asia/Bangkok','MM');
 insert into sm_counters as k(ym,n) values (v_ym,1) on conflict (ym) do update set n=k.n+1 returning k.n into v_n;
 insert into sm_tickets(no,form_no,title,description,category,category_other,priority,location,asset,contact_phone,reporter_id,assigned_to) values ('SM'||v_ym||'-'||lpad(v_n::text,4,'0'),left(trim(p->>'form_no'),60),left(trim(p->>'title'),200),left(coalesce(p->>'description',''),4000),c.key,nullif(co,''),case when p->>'priority' in ('low','normal','high','urgent') then p->>'priority' else 'normal' end,left(coalesce(p->>'location',''),200),left(coalesce(p->>'asset',''),200),left(coalesce(nullif(p->>'contact_phone',''),u.phone),30),rep,(select id from sm_users where id=c.technician_id and status='active' and role='technician')) returning * into t;
 perform sm_h_ev(t.id,u.id,'created',null,'new','แจ้งซ่อม');
 if t.assigned_to is not null then select display_name into tn from sm_users where id=t.assigned_to; perform sm_h_ev(t.id,null,'assign',null,null,'ส่งถึง '||tn||' อัตโนมัติ ตามประเภทงาน'); end if; return sm_h_tj(t); end$function$;

CREATE OR REPLACE FUNCTION public.sm_api_update_ticket(p_token text, p_id uuid, p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare u sm_users; t sm_tickets; w boolean; begin u:=sm_h_auth(p_token); t:=sm_h_load(p_token,p_id,false); w:=sm_h_work(u,t);
 if not w and not (t.reporter_id=u.id and t.status='new') then raise exception 'ไม่สามารถแก้ไขงานนี้ได้'; end if;
 if p ? 'form_no' and length(trim(coalesce(p->>'form_no','')))<1 and length(coalesce(t.form_no,''))>0 then raise exception 'ต้องมีเลขที่ใบแจ้งซ่อม ลบออกไม่ได้'; end if;
 update sm_tickets set title=coalesce(nullif(left(trim(p->>'title'),200),''),title),description=coalesce(left(p->>'description',4000),description),priority=case when p->>'priority' in ('low','normal','high','urgent') then p->>'priority' else priority end,location=coalesce(left(p->>'location',200),location),asset=coalesce(left(p->>'asset',200),asset),contact_phone=coalesce(left(p->>'contact_phone',30),contact_phone),form_no=case when p ? 'form_no' then left(trim(coalesce(p->>'form_no','')),60) else form_no end,category_other=case when p ? 'category_other' and category='other' then nullif(left(trim(coalesce(p->>'category_other','')),100),'') else category_other end,due_date=case when w and p ? 'due_date' then nullif(p->>'due_date','')::date else due_date end,vendor=case when w then coalesce(left(p->>'vendor',200),vendor) else vendor end,parts_note=case when w then coalesce(left(p->>'parts_note',500),parts_note) else parts_note end,resolution=case when w then coalesce(left(p->>'resolution',2000),resolution) else resolution end,cost=case when w and u.role<>'technician' and p ? 'cost' then nullif(p->>'cost','')::numeric else cost end,updated_at=now() where id=t.id returning * into t;
 perform sm_h_ev(t.id,u.id,'edit',null,null,'แก้ไขรายละเอียดงาน'); return sm_h_tj(t); end$function$;

CREATE OR REPLACE FUNCTION public.sm_api_activity(p_token text, p_days integer DEFAULT 7, p_limit integer DEFAULT 100)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare u sm_users; d int:=least(greatest(coalesce(p_days,7),1),90); l int:=least(greatest(coalesce(p_limit,100),1),200); begin
 u:=sm_h_auth(p_token);
 return coalesce((select jsonb_agg(s.x order by s.at desc) from (
   select le.created_at at, jsonb_build_object('id',t.id,'no',t.no,'form_no',t.form_no,'title',t.title,'status',t.status,'priority',t.priority,'category',t.category,'category_other',t.category_other,
     'assignee_name',(select display_name from sm_users where id=t.assigned_to),'n',g.n,'kinds',to_jsonb(g.kinds),
     'last',jsonb_build_object('kind',le.kind,'to_status',le.to_status,'message',left(le.message,160),'actor',coalesce((select display_name from sm_users where id=le.actor_id),'ระบบ'),'at',le.created_at)) x
   from sm_tickets t
   join lateral (select count(*) n, array_agg(distinct e.kind) kinds, max(e.id) last_id from sm_events e where e.ticket_id=t.id and e.created_at>=now()-make_interval(days=>d)) g on g.n>0
   join sm_events le on le.id=g.last_id
   where sm_h_see(u,t) order by le.created_at desc limit l) s),'[]'::jsonb);
end$function$;
