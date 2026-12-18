/* Service worker: ทำให้เปิดแอปเร็วและติดตั้งลงหน้าจอหลักได้
   - ไม่แตะคำขอไปยัง Supabase / Google Apps Script / LINE / Drive (คนละโดเมน) ข้อมูลจริงมาจากเครือข่ายเสมอ
   - หน้าเว็บ: ลองโหลดจากเครือข่ายก่อน (ได้เวอร์ชันใหม่เสมอ) ถ้าออฟไลน์ใช้ฉบับที่แคชไว้
   - ไฟล์นิ่ง (ไอคอน โลโก้ รูป): ใช้แคชก่อน แล้วอัปเดตเบื้องหลัง
   เปลี่ยนเลข VERSION เมื่อต้องการให้เครื่องผู้ใช้ล้างแคชเก่า */
const VERSION = 'sm-v10';
const SHELL = ['./', 'index.html', 'demo.js', 'logo.png', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(r => { if (r.ok) { const cp = r.clone(); caches.open(VERSION).then(c => c.put('index.html', cp)); } return r; })
      .catch(() => caches.match('index.html').then(r => r || caches.match('./'))));
    return;
  }
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(r => { if (r.ok) { const cp = r.clone(); caches.open(VERSION).then(c => c.put(req, cp)); } return r; }).catch(() => hit);
    return hit || net;
  }));
});
