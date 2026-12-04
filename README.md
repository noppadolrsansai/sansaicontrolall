# Sansai Maintenance System

```
index.html            โครงหน้า (โหลด css/js ตามลำดับ)
css/app.css           สไตล์หลัก (เดิม)      css/extra.css  บอร์ดหน้าเดียว, ไทม์ไลน์, loading
js/core.js            config Supabase, state, api(), go() (loading ปุ่ม), dur()
js/timeline.js        ไทม์ไลน์สถานะ + ระยะเวลาที่อยู่ในแต่ละสถานะ
js/line.js            LINE: ยืนยันก่อนส่ง + หน้าจัดการ LINE
js/landing.js  auth.js  shell.js (เมนู/บอร์ด/รายการ/แจ้งซ่อม/แดชบอร์ด/ผู้ใช้)  notifs.js  drawer.js  main.js
logo.png, images/     ไฟล์รูปเดิม (ไม่ต้องย้าย ลงทับได้เลย)
logo.png, images/     ไฟล์รูปเดิม (ไม่ต้องย้าย ลงทับได้เลย)
supabase/line.sql                 สร้างตารางผูก LINE ID + log
supabase/functions/line/index.ts  Edge Function ส่ง LINE
```

## เปิดใช้ LINE (ตั้งค่าบน Supabase แล้ว)
Functions `line`, `line-webhook` deploy แล้ว Token/secret เก็บในตาราง `sm_line_settings` ตั้ง Webhook URL ใน LINE = `https://zkvjkbwveynakoylkbxp.supabase.co/functions/v1/line-webhook` และเปิด Use webhook

### ขั้นตอนเดิม (ถ้าตั้งใหม่)
1. รัน `supabase/line.sql` ใน SQL Editor
2. `supabase functions deploy line --no-verify-jwt`
3. `supabase secrets set LINE_CHANNEL_ACCESS_TOKEN=<token จาก LINE Developers>`
4. เข้าเมนู "จัดการ LINE" ใส่ userId ของช่าง กด "ส่งทดสอบ"

Token ไม่อยู่ใน index.html/GitHub เก็บเป็น secret ฝั่ง Supabase เท่านั้น
Edge Function เรียก `sm_api_bootstrap` เพื่อตรวจว่า token ผู้ใช้เป็น admin ก่อนทำงานทุกครั้ง

## เข้าสู่ระบบด้วย LINE (ช่าง)
1. LINE Developers: สร้าง **LINE Login channel** ใต้ Provider เดียวกับ Messaging API (ต้องอยู่ provider เดียวกัน userId จึงตรงกัน) ตั้ง Callback URL = URL เว็บของระบบ
2. ใส่ Channel ID ใน `js/line.js` ที่ `LINE_LOGIN_ID` (ปุ่มจะโผล่ในหน้าล็อกอิน)
3. `supabase secrets set LINE_LOGIN_CHANNEL_ID=... LINE_LOGIN_CHANNEL_SECRET=...` แล้ว `supabase functions deploy line-login --no-verify-jwt`
4. แอดมินผูก LINE userId ของช่างในหน้า "จัดการ LINE"
5. รัน/แก้ `supabase/line_login.sql` ให้สร้าง session ตามระบบเดิม

## Rich Menu (LINE OA Manager)
1. ปุ่ม "เข้าระบบ" -> Action: ลิงก์, URL = `<SITE_URL>/?line=1` (ต้องตั้ง LINE Login channel + ใส่ LINE_LOGIN_ID ใน js/line.js) หรือใช้แบบข้อความ `เข้าระบบ` เป็นทางเลือก
2. ปุ่ม "ตารางงานของฉัน" -> Action: ข้อความ, text = `ตารางงานของฉัน` (บอทตอบงานที่ได้รับมอบหมายล่าสุด 8 รายการ)
3. ปุ่ม "ติดตามรายการ" -> Action: ลิงก์, URL = `<SITE_URL>/?track=1`
ตั้ง site_url: `insert into sm_line_settings(key,value) values('site_url','https://...') on conflict(key) do update set value=excluded.value;`
