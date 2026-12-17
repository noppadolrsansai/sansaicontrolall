/* LINE: เรียก Edge Function "line" (supabase/functions/line) */
async function lineCall(action,p={}){const r=await fetch(U+'/functions/v1/line',{method:'POST',headers:{apikey:K,Authorization:'Bearer '+K,'Content-Type':'application/json'},body:JSON.stringify({token:S.t,action,...p})});
 const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'LINE error '+r.status);return j}
function askLine(name,t){return new Promise(ok=>{const m=document.createElement('div');m.className='mo';
 m.innerHTML=`<div class="card"><h3>ยืนยันการแจ้งเตือนทาง LINE</h3><p style="margin-top:8px">มอบหมาย <b>${E(t.no)}</b> ให้ <b>${E(name)}</b> และส่งข้อความแจ้งทาง LINE ใช่หรือไม่</p><div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn" data-q="x">ยกเลิก</button><button class="btn" data-q="n">มอบหมายโดยไม่ส่ง</button><button class="btn pri" data-q="y">ยืนยัน ส่ง LINE</button></div></div>`;
 document.body.append(m);m.onclick=e=>{const r=e.target.closest('[data-q]')?.dataset.q;if(!r)return;m.remove();ok(r==='y'?true:r==='n'?false:null)}})}
async function vLine(){const m=$('#main');m.innerHTML='<div class="sk"></div>';let st;
 try{st=await lineCall('status')}catch(e){return m.innerHTML='<div class="card">'+E(e.message)+'<p class="sm mu">ยังไม่ได้ deploy Edge Function "line" ดู README</p></div>'}
 LINE.on=st.configured;LINE.map=st.map||{};const tech=S.users.filter(u=>u.role==='technician'&&u.status==='active');let ib=[];try{ib=(await lineCall('inbox')).inbox}catch(e){}
 const bound=Object.fromEntries(Object.entries(LINE.map).map(([k,v])=>[v,k]));
 const IB=`<div class="card" style="margin-top:12px"><h4>LINE ที่เพิ่มเพื่อน / ทักมา</h4><p class="sm mu">ให้ช่างเพิ่ม OA เป็นเพื่อนหรือพิมพ์ทักมา แล้วเลือกผูกกับบัญชีช่างที่นี่</p>${ib.map(x=>`<div class="row" style="margin-top:8px"><b style="min-width:140px">${E(x.display_name||'(ไม่มีชื่อ)')}</b><span class="mu sm g">${E(x.last_text||'เพิ่มเพื่อน')}</span>${bound[x.line_user_id]?`<span class="bd" style="--c:#2f855a">ผูกแล้ว: ${E(tech.find(u=>u.id===bound[x.line_user_id])?.display_name||'')}</span>`:`<select data-is="${E(x.line_user_id)}"><option value="">เลือกช่าง</option>${tech.map(u=>`<option value="${u.id}">${E(u.display_name)}</option>`).join('')}</select><button class="btn sm" data-ib="${E(x.line_user_id)}">ผูก</button>`}</div>`).join('')||'<p class="mu sm" style="margin-top:8px">ยังไม่มีผู้ทักมา</p>'}</div>`;
 m.innerHTML=`<div class="card"><div class="row bt"><h3>LINE Messaging API</h3><span class="bd" style="--c:${st.configured?'#2f855a':'#c8372d'}">${st.configured?'พร้อมใช้งาน':'ยังไม่ตั้งค่า Token'}</span></div><p class="sm mu" style="margin-top:6px">${st.configured?'พบ Channel Access Token แล้ว':'ยังไม่มี Channel access token'}</p></div>
 <div class="card" style="margin-top:12px"><h4>ผูก LINE userId ของช่าง</h4>${tech.map(u=>`<div class="row" style="margin-top:8px"><b style="min-width:140px">${E(u.display_name)}</b><input class="g" data-lid="${u.id}" placeholder="Uxxxxxxxx..." value="${E(LINE.map[u.id]||'')}"><button class="btn sm" data-ls="${u.id}">บันทึก</button><button class="btn sm" data-lt="${u.id}">ส่งทดสอบ</button></div>`).join('')||'<p class="mu sm">ยังไม่มีช่างในระบบ</p>'}</div>
 ${IB}<div class="card" style="margin-top:12px"><h4>ทดสอบส่งไปยัง ID ใดก็ได้</h4><div class="row"><input id="tid" class="g" placeholder="LINE userId / groupId"><input id="tmg" class="g" value="ทดสอบระบบแจ้งซ่อม โรงพยาบาลสันทราย"><button class="btn pri" id="tgo" style="min-width:110px">ส่งทดสอบ</button></div></div>`;
 const res=r=>toast(r.sent?'ส่งสำเร็จ':'ส่งไม่สำเร็จ: '+(r.error||''),!r.sent);
 $$('[data-ls]').forEach(b=>b.onclick=()=>go(b,async()=>{const v=$(`[data-lid="${b.dataset.ls}"]`).value.trim();await lineCall('save_map',{user_id:b.dataset.ls,line_user_id:v});LINE.map[b.dataset.ls]=v;toast('บันทึกแล้ว')}));
 $$('[data-lt]').forEach(b=>b.onclick=()=>go(b,async()=>res(await lineCall('test',{to:$(`[data-lid="${b.dataset.lt}"]`).value.trim(),text:'ทดสอบแจ้งเตือนงานซ่อม'}))));
 $$('[data-ib]').forEach(b=>b.onclick=()=>go(b,async()=>{const u=$(`[data-is="${b.dataset.ib}"]`).value;if(!u)throw new Error('เลือกช่างก่อน');await lineCall('save_map',{user_id:u,line_user_id:b.dataset.ib});toast('ผูกแล้ว');await vLine()}));
 $('#tgo').onclick=e=>go(e.currentTarget,async()=>res(await lineCall('test',{to:$('#tid').value.trim(),text:$('#tmg').value})))}

/* ===== เข้าสู่ระบบด้วย LINE (ช่าง) ===== */
const LINE_LOGIN_ID='';   // <- ใส่ Channel ID ของ "LINE Login channel" (ว่าง = ซ่อนปุ่ม)
function lineLoginStart(){const st=crypto.randomUUID();sessionStorage.lst=st;
 location.href='https://access.line.me/oauth2/v2.1/authorize?'+new URLSearchParams({response_type:'code',client_id:LINE_LOGIN_ID,redirect_uri:location.origin+location.pathname,state:st,scope:'openid'})}
async function lineLoginCallback(){const p=new URLSearchParams(location.search),lt=p.get('lt');if(!lt&&!(p.get('code')&&p.get('state')))return;
 history.replaceState(null,'',location.pathname);
 try{if(!lt){if(p.get('state')!==sessionStorage.lst)throw new Error('state ไม่ตรง กรุณาลองใหม่');sessionStorage.removeItem('lst')}
  const r=await fetch(U+'/functions/v1/line-login',{method:'POST',headers:{apikey:K,Authorization:'Bearer '+K,'Content-Type':'application/json'},body:JSON.stringify(lt?{lt}:{code:p.get('code'),redirect_uri:location.origin+location.pathname})});
  const j=await r.json();if(!r.ok||!j.token)throw new Error(j.error||'เข้าสู่ระบบด้วย LINE ไม่สำเร็จ');S.t=j.token;localStorage.t=j.token}
 catch(e){setTimeout(()=>toast(e.message,1),300)}}
