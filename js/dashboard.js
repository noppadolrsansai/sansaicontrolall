/* แดชบอร์ดเสริม: อุปกรณ์เสียบ่อย, รอตรวจปิดงาน, ค้างนาน Top 10 + แยกช่วง 7/14/21/30 วัน */
const AGE_BK=[['b7','7–13 วัน',7,14,'#b7791f'],['b14','14–20 วัน',14,21,'#d9730d'],['b21','21–29 วัน',21,30,'#c8372d'],['b30','1 เดือนขึ้นไป',30,1e9,'#8a2b3a']];
async function dashX(){try{const b=await A('sm_api_bootstrap');S.tk=b.tickets}catch(e){}
 $('#main').insertAdjacentHTML('beforeend','<div id="dx"></div>');S.ag=S.ag||'';drawX()}
function drawX(){const D=864e5,now=Date.now(),cn=k=>S.cats.find(c=>c.key===k)?.name||k||'ไม่ระบุ';
 const rank=f=>{const m={};S.tk.forEach(t=>{const k=f(t);if(k)m[k]=(m[k]||0)+1});return Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,8)};
 const byAsset=rank(t=>(t.asset||'').trim()),byCat=rank(t=>cn(t.category));
 const bars=(l,c)=>{const mx=Math.max(1,...l.map(x=>x[1]));return l.map(([n,v])=>`<div style="margin-top:10px"><div class="row bt sm"><span>${E(n)}</span><b>${v} ครั้ง</b></div><div style="height:8px;border-radius:9px;background:var(--sf2)"><div style="height:100%;width:${v/mx*100}%;background:${c};border-radius:9px"></div></div></div>`).join('')||'<p class="mu sm">ยังไม่มีข้อมูล (ระบุ "อุปกรณ์/ทรัพย์สิน" ในใบแจ้งซ่อมเพื่อให้สถิติแม่นขึ้น)</p>'};
 const open=S.tk.filter(t=>t.status!=='closed').map(t=>({t,age:now-new Date(t.created_at)})).sort((a,b)=>b.age-a.age);
 const row=({t,age})=>`<tr data-id="${t.id}"><td class="tn">${E(t.no)}</td><td><b>${E(t.title)}</b></td><td>${bd(t.status)}</td><td class="hide-m">${E(t.assignee_name||'ยังไม่มอบหมาย')}</td><td class="tn"><b>${dur(age)}</b></td></tr>`;
 const tbl=l=>l.length?`<div class="card tw"><table class="tbl"><thead><tr><th>เลขที่</th><th>อาการ</th><th>สถานะ</th><th class="hide-m">ช่าง</th><th>ค้างมาแล้ว</th></tr></thead><tbody>${l.map(row).join('')}</tbody></table></div>`:'<div class="card emp">ไม่มีรายการ</div>';
 const bk=AGE_BK.map(([k,n,a,b,c])=>[k,n,c,open.filter(o=>o.age>=a*D&&o.age<b*D)]),sel=bk.find(x=>x[0]===S.ag);
 const pend=S.tk.filter(t=>t.status==='ready_return').map(t=>({t,age:now-new Date(t.updated_at||t.created_at)}));
 $('#dx').innerHTML=`${S.me.role==='admin'&&pend.length?`<div class="card" style="margin-top:16px;border-color:var(--ac)"><h3>รอเจ้าหน้าที่ตรวจและยอมรับปิดงาน (${pend.length})</h3><p class="sm mu">เปิดอ่านวินิจฉัยและการแก้ไขให้สอดคล้องกันก่อนกดปิดงาน</p></div>${tbl(pend)}`:''}
 <div class="row" style="align-items:flex-start;margin-top:16px"><div class="card g" style="min-width:280px"><h3>อุปกรณ์ที่เสียบ่อยสุด</h3>${bars(byAsset,'#c8372d')}</div><div class="card g" style="min-width:280px"><h3>ประเภทงานที่แจ้งบ่อยสุด</h3>${bars(byCat,'#2f6fb0')}</div></div>
 <h3 style="margin:20px 0 8px">งานค้างตามระยะเวลา <span class="mu sm">(นับจากวันแจ้ง · กดเพื่อดูรายการ)</span></h3>
 <div class="kp card">${bk.map(([k,n,c,l])=>`<div data-ag="${k}" style="cursor:pointer;${S.ag===k?'background:var(--sf2)':''}"><span style="color:${c}">● ${n}</span><b>${l.length}</b></div>`).join('')}</div>
 <h3 style="margin:16px 0 8px">${sel?'รายการที่ค้าง '+sel[1]+' ('+sel[3].length+')':'ค้างนานที่สุด 10 อันดับ'}</h3>${tbl(sel?sel[3]:open.slice(0,10))}`;
 $$('[data-ag]').forEach(e=>e.onclick=()=>{S.ag=S.ag===e.dataset.ag?'':e.dataset.ag;drawX()});bindT()}
