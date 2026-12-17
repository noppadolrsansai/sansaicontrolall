/* ============================================================
   demo.js — โหมดจำลองข้อมูลสำหรับผู้บริหาร
   - ไม่เรียก Supabase / LINE จริงเลย ข้อมูลทั้งหมดอยู่ในหน่วยความจำของเบราว์เซอร์
   - ปิดหน้าต่างหรือกด "รีเซ็ต" แล้วข้อมูลกลับเป็นชุดตัวอย่างเดิม
   - index.html ส่งทุก rpc() ที่ขึ้นต้นด้วย sm_api_ มาที่ DEMO.api() เมื่อ S.demo = true
   ============================================================ */
const DEMO = (() => {
  const H = 36e5, DAY = 864e5;
  const STAT = [['new', 'แจ้งซ่อม'], ['accepted', 'รับเรื่องแล้ว'], ['inspecting', 'กำลังตรวจสอบ'], ['waiting_parts', 'รออะไหล่'], ['in_progress', 'กำลังซ่อม'], ['outsourced', 'ส่งซ่อมภายนอก'], ['closed', 'ปิดงาน'], ['unrepairable', 'ซ่อมไม่ได้/เสนอจำหน่าย']];
  const SN = Object.fromEntries(STAT);
  const OPEN = k => !['closed', 'unrepairable'].includes(k);
  const iso = ms => new Date(ms).toISOString();
  const pick = a => a[Math.floor(Math.random() * a.length)];

  const CATS0 = [['el', 'ไฟฟ้า/แสงสว่าง', 'd-t1'], ['ac', 'เครื่องปรับอากาศ/ระบายอากาศ', 'd-t2'], ['pl', 'ประปา/สุขาภิบาล', 'd-t4'], ['bm', 'เครื่องมือแพทย์', 'd-t3'], ['it', 'คอมพิวเตอร์/เครือข่าย', 'd-t3'], ['bd', 'อาคาร/โครงสร้าง', 'd-t1'], ['fn', 'เฟอร์นิเจอร์/ครุภัณฑ์สำนักงาน', 'd-t4'], ['other', 'อื่น ๆ', null]];
  const USERS0 = [
    ['d-admin', 'admin.demo', 'ผู้ดูแลระบบ (ตัวอย่าง)', 'งานซ่อมบำรุง', 'admin'],
    ['d-co', 'somying', 'ผู้ประสานงานสมหญิง (ตัวอย่าง)', 'งานซ่อมบำรุง', 'coordinator'],
    ['d-t1', 'somchai', 'ช่างสมชาย ใจดี', 'งานซ่อมบำรุง', 'technician'],
    ['d-t2', 'wichai', 'ช่างวิชัย แสงทอง', 'งานซ่อมบำรุง', 'technician'],
    ['d-t3', 'prasert', 'ช่างประเสริฐ ดีเลิศ', 'งานซ่อมบำรุง', 'technician'],
    ['d-t4', 'anan', 'ช่างอนันต์ มั่นคง', 'งานซ่อมบำรุง', 'technician'],
    ['d-p1', 'somsri', 'เจ้าหน้าที่พัสดุสมศรี (ตัวอย่าง)', 'งานพัสดุ', 'procurement'],
    ['d-r1', 'kamala', 'พว.กมลา สุขใจ', 'งานผู้ป่วยนอก (OPD)', 'reporter'],
    ['d-r2', 'suree', 'คุณสุรีย์ ปัญญา', 'ตึกผู้ป่วยใน', 'reporter'],
    ['d-r3', 'thana', 'คุณธนา ใจเย็น', 'ห้องฉุกเฉิน', 'reporter'],
    ['d-r4', 'pimjai', 'คุณพิมพ์ใจ รักงาน', 'งานเวชระเบียน', 'reporter']
  ];
  /* [หัวข้อ, ครุภัณฑ์, สถานที่, หมวด, ความเร่งด่วน, สถานะ, อายุ(ชม.), ช่าง(0=ยังไม่มอบหมาย), กำหนดเสร็จ(วัน จากวันนี้), ผู้แจ้ง(0-3)] */
  const SEED = [
    ['เก้าอี้พนักพิงหัก นั่งแล้วเอน', 'เก้าอี้สำนักงาน (3 ตัว)', 'งานเวชระเบียน ชั้น 1', 'fn', 'normal', 'new', 5, 0, null, 3],
    ['หลอดไฟทางเดินดับหลายดวง', 'หลอดไฟ LED ทางเดิน', 'อาคารผู้ป่วยนอก ทางเดินไปห้องยา', 'el', 'high', 'new', 9, 0, null, 0],
    ['ก๊อกน้ำอ่างล้างมือรั่วไม่หยุด', 'ก๊อกน้ำอ่างล้างมือ', 'ห้องน้ำผู้ป่วย ชั้น 2', 'pl', 'normal', 'new', 20, 0, null, 1],
    ['เครื่องพิมพ์ใบสั่งยาไม่ติด', 'เครื่องพิมพ์ Epson', 'ห้องจ่ายยา', 'it', 'urgent', 'new', 2, 0, null, 0],
    ['โต๊ะประชุมขาโยก', 'โต๊ะประชุมใหญ่', 'ห้องประชุมชั้น 4', 'fn', 'low', 'new', 30, 0, null, 3],
    ['แอร์ห้องตรวจไม่เย็น', 'เครื่องปรับอากาศ 24,000 BTU', 'OPD ห้องตรวจ 3', 'ac', 'high', 'accepted', 30, 2, 3, 0],
    ['ประตูอัตโนมัติค้าง ปิดไม่สนิท', 'ประตูอัตโนมัติ', 'ทางเข้าห้องฉุกเฉิน', 'bd', 'urgent', 'accepted', 12, 1, 1, 2],
    ['เตียงผู้ป่วยปรับระดับไม่ได้', 'เตียงผู้ป่วยไฟฟ้า', 'ตึกผู้ป่วยใน ชั้น 3 เตียง 12', 'bm', 'high', 'accepted', 40, 3, 2, 1],
    ['ปลั๊กไฟชำรุด ไฟช็อต', 'ปลั๊กพ่วง', 'ห้องพักพยาบาล ชั้น 2', 'el', 'high', 'accepted', 18, 1, 1, 1],
    ['ตู้ควบคุมไฟฟ้า ICU ตัดบ่อย', 'ตู้ควบคุมไฟฟ้า', 'ICU ตึกผู้ป่วยใน', 'el', 'urgent', 'inspecting', 10, 1, 1, 2],
    ['ลิฟต์ผู้ป่วยหยุดค้างชั้น 2', 'ลิฟต์ผู้ป่วย', 'อาคาร A ชั้น 2', 'bd', 'urgent', 'inspecting', 16, 2, 1, 1],
    ['เครื่องวัดความดันแบบแขวนผนังเข็มค้าง', 'เครื่องวัดความดัน', 'OPD ห้องตรวจ 4', 'bm', 'normal', 'inspecting', 22, 3, 2, 0],
    ['ประตูห้องน้ำฝืด ปิดไม่สนิท', 'ประตูห้องน้ำ', 'ห้องน้ำชาย ชั้น 2', 'bd', 'low', 'new', 3, 1, null, 1],
    ['เก้าอี้ทำฟันไฮดรอลิกตก', 'เก้าอี้ทำฟัน', 'คลินิกทันตกรรม', 'bm', 'high', 'in_progress', 70, 3, 2, 0],
    ['โต๊ะผ่าตัดควบคุมไฟฟ้าขัดข้อง', 'โต๊ะผ่าตัด', 'ห้องผ่าตัด 2', 'bm', 'urgent', 'in_progress', 26, 3, 1, 2],
    ['คอมพิวเตอร์เปิดไม่ติด', 'คอมพิวเตอร์ตั้งโต๊ะ PC-0412', 'งานประกันสุขภาพ', 'it', 'normal', 'in_progress', 52, 3, 2, 3],
    ['แอร์น้ำหยด ฝ้าเปียก', 'เครื่องปรับอากาศ 36,000 BTU', 'ห้องประชุมชั้น 4', 'ac', 'normal', 'in_progress', 96, 2, -1, 3],
    ['ปั๊มน้ำชั้นดาดฟ้าทำงานผิดปกติ', 'ปั๊มน้ำ 2 HP', 'ดาดฟ้า อาคาร A', 'pl', 'urgent', 'in_progress', 34, 4, 1, 1],
    ['โต๊ะวางเครื่องมือล้อล็อกไม่อยู่', 'รถเข็นเครื่องมือ', 'ห้องทำแผล', 'fn', 'low', 'in_progress', 60, 4, 3, 0],
    ['เครือข่าย LAN ช้า เปิดระบบ HosXP ไม่ได้', 'สวิตช์เครือข่าย', 'ห้องบัตร ชั้น 1', 'it', 'urgent', 'in_progress', 14, 3, 0, 3],
    ['ไฟฉุกเฉินทางหนีไฟไม่ติด', 'ไฟฉุกเฉิน', 'บันไดหนีไฟ ชั้น 3', 'el', 'high', 'in_progress', 48, 1, 2, 1],
    ['ตู้เย็นเก็บวัคซีนอุณหภูมิไม่คงที่', 'ตู้เย็นเก็บวัคซีน', 'คลินิกเด็กดี (WBC)', 'ac', 'urgent', 'waiting_parts', 120, 2, 4, 0, { parts_note: 'รอคอมเพรสเซอร์ ประมาณ 5 วัน' }],
    ['รถเข็นผู้ป่วยล้อหน้าแตก', 'รถเข็นผู้ป่วย (Wheelchair)', 'ทางเข้า OPD', 'fn', 'normal', 'waiting_parts', 150, 4, 5, 0, { parts_note: 'รอยางล้อ 2 ชิ้น' }],
    ['เครื่องวัดความดันดิจิทัลแสดงค่าผิดเพี้ยน', 'เครื่องวัดความดัน', 'OPD จุดคัดกรอง', 'bm', 'normal', 'waiting_parts', 100, 3, 6, 0, { parts_note: 'รอแผ่นวงจรจากผู้ผลิต' }],
    ['พัดลมดูดอากาศห้องน้ำเสียงดัง', 'พัดลมดูดอากาศ', 'ห้องน้ำชาย ชั้น 1', 'el', 'low', 'waiting_parts', 200, 1, 7, 1, { parts_note: 'รอมอเตอร์พัดลม' }],
    ['เครื่องวัดสัญญาณชีพ (Monitor) จอดับ', 'Patient Monitor', 'ห้องฉุกเฉิน', 'bm', 'urgent', 'outsourced', 170, 3, 6, 2, { vendor: 'บริษัท เมดิเทค เชียงใหม่ จำกัด' }],
    ['เครื่องถ่ายเอกสารกระดาษติดบ่อย', 'เครื่องถ่ายเอกสาร Ricoh', 'งานธุรการ', 'it', 'normal', 'outsourced', 140, 3, 5, 3, { vendor: 'ร้านโอเอ เซอร์วิส' }],
    ['เครื่องทำน้ำเย็น Chiller มีเสียงดัง', 'Chiller', 'ห้องเครื่อง อาคาร B', 'ac', 'high', 'outsourced', 220, 2, 9, 1, { vendor: 'บริษัท แอร์เทค จำกัด' }],
    ['เก้าอี้นั่งรอผู้ป่วยขาหัก', 'เก้าอี้นั่งรอ 4 ที่นั่ง', 'โถงรอรับบริการ OPD', 'fn', 'normal', 'in_progress', 80, 4, null, 0, { resolution: 'เชื่อมซ่อมขาและเปลี่ยนสกรู ทดสอบรับน้ำหนักแล้ว', cost: 350 }],
    ['หลอดไฟห้องตรวจ 2 ไม่ติด', 'โคมไฟ LED', 'OPD ห้องตรวจ 2', 'el', 'normal', 'in_progress', 50, 1, null, 0, { resolution: 'เปลี่ยนบัลลาสต์และหลอด LED', cost: 480 }],
    ['เครื่องวัดอุณหภูมิหน้าผากไม่แสดงผล', 'เครื่องวัดไข้อินฟราเรด', 'จุดคัดกรองหน้าโรงพยาบาล', 'bm', 'normal', 'in_progress', 64, 3, null, 2, { resolution: 'เปลี่ยนแบตเตอรี่และปรับเทียบค่า' }],
    ['ท่อน้ำทิ้งอ่างล้างมืออุดตัน', 'ท่อน้ำทิ้ง', 'ห้องทำแผล', 'pl', 'normal', 'in_progress', 44, 4, null, 0, { resolution: 'ล้างท่อและเปลี่ยนตะแกรงกรอง' }],
    ['ก๊อกน้ำห้องน้ำหญิงรั่ว', 'ก๊อกน้ำ', 'ห้องน้ำหญิง ชั้น 1', 'pl', 'normal', 'closed', 24 * 6, 4, null, 0, { resolution: 'เปลี่ยนซีลก๊อก', cost: 120, stars: 5 }],
    ['คอมพิวเตอร์ค้างบ่อย', 'คอมพิวเตอร์ตั้งโต๊ะ', 'ห้องการเงิน', 'it', 'normal', 'closed', 24 * 11, 3, null, 3, { resolution: 'เปลี่ยน SSD ลงระบบใหม่', cost: 1450, stars: 4 }],
    ['เก้าอี้ผู้ป่วยปรับระดับไม่ได้', 'เก้าอี้ผู้ป่วย', 'คลินิกฟอกไต', 'bm', 'high', 'closed', 24 * 18, 3, null, 1, { resolution: 'เปลี่ยนชุดกระบอกไฮดรอลิก', cost: 3200, stars: 5 }],
    ['แอร์ไม่เย็น', 'เครื่องปรับอากาศ 18,000 BTU', 'ห้องพักแพทย์', 'ac', 'normal', 'closed', 24 * 27, 2, null, 2, { resolution: 'เติมน้ำยาและล้างทำความสะอาด', cost: 900, stars: 4 }],
    ['ประตูห้องยาล็อกไม่ได้', 'ประตู/กุญแจ', 'ห้องยา', 'bd', 'high', 'closed', 24 * 40, 1, null, 0, { resolution: 'เปลี่ยนชุดล็อกประตู', cost: 650, stars: 5 }],
    ['ไฟส่องสว่างลานจอดรถดับ', 'โคมไฟสปอตไลท์', 'ลานจอดรถ', 'el', 'normal', 'closed', 24 * 55, 1, null, 1, { resolution: 'เปลี่ยนหลอดและสายไฟ', cost: 1800, stars: 4 }],
    ['โต๊ะทำงานลิ้นชักเสีย', 'โต๊ะทำงาน', 'งานพัสดุ', 'fn', 'low', 'closed', 24 * 72, 4, null, 3, { resolution: 'เปลี่ยนรางลิ้นชัก', cost: 200 }],
    ['เครื่องชั่งน้ำหนักเพี้ยน', 'เครื่องชั่งน้ำหนัก', 'OPD คัดกรอง', 'bm', 'normal', 'closed', 24 * 95, 3, null, 0, { resolution: 'ปรับเทียบมาตรฐาน', cost: 500, stars: 5 }],
    ['เครื่องพิมพ์ติดสีจาง', 'เครื่องพิมพ์เลเซอร์', 'งานเวชระเบียน', 'it', 'low', 'closed', 24 * 120, 3, null, 3, { resolution: 'เปลี่ยนตลับหมึกและดรัม', cost: 2100, stars: 3 }],
    ['ชักโครกน้ำไหลไม่หยุด', 'ชักโครก', 'ห้องน้ำ ตึกผู้ป่วยใน', 'pl', 'normal', 'closed', 24 * 140, 4, null, 1, { resolution: 'เปลี่ยนลูกลอยและวาล์ว', cost: 380, stars: 5 }],
    ['เครื่องดูดเสมหะเสื่อมสภาพ', 'เครื่องดูดเสมหะ', 'ตึกผู้ป่วยใน', 'bm', 'normal', 'unrepairable', 24 * 30, 3, null, 1, { resolution: 'อายุใช้งานเกิน 12 ปี ค่าซ่อมสูงกว่าครึ่งราคาซื้อใหม่ เสนอจำหน่าย' }],
    ['โทรทัศน์ห้องรอตรวจจอแตก', 'โทรทัศน์ LED 43 นิ้ว', 'โถงรอ OPD', 'it', 'low', 'unrepairable', 24 * 45, 3, null, 0, { resolution: 'จอแตกจากแรงกระแทก ไม่คุ้มค่าซ่อม' }]
  ];
  /* ตัวอย่างเรื่องที่สุ่มเข้ามาตอนกด "จำลองเหตุการณ์" */
  const POOL = [
    ['เก้าอี้ห้องตรวจขาหัก', 'เก้าอี้ตรวจโรค', 'OPD ห้องตรวจ 5', 'fn', 'normal'], ['แอร์ไม่เย็น มีกลิ่นอับ', 'เครื่องปรับอากาศ 18,000 BTU', 'ห้องพักแพทย์', 'ac', 'normal'],
    ['หลอดไฟกระพริบ', 'หลอดไฟฟลูออเรสเซนต์', 'ห้องเก็บเวชภัณฑ์', 'el', 'low'], ['น้ำไม่ไหลที่อ่างล้างมือ', 'อ่างล้างมือ', 'ตึกผู้ป่วยใน ชั้น 2', 'pl', 'high'],
    ['เครื่องวัดออกซิเจนปลายนิ้วเสีย', 'Pulse Oximeter', 'ห้องฉุกเฉิน', 'bm', 'high'], ['อินเทอร์เน็ตหลุดบ่อย', 'Access Point', 'ตึกผู้ป่วยใน ชั้น 3', 'it', 'urgent'],
    ['ประตูห้องน้ำบานพับหลุด', 'ประตูห้องน้ำ', 'ห้องน้ำคนพิการ ชั้น 1', 'bd', 'normal'], ['โต๊ะพยาบาลลิ้นชักฝืด', 'โต๊ะพยาบาล', 'เคาน์เตอร์พยาบาล OPD', 'fn', 'low'],
    ['พัดลมติดผนังเสียงดัง', 'พัดลมติดผนัง', 'โถงรอรับบริการ', 'el', 'normal'], ['เตียงตรวจพับเก็บไม่ได้', 'เตียงตรวจ', 'ห้องตรวจสูติกรรม', 'bm', 'normal']
  ];

  let st = null, role = 'admin', persona = 'admin', timer = null;
  const setR = r => { persona = r || 'admin'; role = persona === 'technician2' ? 'technician' : persona };
  const RK = { new: 0, accepted: 1, inspecting: 2, waiting_parts: 4, outsourced: 4, in_progress: 4, ready_return: 5, closed: 6, unrepairable: 6 }; // ต้องตรงกับ sm_h_rank ในฐานข้อมูล

  const user = id => st.users.find(u => u.id === id);
  const cat = k => st.cats.find(c => c.key === k);
  const meUser = () => user(role === 'admin' ? 'd-admin' : role === 'coordinator' ? 'd-co' : role === 'technician' ? (persona === 'technician2' ? 'd-t2' : 'd-t1') : role === 'procurement' ? 'd-p1' : 'd-r1');
  const pad = (n, l = 4) => String(n).padStart(l, '0');
  const nextNo = () => { const d = new Date(); return 'SM' + pad((d.getFullYear() + 543) % 100, 2) + pad(d.getMonth() + 1, 2) + '-' + pad(++st.seq); };
  const pathTo = s => ({ new: ['new'], accepted: ['new', 'accepted'], inspecting: ['new', 'accepted', 'inspecting'],
    in_progress: ['new', 'accepted', 'inspecting', 'in_progress'], waiting_parts: ['new', 'accepted', 'inspecting', 'waiting_parts'], outsourced: ['new', 'accepted', 'inspecting', 'outsourced'],
    ready_return: ['new', 'accepted', 'inspecting', 'in_progress', 'ready_return'], closed: ['new', 'accepted', 'inspecting', 'in_progress', 'closed'], unrepairable: ['new', 'accepted', 'inspecting', 'unrepairable'] })[s];

  function addEv(t, kind, extra) { st.events.push({ id: ++st.eid, ticket_id: t.id, kind, created_at: iso(Date.now()), actor: meUser().display_name, ...extra }) }
  function notify(t, kind, message, to) { st.notifs.unshift({ id: ++st.nid, kind, ticket_id: t.id, no: t.no, title: t.title, message, to: to || null, read: false, created_at: iso(Date.now()) }) }

  function seed() {
    const now = Date.now();
    st = { users: USERS0.map(([id, username, display_name, department, r], i) => ({ id, username, display_name, department, phone: '053-92' + pad(1100 + i, 4), role: r, status: 'active', last_login: iso(now - (i + 1) * 3 * H) })),
      cats: CATS0.map(([key, name, technician_id]) => ({ key, name, technician_id })), tickets: [], events: [], extras: {}, notifs: [], transfers: [], photos: [], seq: 0, tid: 1000, xid: 0, pid: 0, eid: 0, nid: 0, wid: 0, procure: {},
      line: { map: { 'd-t1': 'U1a2b3c4d5e6f70011223344556677889', 'd-t2': 'U9f8e7d6c5b4a30011223344556677889' }, log: [], inbox: [{ line_user_id: 'Ud3m0n3w4dd0f1r1e5', display_name: 'ช่างประเสริฐ (LINE)', last_text: 'เข้าระบบ', last_seen: iso(now - 25 * 6e4) }, { line_user_id: 'Ud3m0n3w4dd0f1r1e6', display_name: 'อนันต์ M.', last_text: 'สวัสดีครับ', last_seen: iso(now - 3 * H) }] } };
    st.users.push({ id: 'd-pending', username: 'newstaff', display_name: 'คุณปรียา (รออนุมัติ)', department: 'งานโภชนาการ', phone: '053-921300', role: 'reporter', status: 'pending', last_login: null });
    SEED.slice().reverse().forEach((s, i) => {
      const [title, asset, location, category, priority, status, ageH, ti, dueD, ri, x = {}] = s;
      const created = now - ageH * H, updated = status === 'closed' || status === 'unrepairable' ? created + Math.min(ageH * 0.6, 20 + (i * 17) % 90) * H : now - Math.min(ageH * 0.35, 40) * H, tech = ti ? user('d-t' + ti) : null, rep = user('d-r' + (ri + 1)), path = pathTo(status);
      const t = { id: 'dt-' + (i + 1), no: '', title, description: 'ผู้แจ้งแจ้งอาการ: ' + title + ' บริเวณ' + location + ' ขอให้ตรวจสอบและแก้ไขโดยเร็ว', category, location, asset, priority, status, reporter_id: rep.id, reporter_name: rep.display_name, reporter_dept: rep.department, contact_phone: rep.phone, assigned_to: tech ? tech.id : null, assignee_name: tech ? tech.display_name : null, created_at: iso(created), updated_at: iso(updated), accepted_at: null, finished_at: null, closed_at: null, due_date: dueD === null ? null : new Date(now + dueD * DAY).toISOString().slice(0, 10), sort_key: i * 1000, vendor: x.vendor || '', parts_note: x.parts_note || '', resolution: x.resolution || '', cost: x.cost ?? null };
      st.tickets.push(t);
      path.forEach((s2, k) => { const at = created + (updated - created) * (k / Math.max(1, path.length - 1)); const actor = k === 0 ? rep.display_name : (tech || user('d-admin')).display_name;
        if (k === 0) st.events.push({ id: ++st.eid, ticket_id: t.id, kind: 'created', created_at: iso(created), actor, message: '' });
        else { st.events.push({ id: ++st.eid, ticket_id: t.id, kind: 'status', to_status: s2, created_at: iso(at), actor, message: s2 === 'closed' ? 'ตรวจรับเรียบร้อย ปิดงาน' : s2 === 'waiting_parts' ? x.parts_note || '' : s2 === 'outsourced' ? x.vendor || '' : '' });
          if (s2 === 'accepted') t.accepted_at = iso(at); if (s2 === 'ready_return') t.finished_at = iso(at); if (s2 === 'closed') { t.closed_at = iso(at); t.finished_at = t.finished_at || iso(at) } } });
      st.extras[t.id] = { diagnosis: ['new', 'accepted', 'inspecting'].includes(status) ? '' : '[ตรวจพบ]\nพบอาการตามที่แจ้ง' + (x.resolution ? ' — ' + x.resolution : ' กำลังดำเนินการแก้ไข') + '\n[สาเหตุ]\nชิ้นส่วนเสื่อมสภาพตามอายุการใช้งาน\n[ข้อเสนอแนะ]\nตรวจเช็กตามรอบทุก 6 เดือน\n[ความรุนแรง]\n' + ['ต่ำ', 'ปานกลาง', 'สูง'][i % 3] + '\n[ประเมิน]\nชม.=' + [1, 2, 3][i % 3] + ';บาท=' + [500, 1200, 2500][i % 3] + ';วัน=' + [1, 2, 3][i % 3], checklist: ['in_progress', 'waiting_parts', 'outsourced'].includes(status) ? [{ t: 'ตรวจสอบอาการ/หาสาเหตุ', d: true }, { t: 'เตรียมอะไหล่/อุปกรณ์', d: status !== 'in_progress' }, { t: 'ทดสอบหลังซ่อม', d: !!x.resolution }] : [], worklog: tech && status !== 'new' && status !== 'accepted' ? [{ id: ++st.wid, user_id: tech.id, by_name: tech.display_name, hours: [0.5, 1, 1.5, 2, 3][i % 5], note: 'ตรวจเช็กและแก้ไขเบื้องต้น', created_at: iso(updated) }] : [], rating: x.stars ? { stars: x.stars, note: x.stars >= 5 ? 'ซ่อมไว บริการดีมาก' : 'ใช้งานได้ปกติแล้ว' } : null };
    });
    st.tickets.reverse(); st.tickets.slice().sort((a, b) => new Date(a.created_at) - new Date(b.created_at)).forEach(t => t.no = nextNo()); // เลขที่เรียงตามเวลาแจ้ง
    st.teams = [{ id: 'd-tm1', name: 'ทีมแอร์และระบบไฟ', lead_id: 'd-t1', active: true, members: ['d-t1', 'd-t2'] }, { id: 'd-tm2', name: 'ทีมน้ำและอาคาร', lead_id: 'd-t4', active: true, members: ['d-t3', 'd-t4'] }];
    st.tickets.filter(t => OPEN(t.status) && ['d-t1', 'd-t2'].includes(t.assigned_to)).slice(0, 2).forEach(t => { t.team_id = 'd-tm1' });
    const nw = st.tickets.find(t => t.status === 'new' && !t.assigned_to); if (nw) { nw.team_id = 'd-tm1' }
    const xt = st.tickets.find(t => t.assigned_to === 'd-t1' && t.status === 'accepted' && !t.team_id);
    if (xt) st.transfers.push({ id: 'dx-0', ticket_id: xt.id, from_user: 'd-t1', to_user: 'd-t2', note: 'ติดงานเร่งด่วนที่ ICU', status: 'pending', created_at: iso(now - 2 * H) });
    st.notifs = st.tickets.filter(t => OPEN(t.status)).slice(0, 6).map(t => ({ id: ++st.nid, kind: t.status === 'new' ? 'created' : 'status', ticket_id: t.id, no: t.no, title: t.title, message: t.status === 'new' ? 'มีใบแจ้งซ่อมใหม่' : 'เปลี่ยนสถานะเป็น ' + SN[t.status], read: false, created_at: t.updated_at }));

    st.tickets.filter(t => t.status === 'waiting_parts' || t.status === 'outsourced').forEach((t, i) => {
      ensureProc(t); const p = st.procure[t.id], d0 = new Date(now + (i % 2 ? 3 : -1) * DAY).toISOString().slice(0, 10);
      if (i % 3 === 0) Object.assign(p, p.kind === 'parts' ? { step: 'ordered', pr_no: 'PR-69/0' + (10 + i), po_no: 'PO-69/0' + (50 + i), vendor: 'ร้านเอบีซี เซอร์วิส', expected_date: d0 } : { step: 'sent', vendor: 'บริษัท เมดิคอล เทค จำกัด', expected_date: d0 });
      else if (i % 3 === 1 && p.kind === 'parts') Object.assign(p, { step: 'requested', pr_no: 'PR-69/0' + (10 + i) });
    });
  }

  const inTeam = (uid, tid) => !!tid && st.teams.some(x => x.id === tid && x.active && x.members.includes(uid));
  const isLead = (uid, tid) => !!tid && st.teams.some(x => x.id === tid && x.active && x.lead_id === uid);
  const mineT = (m, t) => t.assigned_to === m.id || inTeam(m.id, t.team_id);
/* ---- พัสดุ: งานที่รออะไหล่/ส่งซ่อมภายนอก ---- */
  const PFLOW = { parts: ['pending', 'requested', 'ordered', 'awaiting', 'received'], outsource: ['pending', 'sent', 'returned'] };
  const PSTEP = { pending: 'อยู่ระหว่างดำเนินการ (ได้รับต้นเรื่องแล้ว)', requested: 'อยู่ระหว่างดำเนินการ (ระหว่างเสนอ)', ordered: 'อยู่ระหว่างดำเนินการ (ได้รับอนุมัติ)', awaiting: 'รออะไหล่', received: 'เสร็จสิ้นกระบวนการ', sent: 'ส่งซ่อมภายนอกแล้ว', returned: 'รับของคืนแล้ว' };
  const inProc = t => t.status === 'waiting_parts' || t.status === 'outsourced' || !!(st.procure && st.procure[t.id]);
  const withProc = t => { const p = st.procure && st.procure[t.id]; return { ...t, proc_step: p ? p.step : null, proc_eta: p ? p.expected_date : null } };
  function ensureProc(t) {
    if (t.status !== 'waiting_parts' && t.status !== 'outsourced') return;
    const kind = t.status === 'waiting_parts' ? 'parts' : 'outsource', cur = st.procure[t.id], now = iso(Date.now());
    if (!cur) st.procure[t.id] = { ticket_id: t.id, kind, step: 'pending', pr_no: '', po_no: '', vendor: t.vendor || '', items: t.parts_note || '', est_cost: null, cost: null, expected_date: null, note: '', received_at: null, created_at: now, updated_at: now, updated_by: null, updated_by_name: null };
    else if (cur.kind !== kind || cur.step === 'received' || cur.step === 'returned') Object.assign(st.procure[t.id], { kind, step: 'pending', pr_no: '', po_no: '', items: '', est_cost: null, cost: null, expected_date: null, note: '', received_at: null, created_at: now, updated_at: now });
  }
  const procList = () => Object.values(st.procure).filter(p => { const t = st.tickets.find(x => x.id === p.ticket_id); return t && (role !== 'procurement' || inProc(t)) });
  function procSave(t, b) {
    if (!['procurement', 'admin', 'coordinator'].includes(role)) throw new Error('เฉพาะเจ้าหน้าที่พัสดุ ผู้ประสานงาน หรือผู้ดูแลระบบ');
    const o = st.procure[t.id]; if (!o) throw new Error('งานนี้ไม่อยู่ในขั้นรออะไหล่หรือส่งซ่อมภายนอก');
    if (t.status === 'closed' || t.status === 'unrepairable') throw new Error('งานนี้ปิดแล้ว แก้ไขข้อมูลพัสดุไม่ได้');
    const stp = b.step || o.step; if (!PFLOW[o.kind].includes(stp)) throw new Error('ขั้นตอนไม่ถูกต้องสำหรับงานประเภทนี้');
    const r = { ...o, step: stp }, s = k => String(b[k] == null ? o[k] : b[k]).trim(), num = k => { if (!(k in b)) return o[k]; const v = String(b[k]).trim(); if (v === '') return null; const n = Number(v); if (isNaN(n)) throw new Error('ตัวเลขหรือวันที่ไม่ถูกต้อง'); if (n < 0) throw new Error('จำนวนเงินต้องไม่ติดลบ'); return n };
    r.pr_no = s('pr_no').slice(0, 60); r.po_no = s('po_no').slice(0, 60); r.vendor = s('vendor').slice(0, 200); r.items = s('items').slice(0, 500); r.note = s('note').slice(0, 500);
    r.est_cost = num('est_cost'); r.cost = num('cost'); if ('expected_date' in b) r.expected_date = String(b.expected_date || '').trim() || null;
    if ((r.step === 'ordered' || r.step === 'awaiting' || r.step === 'sent') && !r.vendor) throw new Error('กรุณาระบุร้านค้า/ผู้ให้บริการ');
    const now = iso(Date.now()); r.received_at = (r.step === 'received' || r.step === 'returned') ? (o.received_at || now) : null; r.updated_at = now; r.updated_by = meUser().id; r.updated_by_name = meUser().display_name;
    st.procure[t.id] = r; if (r.vendor) t.vendor = r.vendor; if (r.items) t.parts_note = r.items; t.updated_at = now;
    if (r.step !== o.step || r.expected_date !== o.expected_date || r.po_no !== o.po_no || r.pr_no !== o.pr_no || r.vendor !== o.vendor) {
      const msg = 'พัสดุ: ' + PSTEP[r.step] + (r.pr_no ? ' · PR ' + r.pr_no : '') + (r.po_no ? ' · PO ' + r.po_no : '') + (r.vendor ? ' · ' + r.vendor : '');
      addEv(t, 'procure', { message: msg }); notify(t, 'procure', msg);
    }
    return r;
  }
  const visible = () => { const m = meUser(); return role === 'reporter' ? st.tickets.filter(t => t.reporter_id === m.id) : role === 'technician' ? st.tickets.filter(t => mineT(m, t)) : st.tickets };
  const CO = () => role === 'admin' || role === 'coordinator';
  const canSee = t => CO() || t.reporter_id === meUser().id || (role === 'technician' && mineT(meUser(), t)) || role === 'procurement';
  const canWork = t => CO() || (role === 'technician' && mineT(meUser(), t));
  const techs = () => st.users.filter(u => u.role === 'technician' && u.status === 'active').map(u => { const mine = st.tickets.filter(t => t.assigned_to === u.id && OPEN(t.status)), by = {}; mine.forEach(t => { by[t.status] = (by[t.status] || 0) + 1 });
    return { id: u.id, display_name: u.display_name, department: u.department, open: mine.length, overdue: mine.filter(t => t.due_date && t.status !== 'ready_return' && new Date(t.due_date + 'T23:59:59') < Date.now()).length, by_status: by } });
  const teamJ = x => { const op = st.tickets.filter(t => t.team_id === x.id && OPEN(t.status)), m = meUser(); return { id: x.id, name: x.name, lead_id: x.lead_id, lead_name: x.lead_id ? user(x.lead_id).display_name : null, active: x.active, members: x.members.map(id => ({ id, display_name: user(id).display_name })).sort((a, b) => (b.id === x.lead_id) - (a.id === x.lead_id)), open: op.length, overdue: op.filter(t => t.due_date && t.status !== 'ready_return' && new Date(t.due_date + 'T23:59:59') < Date.now()).length, mine: x.members.includes(m.id) } };
  const teamsFor = () => st.teams.filter(x => role === 'admin' || (x.active && (role === 'coordinator' || role === 'executive' || x.members.includes(meUser().id)))).map(teamJ);
  const transfersFor = () => { const m = meUser(); return st.transfers.filter(x => x.status === 'pending' && (CO() || x.from_user === m.id || x.to_user === m.id)).map(x => { const t = st.tickets.find(y => y.id === x.ticket_id) || {}; return { id: x.id, ticket_id: x.ticket_id, no: t.no, title: t.title, location: t.location, from_user: x.from_user, from_name: user(x.from_user).display_name, to_user: x.to_user, to_name: user(x.to_user).display_name, note: x.note, created_at: x.created_at } }) };
  const cancelXf = t => st.transfers.forEach(x => { if (x.ticket_id === t.id && x.status === 'pending') x.status = 'cancelled' });
  const find = id => { const t = st.tickets.find(x => x.id === id); if (!t || !canSee(t)) throw new Error('ไม่พบงานซ่อมนี้'); return t };
  const findW = id => { const t = find(id); if (!canWork(t)) throw new Error('คุณไม่มีสิทธิ์ดำเนินการกับงานนี้'); return t };
  const stepsOf = t => st.events.filter(e => e.ticket_id === t.id && e.kind === 'status').map(e => ({ name: SN[e.to_status] || e.to_status, at: e.created_at }));

  function dash() {
    const now = Date.now(), T = st.tickets, open = T.filter(t => OPEN(t.status)), closed = T.filter(t => t.status === 'closed'), rated = Object.values(st.extras).map(x => x.rating).filter(Boolean);
    const by_status = {}; STAT.forEach(([k]) => by_status[k] = T.filter(t => t.status === k).length);
    const by_category = {}; T.forEach(t => by_category[t.category] = (by_category[t.category] || 0) + 1);
    const by_month = []; for (let i = 5; i >= 0; i--) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); const y = d.getFullYear(), m = d.getMonth();
      by_month.push({ m: d.toLocaleDateString('th-TH', { month: 'short', year: '2-digit' }), n: T.filter(t => { const c = new Date(t.created_at); return c.getFullYear() === y && c.getMonth() === m }).length }) }
    const hrs = closed.map(t => (new Date(t.closed_at) - new Date(t.created_at)) / H);
    return { open: open.length, overdue: open.filter(t => t.due_date && t.status !== 'ready_return' && new Date(t.due_date + 'T23:59:59') < now).length, unassigned: open.filter(t => !t.assigned_to && !t.team_id).length,
      last30: T.filter(t => now - new Date(t.created_at) < 30 * DAY).length, avg_close_hours: hrs.length ? Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length * 10) / 10 : null,
      avg_stars: rated.length ? Math.round(rated.reduce((a, r) => a + r.stars, 0) / rated.length * 10) / 10 : null, ratings: rated.length, by_status, by_category, by_month,
      by_tech: st.users.filter(u => u.role === 'technician').map(u => ({ name: u.display_name, open: open.filter(t => t.assigned_to === u.id).length, done: T.filter(t => t.assigned_to === u.id && ['closed', 'ready_return'].includes(t.status)).length })),
      work_hours: Object.values(st.extras).reduce((a, x) => a + x.worklog.reduce((b, w) => b + Number(w.hours), 0), 0), total_cost: T.reduce((a, t) => a + Number(t.cost || 0), 0) };
  }

  function move(t, status, note, p) {
    const me = meUser();
    if (role === 'reporter') throw new Error('ผู้แจ้งซ่อมไม่มีสิทธิ์เปลี่ยนสถานะ');
    if (role === 'procurement') throw new Error('คุณไม่มีสิทธิ์ดำเนินการกับงานนี้');
    if (role === 'technician' && !mineT(me, t)) throw new Error('ย้ายได้เฉพาะงานที่ได้รับมอบหมายให้คุณหรือทีมของคุณ');
    if (role === 'technician' && status !== t.status) {
      if (status === 'closed' || status === 'ready_return') throw new Error('ช่างปิดงานเองไม่ได้ ให้ผู้ประสานงานหรือผู้ดูแลระบบตรวจรับและปิดงาน');
      if ((RK[status] ?? 0) < (RK[t.status] ?? 0) && !isLead(me.id, t.team_id)) throw new Error('ช่างย้อนสถานะกลับไม่ได้ หากต้องแก้ไขให้แจ้งผู้ประสานงานหรือหัวหน้าทีม');
    }
    if (status === 'closed' || status === 'unrepairable') cancelXf(t);
    if (status !== t.status) {
      t.status = status; const now = iso(Date.now());
      if (status === 'accepted' && !t.accepted_at) t.accepted_at = now; if (status === 'ready_return') t.finished_at = now; if (status === 'closed') { t.closed_at = now; t.finished_at = t.finished_at || now }
      addEv(t, 'status', { to_status: status, message: note || '' }); notify(t, 'status', 'เปลี่ยนสถานะเป็น ' + SN[status]); ensureProc(t);
    }
    if (p) ['parts_note', 'vendor', 'resolution', 'cost'].forEach(k => { if (p[k] !== undefined) t[k] = k === 'cost' ? (p[k] === '' ? null : Number(p[k])) : p[k] });
    t.updated_at = iso(Date.now()); return t;
  }

  function createTicket(p, me) {
    if (!String(p.form_no || '').trim()) throw new Error('กรุณากรอกเลขที่ใบแจ้งซ่อม');
    if (!p.title || !p.category) throw new Error('กรุณากรอกอาการและเลือกประเภทงาน');
    if (p.category === 'other' && String(p.category_other || '').trim().length < 2) throw new Error('กรุณาระบุประเภทงานซ่อม (อื่น ๆ)');
    const c = cat(p.category), tech = c && c.technician_id ? user(c.technician_id) : null;
    const t = { id: 'dt-' + (++st.tid), no: nextNo(), title: p.title, description: p.description || '', category: p.category, category_other: p.category === 'other' ? String(p.category_other).trim() : null, form_no: String(p.form_no).trim(), location: p.location || '', asset: p.asset || '', priority: p.priority || 'normal', status: 'new', reporter_id: me.id, reporter_name: me.display_name, reporter_dept: me.department, contact_phone: p.contact_phone || '', assigned_to: tech ? tech.id : null, assignee_name: tech ? tech.display_name : null, created_at: iso(Date.now()), updated_at: iso(Date.now()), accepted_at: null, finished_at: null, closed_at: null, due_date: null, sort_key: -Date.now(), vendor: '', parts_note: '', resolution: '', cost: null };
    st.tickets.unshift(t); st.extras[t.id] = { diagnosis: '', checklist: [], worklog: [], rating: null };
    st.events.push({ id: ++st.eid, ticket_id: t.id, kind: 'created', created_at: t.created_at, actor: me.display_name, message: '' }); notify(t, 'created', 'มีใบแจ้งซ่อมใหม่'); return t;
  }

  function run(fn, a) {
    switch (fn) {
      case 'sm_api_bootstrap': return { me: meUser(), statuses: STAT.map(([key, name]) => ({ key, name })), categories: st.cats, tickets: visible().map(withProc), procure: ['admin', 'coordinator', 'procurement'].includes(role) ? procList() : [], teams: teamsFor(), techs: techs(), transfers: transfersFor(), users: role === 'admin' ? st.users : [] };
      case 'sm_api_procure_start': { if (!['procurement', 'admin', 'coordinator'].includes(role)) throw new Error('เฉพาะเจ้าหน้าที่พัสดุ ผู้ประสานงาน หรือผู้ดูแลระบบ'); const t = find(a.p_id), me = meUser(), o = t.status;
        if (!['parts', 'outsource', 'release'].includes(a.p_kind)) throw new Error('ประเภทไม่ถูกต้อง'); let ns, msg;
        if (a.p_kind === 'release') { if (!['waiting_parts', 'outsourced'].includes(o)) throw new Error('งานนี้ไม่ได้อยู่ในขั้นรออะไหล่หรือส่งซ่อมภายนอก'); ns = 'in_progress'; msg = 'พัสดุ: ยกเลิกการรออะไหล่/ส่งซ่อมภายนอก กลับไปกำลังซ่อม' }
        else { if (!['accepted', 'inspecting', 'in_progress', 'waiting_parts', 'outsourced'].includes(o)) throw new Error('ใบงานต้องรับเรื่องแล้วและยังซ่อมไม่เสร็จ จึงจะส่งเข้าขั้นพัสดุได้'); ns = a.p_kind === 'parts' ? 'waiting_parts' : 'outsourced'; msg = 'พัสดุ: ' + (a.p_kind === 'parts' ? 'เปลี่ยนเป็นรออะไหล่/จัดซื้อ' : 'เปลี่ยนเป็นส่งซ่อมภายนอก') + (a.p_note ? ' — ' + a.p_note : '') }
        const it = String(a.p_items || '').trim(), vd = String(a.p_vendor || '').trim(); if (a.p_kind === 'outsource' && vd) t.vendor = vd; if (a.p_kind === 'parts' && it) t.parts_note = it;
        t.status = ns; t.updated_at = iso(Date.now()); ensureProc(t); const pr = st.procure[t.id]; if (pr && a.p_kind !== 'release') { if (it) pr.items = it; if (vd) pr.vendor = vd }
        addEv(t, 'status', { from_status: o, to_status: ns, message: msg }); notify(t, 'status', msg); return t }
      case 'sm_api_procure_save': return procSave(find(a.p_id), a.p || {});
      case 'sm_api_dashboard': return dash();
      case 'sm_api_notifs': { const m = meUser(), ids = new Set(visible().map(t => t.id)), items = st.notifs.filter(n => n.to ? n.to === m.id : (CO() || ids.has(n.ticket_id))).slice(0, 40); return { unread: items.filter(n => !n.read).length, items } }
      case 'sm_api_notifs_read': st.notifs.forEach(n => { if (a.p_id == null || n.id === a.p_id) n.read = true }); return run('sm_api_notifs', {});
      case 'sm_api_ticket_detail': { const t = find(a.p_id); return { ticket: withProc(t), procure: st.procure[t.id] || null, events: st.events.filter(e => e.ticket_id === t.id), photos: st.photos.filter(p => p.ticket_id === t.id) } }
      case 'sm_api_extras': { const t = find(a.p_id); return JSON.parse(JSON.stringify(st.extras[t.id] || { diagnosis: '', checklist: [], worklog: [], rating: null })) }
      case 'sm_api_move_ticket': { const t = move(findW(a.p_id), a.p_status, a.p_note, a.p); if (a.p_sort != null) t.sort_key = a.p_sort; return t }
      case 'sm_api_assign_ticket': { if (!CO()) throw new Error('เฉพาะผู้ดูแลระบบหรือผู้ประสานงาน'); const t = find(a.p_id), u = a.p_tech ? user(a.p_tech) : null, old = t.assigned_to; if (old && old !== (u && u.id)) notify(t, 'assign', 'งาน ' + t.no + ' ถูกเปลี่ยนช่างโดย ' + meUser().display_name, old); cancelXf(t); const dropT = !!(t.team_id && u && !inTeam(u.id, t.team_id)); if (dropT) t.team_id = null; t.assigned_to = u ? u.id : null; t.assignee_name = u ? u.display_name : null; t.updated_at = iso(Date.now());
        addEv(t, 'assign', { message: u ? 'มอบหมายให้ ' + u.display_name + (dropT ? ' (ถอดงานออกจากทีม)' : '') : 'ยกเลิกการมอบหมาย' }); if (u) notify(t, 'assign', 'มอบหมายงานให้ ' + u.display_name); return t }
      case 'sm_api_save_team': { const p = a.p || {}; let x = p.id && st.teams.find(y => y.id === p.id); const isAdm = CO();
        if (!(isAdm || (x && role === 'technician' && x.lead_id === meUser().id))) throw new Error('เฉพาะผู้ดูแลระบบ ผู้ประสานงาน หรือหัวหน้าทีม (หัวหน้าทีมจัดการได้เฉพาะสมาชิก)');
        const mem = Array.from(new Set(p.members || []));
        if (isAdm) { const nm = String(p.name || '').trim(); if (nm.length < 2) throw new Error('กรุณาตั้งชื่อทีมอย่างน้อย 2 ตัวอักษร'); if (st.teams.some(y => y !== x && y.name.trim().toLowerCase() === nm.toLowerCase())) throw new Error('มีทีมชื่อนี้อยู่แล้ว');
          if (!x) { x = { id: 'd-tm' + (100 + (++st.wid)), members: [] }; st.teams.push(x) } x.name = nm; x.lead_id = p.lead_id || null; x.active = p.active !== false }
        if (x.lead_id && !mem.includes(x.lead_id)) mem.push(x.lead_id);
        if (!x.active && st.tickets.some(t => t.team_id === x.id && OPEN(t.status))) throw new Error('ทีมนี้ยังมีงานค้าง กรุณาย้ายงานไปทีมอื่นก่อนปิดทีม');
        x.members = mem; st.tickets.forEach(t => { if (t.team_id === x.id && t.assigned_to && !mem.includes(t.assigned_to) && OPEN(t.status)) { t.assigned_to = null; t.assignee_name = null } }); return teamJ(x) }
      case 'sm_api_assign_team': { if (!CO()) throw new Error('เฉพาะผู้ดูแลระบบหรือผู้ประสานงาน'); const t = findW(a.p_id); if (!OPEN(t.status)) throw new Error('งานที่ปิดแล้วมอบหมายไม่ได้'); cancelXf(t);
        if (!a.p_team) { t.team_id = null; t.updated_at = iso(Date.now()); addEv(t, 'assign', { message: 'ยกเลิกการมอบหมายให้ทีม' }); return t }
        const x = st.teams.find(y => y.id === a.p_team && y.active); if (!x) throw new Error('ไม่พบทีมที่เลือก'); if (!x.members.length) throw new Error('ทีมนี้ยังไม่มีสมาชิก');
        if (t.assigned_to && !x.members.includes(t.assigned_to)) { t.assigned_to = null; t.assignee_name = null } t.team_id = x.id; t.updated_at = iso(Date.now());
        addEv(t, 'assign', { message: 'มอบหมายให้ทีม ' + x.name + (x.lead_id ? ' (หัวหน้า ' + user(x.lead_id).display_name + ')' : '') }); notify(t, 'assign', 'มอบหมายให้ทีม ' + x.name); return t }
      case 'sm_api_team_assign': { const t = find(a.p_id), me = meUser(); if (!t.team_id) throw new Error('งานนี้ไม่ได้มอบหมายให้ทีม'); if (!OPEN(t.status)) throw new Error('งานที่ปิดแล้วเปลี่ยนผู้รับผิดชอบไม่ได้');
        if (!(CO() || isLead(me.id, t.team_id) || (role === 'technician' && inTeam(me.id, t.team_id)))) throw new Error('เฉพาะสมาชิกของทีมนี้เท่านั้นที่กำหนดผู้รับผิดชอบได้');
        const u = a.p_member ? user(a.p_member) : null; if (u && !inTeam(u.id, t.team_id)) throw new Error('ผู้รับผิดชอบต้องเป็นสมาชิกของทีมนี้');
        cancelXf(t); t.assigned_to = u ? u.id : null; t.assignee_name = u ? u.display_name : null; t.updated_at = iso(Date.now());
        addEv(t, 'assign', { message: !u ? me.display_name + ' ปล่อยงานให้ทั้งทีมรับผิดชอบร่วมกัน' : u.id === me.id ? me.display_name + ' รับงานนี้' : me.display_name + ' กำหนดให้ ' + u.display_name + ' เป็นผู้รับผิดชอบหลัก' }); return t }
      case 'sm_api_transfer_now': { const t = find(a.p_id), me = meUser();
        if (!(CO() || (role === 'technician' && (t.assigned_to === me.id || inTeam(me.id, t.team_id))))) throw new Error('เฉพาะผู้รับผิดชอบหรือสมาชิกทีมของงานนี้เท่านั้นที่โอนงานได้');
        if (!OPEN(t.status)) throw new Error('งานที่ปิดแล้วโอนไม่ได้'); if (!!a.p_to === !!a.p_team) throw new Error('กรุณาเลือกช่างหรือทีมปลายทางอย่างใดอย่างหนึ่ง');
        const note = String(a.p_note || '').trim().slice(0, 300); let msg; cancelXf(t);
        if (a.p_to) { const to = user(a.p_to); if (!to || to.role !== 'technician') throw new Error('ไม่พบช่างที่เลือก'); if (t.assigned_to === to.id) throw new Error('งานนี้อยู่กับช่างคนนี้แล้ว');
          const keep = t.team_id && inTeam(to.id, t.team_id); t.assigned_to = to.id; t.assignee_name = to.display_name; if (!keep) t.team_id = null; msg = me.display_name + ' โอนงานให้ ' + to.display_name }
        else { const x = st.teams.find(y => y.id === a.p_team && y.active); if (!x) throw new Error('ไม่พบทีมที่เลือก'); if (!x.members.length) throw new Error('ทีมนี้ยังไม่มีสมาชิก'); if (t.team_id === x.id && !t.assigned_to) throw new Error('งานนี้อยู่กับทีมนี้แล้ว');
          if (t.team_id !== x.id) { t.assigned_to = null; t.assignee_name = null } t.team_id = x.id; msg = me.display_name + ' โอนงานให้ทีม ' + x.name }
        t.updated_at = iso(Date.now()); addEv(t, 'transfer', { message: msg + (note ? ' — ' + note : '') }); notify(t, 'assign', msg); return t }
      case 'sm_api_create_ticket': return createTicket(a.p || {}, meUser());
      case 'sm_api_update_ticket': { const t = find(a.p_id); Object.assign(t, a.p || {}); if (t.cost === '') t.cost = null; t.updated_at = iso(Date.now()); addEv(t, 'edit', { message: '' }); return t }
      case 'sm_api_delete_ticket': { const t = find(a.p_id); st.tickets = st.tickets.filter(x => x !== t); return { ok: true } }
      case 'sm_api_save_extra': { const t = find(a.p_id), x = st.extras[t.id] || (st.extras[t.id] = { worklog: [], rating: null }); x.diagnosis = a.p_diag || ''; x.checklist = (a.p_list || []).filter(c => c.t); return { ok: true } }
      case 'sm_api_add_worklog': { const t = find(a.p_id), me = meUser(); st.extras[t.id].worklog.push({ id: ++st.wid, user_id: me.id, by_name: me.display_name, hours: a.p_hours, note: a.p_note || '', created_at: iso(Date.now()) }); return { ok: true } }
      case 'sm_api_del_worklog': Object.values(st.extras).forEach(x => x.worklog = x.worklog.filter(w => w.id !== Number(a.p_id))); return { ok: true };
      case 'sm_api_add_comment': { const t = find(a.p_id); if (!String(a.p_msg || '').trim()) throw new Error('กรุณาพิมพ์ข้อความ'); addEv(t, 'comment', { message: a.p_msg }); notify(t, 'comment', 'ความคิดเห็นใหม่'); return { ok: true } }
      case 'sm_api_rate': { const t = find(a.p_id); st.extras[t.id].rating = { stars: a.p_stars, note: a.p_note || '' }; return { ok: true } }
      case 'sm_api_transfer_request': { const t = find(a.p_id), me = meUser(), to = user(a.p_to);
        if (role !== 'technician' || t.assigned_to !== me.id) throw new Error('เฉพาะช่างผู้รับผิดชอบงานนี้เท่านั้นที่ขอโอนงานได้');
        if (!OPEN(t.status)) throw new Error('งานที่ปิดแล้วโอนไม่ได้'); if (!to || to.role !== 'technician') throw new Error('ไม่พบช่างที่เลือก'); if (to.id === me.id) throw new Error('ไม่สามารถโอนงานให้ตัวเองได้');
        cancelXf(t); const x = { id: 'dx-' + (++st.xid), ticket_id: t.id, from_user: me.id, to_user: to.id, note: a.p_note || '', status: 'pending', created_at: iso(Date.now()) }; st.transfers.push(x);
        addEv(t, 'transfer', { message: 'ขอโอนงานให้ ' + to.display_name + ' (รอยอมรับ)' + (x.note ? ' — ' + x.note : '') }); notify(t, 'transfer', me.display_name + ' ขอโอนงาน ' + t.no + ' ให้คุณ กรุณายอมรับหรือปฏิเสธ', to.id); return { id: x.id } }
      case 'sm_api_transfer_respond': { const x = st.transfers.find(y => y.id === a.p_transfer), me = meUser(); if (!x || x.status !== 'pending') throw new Error('คำขอโอนงานนี้ดำเนินการไปแล้วหรือไม่มีอยู่');
        if (x.to_user !== me.id) throw new Error('เฉพาะช่างปลายทางเท่านั้นที่ตอบรับได้'); const t = st.tickets.find(y => y.id === x.ticket_id), fn = user(x.from_user).display_name;
        if (a.p_accept) { if (t.assigned_to !== x.from_user || !OPEN(t.status)) throw new Error('งานนี้ถูกเปลี่ยนแปลงแล้ว ไม่สามารถโอนได้');
          t.assigned_to = me.id; t.assignee_name = me.display_name; t.updated_at = iso(Date.now()); x.status = 'accepted'; addEv(t, 'assign', { message: 'โอนงานจาก ' + fn + ' ให้ ' + me.display_name + ' (ยอมรับแล้ว)' }); notify(t, 'transfer', me.display_name + ' ยอมรับงาน ' + t.no + ' ที่คุณโอนให้แล้ว', x.from_user) }
        else { x.status = 'declined'; addEv(t, 'transfer', { message: me.display_name + ' ปฏิเสธการรับโอนงาน' }); ['d-admin', 'd-co', x.from_user].forEach(u => notify(t, 'transfer', me.display_name + ' ปฏิเสธรับโอนงาน ' + t.no + ' กรุณาแจ้งผู้ประสานงานเพื่อเปลี่ยนช่าง', u)) }
        return { ok: true, accepted: !!a.p_accept } }
      case 'sm_api_transfer_cancel': { const x = st.transfers.find(y => y.id === a.p_transfer), me = meUser(); if (!x || x.status !== 'pending') throw new Error('คำขอโอนงานนี้ดำเนินการไปแล้วหรือไม่มีอยู่');
        if (!(x.from_user === me.id || CO())) throw new Error('ไม่มีสิทธิ์ยกเลิกคำขอนี้'); x.status = 'cancelled'; addEv(st.tickets.find(y => y.id === x.ticket_id), 'transfer', { message: 'ยกเลิกคำขอโอนงาน' }); return { ok: true } }
      case 'sm_api_check_upload': { const t = find(a.p_ticket);
        if (a.p_kind === 'after' && !canWork(t)) throw new Error('เฉพาะช่างผู้รับผิดชอบเท่านั้นที่แนบรูปหลังซ่อมได้');
        if (a.p_kind === 'before' && !(canWork(t) || t.reporter_id === meUser().id)) throw new Error('ไม่มีสิทธิ์แนบรูปในงานนี้');
        if (st.photos.filter(p => p.ticket_id === t.id && p.kind === a.p_kind).length >= 12) throw new Error('แนบรูปได้สูงสุด 12 รูปต่อประเภท'); return t.no }
      case 'sm_api_add_photo': { run('sm_api_check_upload', a); const t = find(a.p_ticket), me = meUser();
        const p = { id: 'dp-' + (++st.pid), ticket_id: t.id, kind: a.p_kind, drive_id: a.p_drive_id, name: a.p_name || '', uploaded_by: me.id, by_name: me.display_name, created_at: iso(Date.now()) }; st.photos.push(p);
        addEv(t, 'photo', { message: a.p_kind === 'before' ? 'แนบรูปก่อนซ่อม' : 'แนบรูปหลังซ่อม' }); return p }
      case 'sm_api_remove_photo': { const p = st.photos.find(x => x.id === a.p_id); if (!p) throw new Error('ไม่พบรูปนี้'); if (!(CO() || p.uploaded_by === meUser().id)) throw new Error('ลบได้เฉพาะรูปที่ตัวเองแนบ');
        st.photos = st.photos.filter(x => x !== p); return { ok: true } }
      case 'sm_api_set_category_tech': { const c = cat(a.p_key); if (c) c.technician_id = a.p_tech || null; return { ok: true } }
      case 'sm_api_save_user': { const p = a.p || {}; let u = p.id && user(p.id); if (!u) { u = { id: 'd-u' + (++st.wid), username: p.username, last_login: null }; st.users.push(u) }
        Object.assign(u, { display_name: p.display_name, department: p.department, phone: p.phone, role: p.role, status: p.status }); return u }
      case 'sm_api_change_password': return { ok: true };
      case 'sm_api_activity': {
        const days = Math.min(Math.max(+a.p_days || 7, 1), 90), since = Date.now() - days * 864e5, out = [];
        visible().forEach(t => {
          const es = st.events.filter(e => e.ticket_id === t.id && new Date(e.created_at).getTime() >= since); if (!es.length) return;
          const last = es.reduce((m, e) => (e.id > m.id ? e : m), es[0]);
          out.push({ id: t.id, no: t.no, form_no: t.form_no || '', title: t.title, status: t.status, priority: t.priority, category: t.category, category_other: t.category_other || null, assignee_name: t.assignee_name || null, n: es.length, kinds: [...new Set(es.map(e => e.kind))], last: { kind: last.kind, to_status: last.to_status || null, message: String(last.message || '').slice(0, 160), actor: last.actor || 'ระบบ', at: last.created_at } })
        });
        out.sort((x, y) => new Date(y.last.at) - new Date(x.last.at)); return out.slice(0, Math.min(+a.p_limit || 100, 200))
      }
      case 'sm_api_set_avatar': { const m = meUser(); m.avatar = a.p_avatar || null; return { ok: true, avatar: m.avatar }; }
      case 'sm_api_logout': return { ok: true };
      case 'sm_api_track': { const t = st.tickets.find(x => x.no === String(a.p_no || '').trim().toUpperCase()); if (!t) return { found: false };
        return { found: true, no: t.no, status: t.status, status_name: SN[t.status], category: cat(t.category)?.name || '', created_at: t.created_at, updated_at: t.updated_at, due_date: t.due_date, steps: stepsOf(t) } }
      case 'sm_api_public_repairs': return st.tickets.filter(t => OPEN(t.status) || Date.now() - new Date(t.updated_at) < 14 * DAY).map(t => ({ no: t.no, title: t.title, asset: t.asset, location: t.location, category: cat(t.category)?.name || '', status: t.status, status_name: SN[t.status], created_at: t.created_at, updated_at: t.updated_at, due_date: t.due_date }));
    }
    throw new Error('โหมดจำลองยังไม่รองรับ ' + fn);
  }

  /* ----- LINE (จำลอง) ----- */
  function line(action, p) {
    return new Promise(ok => setTimeout(() => {
      if (!st) return ok({ error: 'demo stopped' });
      const L = st.line;
      if (action === 'status') return ok({ configured: true, secret: true, site_url: location.origin + '/', login: false, webhook: 'https://(โหมดจำลอง)/functions/v1/line-webhook', map: { ...L.map } });
      if (action === 'save_settings') return ok({ ok: true, saved: Object.values(p.values || {}).filter(v => String(v).trim()).length });
      if (action === 'inbox') return ok({ inbox: L.inbox.filter(x => !Object.values(L.map).includes(x.line_user_id)) });
      if (action === 'save_map') { if (!p.line_user_id) delete L.map[p.user_id]; else L.map[p.user_id] = p.line_user_id; return ok({ ok: true }) }
      if (action === 'bind_role') {
        let uid = p.user_id; const u0 = uid ? st.users.find(x => x.id === uid) : null;
        if (!u0) { uid = 'd-line' + (++st.seq); st.users.push({ id: uid, username: 'line_' + uid, display_name: p.name || 'ผู้ใช้ LINE', department: '', phone: '', role: p.role, status: 'active', last_login: null }); } else u0.role = p.role;
        Object.keys(L.map).forEach(k => { if (L.map[k] === p.line_user_id && k !== uid) delete L.map[k]; });
        L.map[uid] = p.line_user_id; return ok({ ok: true, user_id: uid, created: !u0 });
      }
      if (action === 'unbind') { Object.keys(L.map).forEach(k => { if (L.map[k] === p.line_user_id) delete L.map[k]; }); return ok({ ok: true }); }
      if (action === 'log') return ok({ log: L.log.slice(0, 40) });
      if (action === 'test' || action === 'notify_assign') { L.log.unshift({ kind: action === 'test' ? 'test' : 'assign', to_id: p.to || L.map[p.tech_id] || '-', ticket_no: p.ticket?.no || null, ok: true, detail: 'จำลอง — ไม่ได้ส่งจริง', created_at: iso(Date.now()) }); return ok({ sent: true }) }
      ok({ error: 'unknown action' });
    }, 150));
  }

  /* ----- จำลองเหตุการณ์ ----- */
  function simulate() {
    const keep = persona; role = 'admin'; let msg = '';
    try {
      const open = st.tickets.filter(t => OPEN(t.status));
      if (Math.random() < 0.4 || !open.length) {
        const [title, asset, location, category, priority] = pick(POOL), rep = pick(st.users.filter(u => u.role === 'reporter' && u.status === 'active'));
        const t = createTicket({ title, asset, location, category, priority, contact_phone: rep.phone }, rep);
        msg = 'มีใบแจ้งซ่อมใหม่ ' + t.no + ' — ' + title;
      } else {
        const t = pick(open), nx = { new: 'accepted', accepted: 'inspecting', inspecting: pick(['in_progress', 'waiting_parts']), in_progress: pick(['closed', 'waiting_parts', 'outsourced']), waiting_parts: 'in_progress', outsourced: 'in_progress', ready_return: 'closed' }[t.status];
        if (!t.assigned_to) { const c = cat(t.category), u = c && c.technician_id ? user(c.technician_id) : user('d-t1'); t.assigned_to = u.id; t.assignee_name = u.display_name }
        move(t, nx, '', nx === 'waiting_parts' ? { parts_note: 'รออะไหล่จากผู้จำหน่าย' } : nx === 'outsourced' ? { vendor: 'ศูนย์บริการภายนอก' } : nx === 'closed' ? { resolution: 'ตรวจรับเรียบร้อย' } : null);
        msg = t.no + ' → ' + SN[nx];
      }
    } finally { setR(keep) }
    if (X.onChange) X.onChange(msg);
    return msg;
  }

  const X = {
    onChange: null,
    get role() { return persona }, set role(r) { setR(r) }, get on() { return !!st }, get running() { return !!timer },
    start(r) { seed(); setR(r) }, reset() { seed() }, stop() { X.auto(false); st = null },
    api: (fn, a) => new Promise((ok, no) => setTimeout(() => { try { ok(JSON.parse(JSON.stringify(run(fn, a || {})))) } catch (e) { no(e) } }, 90 + Math.random() * 140)),
    line, simulate,
    auto(on) { clearInterval(timer); timer = null; if (on) timer = setInterval(simulate, 7000); return !!timer }
  };
  return X;
})();
