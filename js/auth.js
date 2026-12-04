/* ===== Auth ===== */
function authDlg(){let reg=0;const m=document.createElement('div');m.className='lgf';document.body.append(m);
 const draw=()=>{m.innerHTML=`<div class="ph"><h2>ศูนย์ควบคุมงานซ่อมบำรุง</h2><p>รับแจ้งซ่อม มอบหมายช่าง และติดตามสถานะงาน ของโรงพยาบาลสันทราย แบบเรียลไทม์</p></div><div class="fm"><form id="fm"><img class="logo" src="logo.png" alt="โรงพยาบาลสันทราย"><h3>${reg?'สมัครใช้งานเจ้าหน้าที่':'เข้าสู่ระบบเจ้าหน้าที่'}</h3>
 ${reg?'<label>ชื่อ-นามสกุล</label><input id="rn" required><label>หน่วยงาน</label><input id="rd"><label>เบอร์โทร</label><input id="rp" inputmode="tel">':''}
 <label>ชื่อผู้ใช้</label><input id="lu" required autocomplete="username" autocapitalize="off"><label>รหัสผ่าน${reg?' (อย่างน้อย 8 ตัว)':''}</label><input id="lp" type="password" required autocomplete="${reg?'new-password':'current-password'}">
 <button class="btn pri" id="ok" style="width:100%;margin-top:20px;min-height:44px">${reg?'ส่งคำขอสมัคร':'เข้าสู่ระบบ'}</button>
 <p class="nt2">${reg?'ผู้ดูแลระบบต้องตรวจสอบและอนุมัติก่อนจึงเข้าใช้งานได้':'บุคลากรสมัครใช้งานได้ โดยผู้ดูแลระบบต้องอนุมัติก่อนเข้าใช้งาน'}</p>
 ${!reg&&LINE_LOGIN_ID?'<button type="button" class="btn" id="ll" style="width:100%;margin-top:10px;min-height:44px;background:#06c755;color:#fff;border:0">เข้าสู่ระบบด้วย LINE (สำหรับช่าง)</button>':''}
 <div class="lk"><a href="#" id="x">← กลับหน้าติดตามงานซ่อม</a><a href="#" id="sw">${reg?'มีบัญชีแล้ว? เข้าสู่ระบบ':'สมัครเข้าใช้งาน'}</a></div></form></div>`;
  if($('#ll'))$('#ll').onclick=lineLoginStart;$('#x').onclick=e=>{e.preventDefault();m.remove()};$('#sw').onclick=e=>{e.preventDefault();reg=!reg;draw()};$('#lu').focus();
  $('#fm').onsubmit=e=>{e.preventDefault();go($('#ok'),async()=>{const u=$('#lu').value,p=$('#lp').value;
   if(reg){await api('sm_api_register',{p_username:u,p_password:p,p_name:$('#rn').value,p_dept:$('#rd').value,p_phone:$('#rp').value});toast('ส่งคำขอแล้ว รอผู้ดูแลระบบอนุมัติ');reg=0;draw();return}
   const r=await api('sm_api_login',{p_username:u,p_password:p});if(!r.ok)throw new Error(r.error);S.t=r.token;localStorage.t=r.token;m.remove();await boot();if(r.user.must_change)pwDlg(1)})}};draw()}
function out(q){if(S.t&&!q)api('sm_api_logout',{p_token:S.t}).catch(()=>{});S.t='';localStorage.removeItem('t');S.me=null;clearInterval(S.iv);landing()}
function pwDlg(force){const m=document.createElement('div');m.className='mo';m.innerHTML=`<div class="card"><h3>${force?'กรุณาเปลี่ยนรหัสผ่าน':'เปลี่ยนรหัสผ่าน'}</h3><label>รหัสผ่านเดิม</label><input id="po" type="password"><label>รหัสผ่านใหม่ (อย่างน้อย 8 ตัว)</label><input id="pn" type="password"><div class="row" style="margin-top:16px;justify-content:flex-end">${force?'':'<button class="btn" id="pc">ยกเลิก</button>'}<button class="btn pri" id="ps">บันทึก</button></div></div>`;document.body.append(m);
 if(!force)$('#pc').onclick=()=>m.remove();$('#ps').onclick=e=>go(e.currentTarget,async()=>{await A('sm_api_change_password',{p_old:$('#po').value,p_new:$('#pn').value});m.remove();toast('เปลี่ยนรหัสผ่านแล้ว')})}
