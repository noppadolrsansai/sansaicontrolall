const U='https://zkvjkbwveynakoylkbxp.supabase.co',K='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InprdmprYnd2ZXluYWtveWxrYnhwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMTg5MTUsImV4cCI6MjExMTY5NDkxNX0.9Oiww0uwmvXDkpSvHGNOSXv3ghOCwHVni8SjiDKRX4k';
const GAS=''; /* ใส่ URL Google Apps Script (.../exec) เพื่อเปิดอัปโหลดรูป */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ST={new:['รอรับเรื่อง','#c8372d'],accepted:['รับเรื่องแล้ว','#2f6fb0'],in_progress:['กำลังซ่อม','#0a8f8f'],waiting_parts:['รออะไหล่/จัดซื้อ','#b7791f'],outsourced:['ส่งซ่อมภายนอก','#667085'],ready_return:['ซ่อมเสร็จ รอส่งคืน','#3a8a4f'],closed:['ปิดงาน','#475467'],unrepairable:['ซ่อมไม่ได้/เสนอจำหน่าย','#8a2b3a']};
const FLOW=['new','accepted','in_progress','ready_return','closed'];
const PR={low:'ต่ำ',normal:'ปกติ',high:'สูง',urgent:'ด่วน'},ROLE={admin:'ผู้ดูแลระบบ',technician:'ช่าง',reporter:'ผู้แจ้ง'};
const EV={created:'แจ้งซ่อม',assign:'มอบหมาย',status:'เปลี่ยนสถานะ',comment:'ความคิดเห็น',photo:'รูปภาพ',edit:'แก้ไข'};
const S={t:localStorage.t||'',me:null,tk:[],cats:[],users:[],v:'board',un:0,q:'',fs:'',tab:'tl',open:null,lm:'board'};
const dt=d=>d?new Date(d).toLocaleString('th-TH',{dateStyle:'medium',timeStyle:'short'}):'—';
const bd=k=>`<span class="bd" style="--c:${ST[k]?.[1]||'#888'}">${E(ST[k]?.[0]||k)}</span>`;
const root=$('#root');
const IC=n=>`<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`,ini=n=>String(n||'?').replace(/^(นางสาว|นาย|นาง|ช่าง|พยาบาล|คุณ|[เแโใไ])+/,'').slice(0,1)||'?';
function toast(m,e){const d=document.createElement('div');d.className='ts'+(e?' e':'');d.textContent=m;$('#toasts').append(d);setTimeout(()=>d.remove(),3800)}
let _b=0;const bar=n=>{_b+=n;const e=$('#bar');if(e)e.classList.toggle('on',_b>0)};
async function api(fn,a={}){bar(1);try{return await api0(fn,a)}finally{bar(-1)}}
async function api0(fn,a={}){const r=await fetch(U+'/rest/v1/rpc/'+fn,{method:'POST',headers:{apikey:K,Authorization:'Bearer '+K,'Content-Type':'application/json'},body:JSON.stringify(a)});const j=await r.json().catch(()=>null);
 if(!r.ok){const m=j?.message||'เกิดข้อผิดพลาด';if(m.includes('AUTH_EXPIRED')){out(1);throw new Error('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่')}throw new Error(m)}return j}
const A=(fn,a={})=>api(fn,{p_token:S.t,...a});
async function go(b,f){if(b.disabled)return;b.disabled=true;b.classList.add('ld');try{return await f()}catch(e){toast(e.message,1)}finally{b.disabled=false;b.classList.remove('ld')}}
const can=t=>S.me&&(S.me.role==='admin'||(S.me.role==='technician'&&t.assigned_to===S.me.id));
const dur=ms=>{const m=Math.max(0,Math.floor(ms/6e4));if(m<1)return'ไม่ถึง 1 นาที';const d=Math.floor(m/1440),h=Math.floor(m%1440/60),n=m%60;return[d&&d+' วัน',h&&h+' ชม.',!d&&n&&n+' นาที'].filter(Boolean).join(' ')};
const LINE={on:false,map:{}};
