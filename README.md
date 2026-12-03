# Sansai Maintenance System
ระบบควบคุมการซ่อม โรงพยาบาลสันทราย — static site (ไม่ต้อง build) + Supabase

- Deploy: push ขึ้น GitHub แล้ว Import ใน Vercel (Framework: Other, ไม่ต้องตั้ง build command) ตั้งชื่อโปรเจกต์ `Sansai Maintenance System`
- Backend: Supabase (ตาราง/ฟังก์ชันขึ้นต้น `sm_` — รันไปแล้วในโปรเจกต์ `speacialbedsansai`)
- ผู้ดูแลระบบเริ่มต้น: `admin` / `Sansai@2569` (ระบบบังคับเปลี่ยนรหัสผ่านทันทีที่เข้าครั้งแรก)
- แก้ URL/key ที่ต้นสคริปต์ใน `index.html` (ตัวแปร `CFG`) ถ้าย้ายโปรเจกต์ Supabase
