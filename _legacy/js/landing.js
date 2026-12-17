/* ===== Landing + public tracking ===== */
let tIv;
function landing(){clearInterval(tIv);root.innerHTML=`<div class="land"><div class="bgph"></div><header><b class="brand g"><img src="logo.png" alt="โรงพยาบาลสันทราย"><span class="hide-m">ระบบควบคุมงานซ่อมบำรุง<small>Sansai Maintenance System</small></span></b><button class="btn gl2" id="li">เข้าสู่ระบบเจ้าหน้าที่</button></header>
<section class="hero"><span class="eye">ติดตามสถานะ · ไม่ต้องเข้าสู่ระบบ</span><h1>ติดตามสถานะงานซ่อม<br>โรงพยาบาลสันทราย</h1><p>กรอกเลขที่ใบงานเพื่อตรวจสอบความคืบหน้า ระบบอัปเดตข้อมูลอัตโนมัติทุก 30 วินาที</p>
<form class="trk" id="tf"><input id="tn" placeholder="เลขที่ใบงาน เช่น SM6909-0001" autocomplete="off" aria-label="เลขที่ใบงาน"><button class="btn">ตรวจสอบ</button></form><div id="tr" aria-live="polite"></div></section>
<footer>งานซ่อมบำรุง โรงพยาบาลสันทราย จังหวัดเชียงใหม่</footer></div>`;
 $('#li').onclick=authDlg;$('#tf').onsubmit=e=>{e.preventDefault();track()};
 const q=new URLSearchParams(location.search).get('no');if(q){$('#tn').value=q;track()}}
async function track(){const no=$('#tn').value.trim();if(!no)return;clearInterval(tIv);let r;
 try{r=await api('sm_api_track',{p_no:no})}catch(e){return toast(e.message,1)}
 if(!r.found){$('#tr').innerHTML='<div class="card gl">ไม่พบใบงานนี้ ตรวจสอบเลขที่อีกครั้ง</div>';return}
 const cur=r.status==='unrepairable'?-1:FLOW.indexOf(r.status),wp=r.status==='waiting_parts'||r.status==='outsourced'?2:cur;
 $('#tr').innerHTML=`<div class="card gl" style="padding:22px"><div class="row bt"><div><b style="font-size:18px">${E(r.no)}</b> <span class="mu sm">· ${E(r.category||'')}</span></div>${bd(r.status)}</div>
 ${r.status==='unrepairable'?'':`<div class="pg">${FLOW.map((s,i)=>`<div class="${i<=wp?'d':''} ${i===wp?'c':''}"><i>${i<wp||r.status==='closed'?'✓':i+1}</i>${ST[s][0]}</div>`).join('')}</div>`}
 <div class="sm mu">แจ้งเมื่อ ${dt(r.created_at)} · อัปเดตล่าสุด ${dt(r.updated_at)}${r.due_date?' · กำหนดเสร็จ '+E(r.due_date):''}</div>
 <div class="tl" style="margin-top:14px">${(r.steps||[]).map(s=>`<div><b>${E(s.name)}</b><div class="sm mu">${dt(s.at)}</div></div>`).join('')||'<div class="mu sm">รอการดำเนินการ</div>'}</div></div>`;
 tIv=setInterval(()=>$('#tn')&&track(),30000)}
