/**
 * Sansai Maintenance System · ตัวรับรูปใบแจ้งซ่อม/ก่อนซ่อม/หลังซ่อม ลง Google Drive
 *
 * วิธีติดตั้ง (ทำครั้งเดียว ด้วยบัญชี Google ที่เป็นเจ้าของ/แก้ไขโฟลเดอร์ Drive ได้)
 *  1) script.google.com > New project > ลบโค้ดเดิม แล้ววางไฟล์นี้ทั้งหมด > Save
 *  2) ค่า 3 ตัวด้านล่างตั้งไว้ให้แล้ว (Supabase URL, publishable key, โฟลเดอร์ Drive)
 *  3) เลือกฟังก์ชัน testSetup แล้วกด Run 1 ครั้ง > อนุญาตสิทธิ์ (Drive + เชื่อมต่อภายนอก)
 *     ดู Execution log ต้องขึ้น "พร้อมใช้งาน" และชื่อโฟลเดอร์
 *  4) Deploy > New deployment > ประเภท Web app
 *       Execute as: Me   ·   Who has access: Anyone
 *  5) คัดลอก Web app URL (ลงท้าย /exec) ไปใส่ CFG.gas ใน index.html แล้วนำเว็บขึ้นใหม่
 *  6) ถ้าแก้โค้ดภายหลัง: Deploy > Manage deployments > ✏️ > Version: New version > Deploy (URL เดิม)
 *     (การเพิ่ม kind=form และ kind=procure (รูป/PDF ของพัสดุ) ต้องทำขั้นตอนนี้ 1 ครั้งจึงจะอัปโหลดได้)
 *
 * ความปลอดภัย
 *  - ทุกคำขอต้องแนบ token ของผู้ใช้ที่ล็อกอินในระบบงานซ่อม สคริปต์เรียก sm_api_check_upload ของฐานข้อมูล
 *    เพื่อตรวจว่าผู้ใช้เห็นใบงานนั้น มีสิทธิ์แนบรูปตามประเภท และยังไม่เกิน 12 รูปต่อประเภท
 *  - เลขที่ใบงาน (ชื่อโฟลเดอร์) มาจากฐานข้อมูล ไม่เชื่อค่าที่หน้าเว็บส่งมา
 *  - ไฟล์ถูกตั้งเป็น "ทุกคนที่มีลิงก์ดูได้" เพื่อให้หน้าเว็บแสดงรูปย่อได้ (ถ้าองค์กรปิดการแชร์ภายนอก รูปจะไม่แสดง)
 */
var SUPABASE_URL = 'https://xfqhyuxljqvgemrjpain.supabase.co';
var SUPABASE_KEY = 'sb_publishable_ZGfRgY1CDgPzB0gysbj8Zg_Dt2WclES';
var ROOT_FOLDER_ID = '1xviW-EYijkZTemLTnl1MgPNWiNumuZ8o';
var MAX_BYTES = 8 * 1024 * 1024;
var KIND_FOLDER = { before: 'ก่อนซ่อม', after: 'หลังซ่อม', form: 'ใบแจ้งซ่อม', procure: 'พัสดุ' };

function doPost(e) {
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (req.action === 'photo') return out_(photo_(req));   // อ่านรูปจาก Drive ให้หน้าเว็บ (ใช้เมื่อรูปย่อจาก Drive แสดงตรงๆ ไม่ได้)
    if (req.action !== 'upload') return out_({ ok: false, error: 'bad action' });
    if (!KIND_FOLDER.hasOwnProperty(req.kind)) return out_({ ok: false, error: 'ประเภทรูปไม่ถูกต้อง' });
    if (!/^[0-9a-f-]{36}$/i.test(String(req.ticket || ''))) return out_({ ok: false, error: 'เลขใบงานไม่ถูกต้อง' });
    // รูป (jpeg/png/webp) ใช้ได้ทุกประเภท · PDF ใช้ได้เฉพาะไฟล์พัสดุ (kind=procure)
    var okMime = /^image\/(jpeg|png|webp)$/.test(String(req.mime || '')) || (req.kind === 'procure' && req.mime === 'application/pdf');
    if (!okMime) return out_({ ok: false, error: req.kind === 'procure' ? 'รับเฉพาะรูปหรือไฟล์ PDF' : 'รับเฉพาะไฟล์รูป' });
    if (!req.data) return out_({ ok: false, error: 'ไม่มีข้อมูลรูป' });

    var ticketNo = checkUpload_(req.token, req.ticket, req.kind);   // โยน error ถ้าไม่มีสิทธิ์

    var bytes = Utilities.base64Decode(req.data);
    if (bytes.length > MAX_BYTES) return out_({ ok: false, error: 'ไฟล์ใหญ่เกิน 8 MB' });

    var lock = LockService.getScriptLock(); lock.waitLock(20000);   // กันสร้างโฟลเดอร์ซ้ำเมื่ออัปโหลดพร้อมกัน
    var folder;
    try { folder = sub_(sub_(DriveApp.getFolderById(ROOT_FOLDER_ID), ticketNo), KIND_FOLDER[req.kind]); }
    finally { lock.releaseLock(); }

    var ext = req.mime === 'application/pdf' ? '.pdf' : req.mime === 'image/png' ? '.png' : req.mime === 'image/webp' ? '.webp' : '.jpg';
    var base = String(req.name || 'photo').replace(/\.\w+$/, '').replace(/[^\w.\-ก-๙]/g, '_').slice(0, 60) || 'photo';
    var name = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyyMMdd_HHmmss') + '_' + base + ext;
    var file = folder.createFile(Utilities.newBlob(bytes, req.mime, name));
    try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (x) { /* องค์กรอาจปิดการแชร์ภายนอก */ }
    return out_({ ok: true, id: file.getId(), ticketNo: ticketNo });
  } catch (err) {
    return out_({ ok: false, error: String(err && err.message || err) });
  }
}

