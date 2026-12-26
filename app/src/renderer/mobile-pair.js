'use strict';
function displayPairing({submit,updateMemory}){
 const $=id=>document.getElementById(id),join=$('join'),input=$('manual'),slots=$('slots');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let zh=/^zh/i.test(navigator.language),consent=false,busy=false,issue='',exitTimer;
 try{const lang=localStorage.getItem('meridian.display.language');if(lang)zh=lang==='zh'}catch{}
 const t=(en,cn)=>zh?cn:en;
 const copy=()=>({
  wrong:t('Incorrect code. Check the six digits on your PC.','配对码不正确，请核对电脑上的六位数字。'),
  invalid:t('Use the current six-digit code from your PC.','请输入电脑上当前显示的六位配对码。'),
  locked:t('Too many tries. Refresh the code on your PC or scan the QR.','尝试次数过多，请在电脑上刷新配对码或扫码。'),
  expired:t('Code expired or used. Refresh it on your PC.','配对码已过期或已使用，请在电脑上刷新。'),
  other:t('Another tab took over. Close it before pairing again.','仪表已在其他页面打开，请先关闭该页面。'),
  ended:t('Session ended. Open the pairing window on your PC.','连接已结束，请在电脑上打开配对窗口。'),
  storage:t('Could not update the pairing. Check the PC profile.','无法更新配对，请检查电脑上的用户目录权限。'),
  network:t('Check the PC address and mobile output, then try again.','请核对电脑地址，确认移动输出已开启。'),
  left:t('Disconnected. Reopen pairing on the PC to connect again.','已断开。重新连接时请在电脑上打开配对窗口。')
 });
 function paint(){
  pairingFigures(slots,input.value,reduced);
  $('submit-code').disabled=busy||input.value.length!==6;
  $('submit-code').textContent=busy?t('Connecting…','正在连接…'):t('Connect','连接副屏');
  $('feedback').textContent=copy()[issue]||'';
  $('consent').setAttribute('aria-checked',String(consent));
  $('consent').disabled=$('language').disabled=input.disabled=busy;
  join.classList.toggle('busy',busy);select()
 }
 function select(){
  const j=input.selectionStart||0,end=input.selectionEnd||j;
  Array.from(slots.children).forEach((cell,k)=>cell.classList.toggle('selected',
    j===end?k===Math.min(5,j):k>=j&&k<end))
 }
 function localize(){
  document.documentElement.lang=zh?'zh-CN':'en';
  $('language').textContent=t('中文','EN');
  $('pair-title').textContent=t('Pair display','配对副屏');
  HorizonFace.decorate($('pair-title'));
  $('pair-help').textContent=t('Enter the six digits shown in the pairing window on your PC.','输入电脑配对窗口中显示的六位配对码。');
  input.setAttribute('aria-label',t('Six-digit pairing code','六位配对码'));
  for(const id of ['consent','remember'])$(id).firstChild.textContent=t('Remember this device','记住此设备');
  $('retry').textContent=t('Reconnect','重连');
  $('privacy').textContent=t('Reconnect for 30 days in this browser. Use only on a trusted network.','仅限可信局域网。此浏览器可自动重连 30 天。');
  $('local-label').textContent=t('LOCAL LINK','局域网');
  $('host-name').textContent=location.host;
  $('display-title').textContent=t('Display options','显示选项');HorizonFace.decorate($('display-title'));
  $('theme-label').textContent=t('Theme','主题');
  const buttons=$('theme-choice').querySelectorAll('button');
  buttons[0].textContent=t('Dark','深色');buttons[1].textContent=t('Horizon Light','浅色 · HORIZON');
  $('awake').firstElementChild.textContent=window.isSecureContext&&typeof navigator.wakeLock?.request==='function'?t('Keep screen awake','保持屏幕常亮'):t('Compatibility mode','兼容常亮');
  $('wake-retry').textContent=$('resume-awake').textContent=t('Tap to resume','轻触恢复');
  $('orientation').querySelector('span').textContent=t('Orientation','屏幕方向');
  const labels=zh?['自动','左转','右转']:['Auto','Left','Right'];
  $('turn').querySelectorAll('button').forEach((b,i)=>b.textContent=labels[i]);
  $('orientation').querySelector('p').textContent=t('Follows the system. In portrait lock, choose Left or Right. Landscape restores Auto.','竖屏锁定时可手动旋转，横屏后恢复自动。');
  $('back').textContent=t('Back','返回');
  $('tip').textContent=t('Tap for display options','轻触仪表，调整显示选项');
  paint()
 }
 // In some browsers the keyboard only resizes the visual viewport.
 // Keep the pairing controls reachable without modifying the canvas viewport.
 function fit(){
  if(join.hidden)return;
  const v=window.visualViewport;
  if(!v||v.scale!==1){join.style.height='';join.style.top='';return}
  join.style.height=Math.round(v.height)+'px';
  join.style.top=Math.round(v.offsetTop)+'px';
  join.classList.toggle('tight',v.height<425&&v.width<650)
 }
 window.visualViewport?.addEventListener('resize',fit);
 window.visualViewport?.addEventListener('scroll',fit);
 function show(reason){
  clearTimeout(exitTimer);busy=false;issue=reason;
  const initial=join.hidden;
  join.classList.remove('leaving');join.hidden=false;fit();
  if(reason==='wrong'||reason==='expired'||reason==='locked'||initial)input.value='';
  if(initial||reason==='left'){consent=false;input.value=''}
  paint();
  if(reason==='wrong')input.focus();
 }
 function leave(){
  if(join.hidden)return;
  issue='';busy=false;consent=false;input.value='';input.blur();join.classList.add('leaving');
  clearTimeout(exitTimer);
  exitTimer=setTimeout(()=>{join.hidden=true;join.classList.remove('leaving');paint()},reduced?0:425)
 }
 function connect(){
  if(busy||input.value.length!==6)return;
  issue='';busy=true;input.blur();paint();submit(input.value,consent)
 }
 input.oninput=()=>{
  const value=input.value.replace(/[０-９]/g,x=>String(x.charCodeAt(0)-65296)).replace(/\D/g,'').slice(0,6);
  if(input.value!==value)input.value=value;
  issue='';paint()
 };
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();connect()}};
 input.onselect=input.onfocus=input.onclick=input.onkeyup=select;
 document.addEventListener('selectionchange',()=>{if(document.activeElement===input)select()});
 $('language').onclick=()=>{zh=!zh;try{localStorage.setItem('meridian.display.language',zh?'zh':'en')}catch{}localize()};
 $('consent').onclick=()=>{consent=!consent;paint()};
 $('submit-code').onclick=connect;
 $('remember').onclick=()=>updateMemory();
 function memory(on,waiting=false,failed=false){
  $('remember').setAttribute('aria-checked',String(on));
  $('remember').disabled=waiting;$('leave').disabled=waiting;
  $('memory-note').dataset.warning=String(failed);
  $('memory-note').textContent=failed?t('Could not save this change. Allow cookies and try again.','未能保存更改，请允许 Cookie 后重试。'):waiting?t('Saving…','正在保存…'):
   on?t('Reopen this address in the same browser to reconnect.','用同一浏览器打开此地址，即可自动重连。'):
   t('Reconnect for 30 days on this private network.','开启后，30 天内可在此专用网络上自动重连。');
  $('leave').textContent=on?t('Forget & exit','忘记并退出'):t('Disconnect','断开连接')
 }
 localize();memory(false);
 return {show,leave,t,memory}
}
