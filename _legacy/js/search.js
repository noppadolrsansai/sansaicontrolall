/* หน้าค้นหา: แสดงงาน "กำลังซ่อม" เป็นค่าเริ่มต้น + ช่องค้นหา + แท็บสถานะ */
function vSearch(){S.sq=S.sq||'';S.sf=S.sf===undefined?'in_progress':S.sf;
 $('#main').innerHTML=`<div class="card"><div class="tools"><input id="sq" class="g" type="search" placeholder="ค้นหา เลขที่ / อาการ / สถานที่ / อุปกรณ์ / ชื่อช่าง" value="${E(S.sq)}"></div><div id="sc" class="row" style="flex-wrap:wrap;gap:6px;margin-top:10px"></div></div><div id="sr" style="margin-top:12px"></div>`;
 $('#sq').oninput=e=>{S.sq=e.target.value;drawS()};drawS();$('#sq').focus()}
function drawS(){const q=S.sq.trim().toLowerCase(),now=Date.now();
 const hit=t=>!q||[t.no,t.title,t.location,t.description,t.asset,t.assignee_name,t.reporter_name].join(' ').toLowerCase().includes(q);
 const base=S.tk.filter(hit),cnt=s=>base.filter(t=>t.status===s).length;
 $('#sc').innerHTML=[['in_progress'],...Object.keys(ST).filter(s=>s!=='in_progress').map(s=>[s]),['']].map(([s])=>`<button class="btn sm ${S.sf===s?'pri':''}" data-sf="${s}">${s?ST[s][0]:'ทั้งหมด'} (${s?cnt(s):base.length})</button>`).join('');
 $$('[data-sf]').forEach(b=>b.onclick=()=>{S.sf=b.dataset.sf;drawS()});
 const l=base.filter(t=>!S.sf||t.status===S.sf).sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
 $('#sr').innerHTML=l.length?`<div class="card tw"><table class="tbl"><thead><tr><th>เลขที่</th><th>อาการ</th><th class="hide-m">สถานที่</th><th>สถานะ</th><th class="hide-m">ช่าง</th><th>แจ้งมาแล้ว</th></tr></thead><tbody>${l.map(t=>`<tr data-id="${t.id}"><td class="tn">${E(t.no)}</td><td><b>${E(t.title)}</b></td><td class="hide-m">${E(t.location||'—')}</td><td>${bd(t.status)}</td><td class="hide-m">${E(t.assignee_name||'ยังไม่มอบหมาย')}</td><td class="tn">${dur(now-new Date(t.created_at))}</td></tr>`).join('')}</tbody></table></div>`:'<div class="card emp">ไม่พบรายการ</div>';
 bindT()}