/* การ์ดตรวจสอบก่อนปิดงาน (เฉพาะเจ้าหน้าที่/แอดมิน เมื่อสถานะ "ซ่อมเสร็จ รอส่งคืน") */
function REV(t,x){if(S.me.role!=='admin'||t.status!=='ready_return')return'';
 const cl=(x.checklist||[]).map(c=>`<div class="sm">${c.d?'✅':'⬜'} ${E(c.t)}</div>`).join('')||'<span class="mu sm">ไม่มีเช็กลิสต์</span>',hrs=(x.worklog||[]).reduce((a,b)=>a+ +b.hours,0);
 return`<div class="card" style="margin-top:12px;border-color:var(--ac)"><h4>ตรวจสอบก่อนปิดงาน</h4><p class="sm mu">ช่างแจ้งซ่อมเสร็จแล้ว ตรวจว่าการวินิจฉัยสอดคล้องกับการแก้ไข</p>
 <label>ผลวินิจฉัย</label><div style="white-space:pre-wrap">${E(x.diagnosis)||'<span style="color:var(--bad)">ช่างยังไม่กรอกผลวินิจฉัย</span>'}</div>
 <label>สรุปการแก้ไข</label><div style="white-space:pre-wrap">${E(t.resolution)||'<span style="color:var(--bad)">ช่างยังไม่กรอกสรุปการแก้ไข</span>'}</div>
 <label>เช็กลิสต์ · ชั่วโมงงานรวม ${hrs} ชม.</label>${cl}
 <label class="ck" style="margin-top:12px"><input type="checkbox" id="rv-c">ฉันอ่านแล้ว วินิจฉัยและการแก้ไขสอดคล้องกัน</label>
 <label>เหตุผลที่ส่งกลับ (กรอกเมื่อไม่ยอมรับ)</label><input id="rv-n">
 <div class="row" style="margin-top:12px"><button class="btn pri g" id="rv-ok">ยอมรับปิดงาน</button><button class="btn g" id="rv-no">ส่งกลับให้ช่างแก้ไข</button></div></div>`}
function bindREV(t,on,rl){const p=()=>({vendor:t.vendor||'',cost:t.cost??'',resolution:t.resolution||''});
 on('#rv-ok',async()=>{if(!$('#rv-c').checked)throw new Error('กรุณาติ๊กยืนยันว่าตรวจสอบแล้ว');await A('sm_api_move_ticket',{p_id:t.id,p_status:'closed',p_note:'เจ้าหน้าที่ยอมรับปิดงาน',p:p()});toast('ปิดงานแล้ว');await refresh2();rl()});
 on('#rv-no',async()=>{const n=$('#rv-n').value.trim();if(!n)throw new Error('กรุณาระบุเหตุผลที่ส่งกลับ');await A('sm_api_move_ticket',{p_id:t.id,p_status:'in_progress',p_note:'ส่งกลับแก้ไข: '+n,p:p()});toast('ส่งกลับให้ช่างแล้ว');await refresh2();rl()})}
