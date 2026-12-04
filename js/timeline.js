/* ไทม์ไลน์สถานะ: วันที่เข้าสถานะ + ระยะเวลาที่อยู่ในแต่ละสถานะ */
function TL(d,t){const ev=d.events.filter(e=>e.kind==='created'||(e.kind==='status'&&e.to_status)).map(e=>({s:e.to_status||'new',at:new Date(e.created_at),by:e.actor}));
 if(!ev.length)ev.push({s:t.status,at:new Date(t.created_at)});const now=new Date(),done=t.status==='closed',last=ev.length-1;
 const total=dur((done?ev[last].at:now)-ev[0].at);
 return`<div class="card"><div class="row bt"><h4>เส้นเวลาสถานะ</h4><span class="sm mu">ใช้เวลารวม <b class="tn">${total}</b></span></div><div class="tl2">${ev.map((e,i)=>{
  const cur=i===last&&!done,end=ev[i+1]?.at||(done?e.at:now);
  return`<div class="${cur?'cur':''}" style="--c:${ST[e.s]?.[1]||'#888'}"><div class="row bt">${bd(e.s)}<b class="tn">${i===last&&done?'—':dur(end-e.at)}</b></div><div class="sm mu">${dt(e.at)}${e.by?' · '+E(e.by):''}</div>${cur?`<div class="sm cu">● อยู่ในสถานะนี้มาแล้ว ${dur(end-e.at)}</div>`:''}</div>`}).join('')}</div></div>`}
