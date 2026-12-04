-- ไม่ให้บทบาท "ช่าง" แก้ค่าใช้จ่ายผ่าน API (หน้าเว็บซ่อนช่องแล้ว สคริปต์นี้กันฝั่งฐานข้อมูล)
do $$
declare f record; d text; n text;
begin
  for f in select p.oid from pg_proc p join pg_namespace s on s.oid=p.pronamespace
           where s.nspname='public' and p.proname in ('sm_api_update_ticket','sm_api_move_ticket') loop
    d := pg_get_functiondef(f.oid);
    n := replace(d, 'cost=case when w and p ? ''cost''', 'cost=case when w and u.role<>''technician'' and p ? ''cost''');
    n := replace(n, 'cost=case when p ? ''cost''', 'cost=case when u.role<>''technician'' and p ? ''cost''');
    if n = d then raise exception 'ไม่พบข้อความที่ต้องแก้ใน %', f.oid::regprocedure; end if;
    execute n;
  end loop;
end $$;