/** ส่งไฟล์รูปกลับเป็น base64 หลังตรวจว่าผู้ใช้เห็นใบงานนั้น และไฟล์นี้เป็นรูปของใบงานนั้นจริง
 *  ทำงานในนามเจ้าของโฟลเดอร์ จึงแสดงรูปได้แม้องค์กรปิดการแชร์ไฟล์ภายนอก */
function photo_(req) {
  if (!req.token) throw new Error('กรุณาเข้าสู่ระบบใหม่');
  if (!/^[0-9a-f-]{36}$/i.test(String(req.ticket || ''))) throw new Error('เลขใบงานไม่ถูกต้อง');
  if (!/^[\w-]{10,80}$/.test(String(req.id || ''))) throw new Error('รหัสไฟล์ไม่ถูกต้อง');
  var r = UrlFetchApp.fetch(SUPABASE_URL + '/rest/v1/rpc/sm_api_ticket_detail', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { apikey: SUPABASE_KEY },
    payload: JSON.stringify({ p_token: req.token, p_id: req.ticket })
  });
  var j = null; try { j = JSON.parse(r.getContentText()); } catch (x) {}
  if (r.getResponseCode() !== 200 || !j) throw new Error((j && j.message) || 'ตรวจสิทธิ์ไม่สำเร็จ');
  var found = (j.photos || []).some(function (p) { return p.drive_id === req.id; });
  if (!found) throw new Error('ไม่พบรูปนี้ในใบงาน');
  var f = DriveApp.getFileById(req.id), b = f.getBlob();
  if (b.getBytes().length > 6 * 1024 * 1024) { try { b = f.getThumbnail(); } catch (x) {} }
  return { ok: true, mime: b.getContentType(), data: Utilities.base64Encode(b.getBytes()) };
}

/** กด Run 1 ครั้ง: ตั้งค่าไฟล์เก่าในโฟลเดอร์ทั้งหมดเป็น "ทุกคนที่มีลิงก์ดูได้" (ถ้าองค์กรอนุญาต) */
function fixSharing() {
  var n = 0, bad = 0;
  (function walk(folder) {
    var fs = folder.getFiles();
    while (fs.hasNext()) { var f = fs.next(); try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); n++; } catch (x) { bad++; } }
    var ds = folder.getFolders(); while (ds.hasNext()) walk(ds.next());
  })(DriveApp.getFolderById(ROOT_FOLDER_ID));
  Logger.log('ตั้งค่าแชร์สำเร็จ ' + n + ' ไฟล์ · ไม่สำเร็จ ' + bad + ' ไฟล์ (ถ้าไม่สำเร็จ แปลว่าองค์กรปิดการแชร์ภายนอก ระบบจะใช้ photo_ แสดงรูปแทน)');
}

function doGet() { return out_({ ok: true, service: 'sansai-maintenance-upload' }); }

/** ตรวจสิทธิ์กับฐานข้อมูล คืนเลขที่ใบงาน */
function checkUpload_(token, ticket, kind) {
  if (!token) throw new Error('กรุณาเข้าสู่ระบบใหม่');
  var r = UrlFetchApp.fetch(SUPABASE_URL + '/rest/v1/rpc/sm_api_check_upload', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { apikey: SUPABASE_KEY },
    payload: JSON.stringify({ p_token: token, p_ticket: ticket, p_kind: kind })
  });
  var body = r.getContentText(), j = null;
  try { j = JSON.parse(body); } catch (x) {}
  if (r.getResponseCode() !== 200) throw new Error((j && j.message) || ('ตรวจสิทธิ์ไม่สำเร็จ ' + r.getResponseCode()));
  if (typeof j !== 'string' || !j) throw new Error('ไม่พบเลขที่ใบงาน');
  return j.replace(/[^\w\-]/g, '_');
}

function sub_(parent, name) {
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/** กด Run ใน Apps Script เพื่ออนุญาตสิทธิ์และตรวจการตั้งค่า */
function testSetup() {
  var f = DriveApp.getFolderById(ROOT_FOLDER_ID);
  var r = UrlFetchApp.fetch(SUPABASE_URL + '/rest/v1/rpc/sm_api_public_repairs', { method: 'post', contentType: 'application/json', headers: { apikey: SUPABASE_KEY }, payload: '{}', muteHttpExceptions: true });
  Logger.log('โฟลเดอร์ Drive: ' + f.getName() + ' · Supabase: HTTP ' + r.getResponseCode());
  Logger.log(r.getResponseCode() === 200 ? 'พร้อมใช้งาน — Deploy เป็น Web app ได้เลย' : 'เชื่อมต่อ Supabase ไม่สำเร็จ ตรวจ SUPABASE_URL / SUPABASE_KEY');
}
