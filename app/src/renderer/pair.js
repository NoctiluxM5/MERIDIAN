'use strict';
(()=>{
 const $=id=>document.getElementById(id),a=$('dial'),g=a.getContext('2d'),brand=$('brand').getContext('2d');
 const api=window.pairing,reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,orange='#FF612D',pi=Math.PI;
 let state={},phase='',stamp=performance.now(),born=stamp,interval,raf,light=false,zh=false,confirmation;
 const text=(en,cn)=>zh?cn:en;
 const ease=(x,b,c)=>{const q=Math.max(0,Math.min(1,(x-b)/(c-b)));return q*q*q*(10+q*(6*q-15))};
 function resize(){
  const scale=Math.min(innerWidth/856,innerHeight/526);
  $('panel').style.transform='translate('+((innerWidth-856*scale)/2)+'px,'+((innerHeight-526*scale)/2)+'px) scale('+scale+')';
  const px=Math.max(200,Math.round(358*devicePixelRatio*scale));
  a.width=a.height=px;paint()
 }
 function paint(){
  cancelAnimationFrame(raf);
  const t=reduce?3:(performance.now()-stamp)/1000,life=reduce?3:(performance.now()-born)/1000;
  const s=a.width/368,ink=light?'#161C23':'#F5F4EF';
  const remaining=Math.max(0,(state.expires||0)-Date.now());
  const active=!!(remaining&&state.modules),ok=!!state.active&&!active&&!state.error;
  const amount=ok?1:active?Math.min(1,remaining/120000):0;
  brand.clearRect(0,0,470,70);
  Meridian.emblem(brand,38,35,34,orange,ease(life,0,.44),0,8);
  Meridian.word(brand,284,35,37,ink,ease(life,.05,.62),4);
  g.resetTransform();g.clearRect(0,0,a.width,a.height);g.translate(a.width*.5,a.height*.5);g.scale(s,s);
  const open=ease(t,0,.58),p=ease(t,.05,.72);
  for(let j=0;j<120;j++){
   const u=j/120,v=Math.min(u,1-u)*2,k=ease(life,.24*v,.46+.24*v);
   const major=j%10===0,lit=active&&j<Math.ceil(120*amount);
   const theta=2*pi*u,h=(major?12:j%5?5:8)*(ok?1.12:1);
   const r=164+9*(1-k)-35*p*ok,px=Math.sin(theta),py=-Math.cos(theta);
   g.globalAlpha=k;g.beginPath();g.moveTo(px*r,py*r);g.lineTo(px*(r+h),py*(r+h));
   g.lineWidth=major?2.05:1.4;g.strokeStyle=ok&&u<p?(major?orange:light?'#9F5C44':'#FFAC86'):lit?(major?orange:light?'#627281':'#CDD2D2'):light?'#BAC4CD':'#373D41';g.stroke()
  }
  g.globalAlpha=1;
  if(active){
   const ang=2*pi*amount-pi*.5;
   g.beginPath();g.arc(0,0,157,ang-.17*open,ang);g.lineWidth=2;g.strokeStyle=orange;g.stroke();
   g.beginPath();g.arc(157*Math.cos(ang),157*Math.sin(ang),3.6,0,2*pi);g.fillStyle=orange;g.fill();
   // Always stationary at integer module sizes, including during refresh.
   const n=state.modules.length,cell=Math.max(1,Math.floor(222*s/(n+8)));
   const len=(n+8)*cell,off=Math.round((a.width-len)*.5);
   g.resetTransform();g.fillStyle='#fff';g.fillRect(off,off,len,len);
   g.fillStyle='#090B0D';
   state.modules.forEach((row,i)=>row.forEach((on,j)=>{if(on)g.fillRect(off+(4+j)*cell,off+(4+i)*cell,cell,cell)}));
   const edge=len/2/s+4;
   g.translate(a.width*.5,a.height*.5);g.scale(s,s);
   for(let i=0;i<4;i++){
    g.rotate(pi*.5);g.beginPath();g.moveTo(-edge,-edge+24*open);g.lineTo(-edge,-edge);g.lineTo(-edge+24*open,-edge);
    g.lineWidth=2;g.strokeStyle=orange;g.stroke()
   }
   const left=Math.ceil(remaining/1000),clock=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
   if($('seconds'))$('seconds').textContent=clock
  }else if(ok){
   g.beginPath();g.arc(0,0,111,-pi*.5,-pi*.5+2*pi*ease(t,.015,.88));g.strokeStyle=orange;g.lineWidth=2.85;g.stroke();
   const u=ease(t,.16,.39),v=ease(t,.32,.65);
   g.beginPath();g.moveTo(-39,1);g.lineTo(-39+26*u,1+26*u);g.lineTo(-39+26*u+56*v,1+26*u-58*v);g.strokeStyle=ink;g.lineWidth=6.2;g.stroke()
  }else{
   Meridian.emblem(g,0,-10,58,orange,open);
   Meridian.word(g,0,61,16,ink,open)
  }
  if(Math.min(t,life)<1&&!document.hidden)raf=requestAnimationFrame(paint)
 }
 function disarm(){
  clearTimeout(confirmation);confirmation=null;
  $('forget').classList.remove('confirm');$('forget').textContent=text('Forget device','忘记设备')
 }
 function render(v){
  state=v;clearInterval(interval);
  light=v.theme==='light';zh=v.lang==='zh-CN';
  const root=document.documentElement;
  root.dataset.theme=light?'light':'dark';root.lang=zh?'zh-CN':'en';
  const ready=!!(v.modules&&v.expires>Date.now()),ok=v.active&&!ready&&!v.error;
  const known=v.remembered||v.known,manage=ready&&(known||v.active);
  const k=v.error?'error':ready?'ready':ok?'connected':v.expired||v.expires?'expired':known?'idle':'wait';
  const h={
   ready:[manage?text('REPLACE DEVICE','更换设备'):text('PAIR DISPLAY','配对副屏'),
    manage?text('Scan or open this address on the new device.','在新设备上扫码，或在浏览器中打开下方地址。'):text('On the same network, scan the QR code or\nopen this address and enter the six digits.','在同一局域网内扫码，或在浏览器中\n打开下方地址并输入六位码。')],
   connected:[text('CONNECTED','已连接'),v.remembered?text('Use this address in the same browser to reconnect for 30 days.','已记住此设备。30 天内可在同一浏览器打开下方地址自动重连。'):text('Tap the dashboard and turn on “Remember this device” for automatic reconnection.','轻触仪表，在菜单中开启“记住此设备”，下次即可自动重连。')],
   idle:[text('STANDBY','等待重连'),v.remembered?text('Open this address in your saved browser.','在已记住的浏览器中打开下方地址。'):text('Return to the paired tab or start a new pairing.','返回已配对的标签页，或重新配对。')],
   expired:[text('CODE EXPIRED','配对码已过期'),text('Refresh to get a new QR code and six digits.','点击刷新，获取新的二维码和六位配对码。')],
   error:[text('CHECK LINK','检查连接'),v.error==='storage'?text('Could not remove this device. Check Windows profile permissions.','无法移除设备，请检查用户目录的写入权限。'):v.error==='network'?text('Connect your PC to Wi-Fi or Ethernet.','请将电脑连接至无线网络或以太网。'):text('Check the selected adapter and private network permissions.','请检查所选网卡与专用网络权限。')],
   wait:[text('LOCAL LINK','局域网连接'),text('Refresh to start pairing.','刷新以开始配对。')]
  };
  const title=h[k][0];
  $('headline').textContent=title;HorizonFace.decorate($('headline'));$('sub').textContent=h[k][1];
  $('mode').textContent=v.demo?'MOBILE  /  DEMO':'MOBILE  /  LIVE';
  $('signal').textContent=ok?text('CONNECTED','已连接'):text('LOCAL LINK','局域网');
  $('address').hidden=!v.address;
  if(v.address){const url=new URL(v.address);$('ip').textContent=url.hostname;$('port').textContent=':'+url.port}
  const code=ready&&!v.locked?v.digits||'':'';
  $('readout').hidden=!code;$('caption').textContent=text('PAIRING CODE','六位配对码');
  pairingFigures($('figures'),code,reduce);
  $('figures').setAttribute('aria-label',code.split('').join(' '));
  const notice=v.locked&&ready?text('Too many attempts. Refresh for new digits or scan the QR code.','尝试次数过多。请刷新配对码，或直接扫码。'):
   ok?text('You can close this window.','现在可以关闭此窗口。'):
   k==='idle'&&v.remembered?text('To use a different browser, choose Replace device.','换用其他浏览器时，请选择“更换设备”。'):'';
  $('notice').textContent=notice;$('notice').hidden=!notice;
  const list=v.choices||[];
  $('network').replaceChildren(...(list.length?list:[{name:text('No network','未连接网络'),address:''}]).map(z=>new Option(z.name+(list.length>1?'   '+z.address:''),z.address)));
  $('network').value=v.current||'';$('network').disabled=list.length<2;
  $('network').setAttribute('aria-label',text('Network adapter','网络适配器'));
  $('done').hidden=!ok;$('done').textContent=text('Done','完成');
  $('refresh').textContent=v.error?text('Check again','重新检查'):ok||k==='idle'?text('Replace device','更换设备'):text('Refresh code','刷新配对码');
  $('stop').textContent=text('Stop mobile output','关闭移动输出');
  $('forget').hidden=!v.remembered;disarm();
  $('detail').textContent=manage?text('The old device stays linked until pairing succeeds.','新设备配对成功后，旧设备才会断开。'):text('Trusted networks only. Traffic is unencrypted.','仅限可信局域网，连接未加密。');
  if(ready){
   const counter=document.createElement('strong');counter.id='seconds';
   $('time').replaceChildren(counter,text('remaining','后过期'))
  }else $('time').textContent=v.remembered?text('Device remembered','已记住设备'):v.active?text('Session only','仅本次连接'):text('Mobile output','移动输出');
  document.body.dataset.state=k;
  const id=k+'-'+(ready?v.expires:'');
  if(phase!==id){
   const change=k!==phase.split('-')[0];phase=id;stamp=performance.now();
   if(change)for(const el of [$('headline'),$('sub'),$('notice')]){el.classList.remove('enter');void el.offsetWidth;el.classList.add('enter')}
  }
  paint();
  if(ready)interval=setInterval(()=>{if(Date.now()>=state.expires)render({...state,modules:null,expired:true});else paint()},500)
 }
 $('forget').onclick=()=>{
  if(confirmation){disarm();api.act('forget');return}
  $('forget').classList.add('confirm');$('forget').textContent=text('Confirm forget','确认忘记');
  confirmation=setTimeout(disarm,4000)
 };
 for(const id of ['refresh','stop','done'])$(id).onclick=()=>api.act(id==='done'?'close':id);
 $('network').onchange=()=>api.act('select',$('network').value);
 addEventListener('resize',resize);
 addEventListener('keydown',e=>{if(e.key==='Escape'){if(confirmation)disarm();else api.act('close')}});
 resize();api.listen(render)
})();
