document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.open)closeD()});
const Q=new URLSearchParams(location.search);
if(Q.get('track'))landing();
else if(Q.get('line')&&!Q.get('code')&&!localStorage.t&&LINE_LOGIN_ID)lineLoginStart(); // ลิงก์จาก Rich Menu: ?line=1 -> ล็อกอิน LINE อัตโนมัติ
else lineLoginCallback().finally(boot);
