'use strict';
(()=>{
 const $=id=>document.getElementById(id),a=$('dial'),g=a.getContext('2d'),brand=$('brand').getContext('2d');
 const orange='#FF612D',white='#F5F4EF',dim='#596165',pi=Math.PI;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let state={},key='',stamp=0,interval,raf;
 function resize(){
  const scale=Math.min(innerWidth/856,innerHeight/526);
  $('panel').style.transform='translate('+((innerWidth-856*scale)/2)+'px,'+((innerHeight-526*scale)/2)+'px) scale('+scale+')';
  const px=Math.max(300,Math.round(368*devicePixelRatio*scale));
  a.width=a.height=px;paint()
 }
 const easing=(x,b,c)=>{const q=Math.max(0,Math.min(1,(x-b)/(c-b)));return q*q*q*(10+q*(6*q-15))};
 function paint(){
  cancelAnimationFrame(raf);
  const t=reduce?3:(performance.now()-stamp)*.001;
  const s=a.width/368;
  const remaining=Math.max(0,(state.expires||0)-Date.now());
  const active=!!(remaining&&state.modules),ok=!!state.active&&!active;
  const amount=ok?1:active?Math.min(1,remaining/120000):0;
  brand.clearRect(0,0,470,70);
  Meridian.emblem(brand,38,35,34,orange,easing(t,0,.52),0,8);
  Meridian.word(brand,284,35,37,white,easing(t,.065,.67),4);
  g.resetTransform();g.clearRect(0,0,a.width,a.height);g.translate(a.width*.5,a.height*.5);g.scale(s,s);
  const open=easing(t,0,.815),p=easing(t,.151,.879);
  for(let j=0;j<120;j++){
   const u=j/120,v=(u<.5?u:1-u)*2;
   const k=reduce?1:easing(t,.24*v,.475+.24*v);
   const major=j%10===0,lit=active?j<Math.ceil(120*amount):ok;
   const theta=2*pi*u;
   const h=(major?12:j%5?5:8)*(ok?1.125:1);
   const r=164+9*(1-k)-35*p*ok;
   const px=Math.sin(theta),py=-Math.cos(theta);
   g.globalAlpha=k;g.beginPath();g.moveTo(px*r,py*r);g.lineTo(px*(r+h),py*(r+h));
   g.lineWidth=major?2.05:1.35;g.strokeStyle=lit?(major?orange:ok?'#FF8F67':'#CDD2D2'):'#373D41';g.stroke()
  }
  g.globalAlpha=1;
  if(active){
   const ang=2*pi*amount-pi*.5;
   g.beginPath();g.arc(0,0,157,ang-.15*open,ang);g.lineWidth=2;g.strokeStyle=orange;g.stroke();
   g.beginPath();g.arc(157*Math.cos(ang),157*Math.sin(ang),3.6,0,2*pi);g.fillStyle=orange;g.fill();
   // Full, stationary, integer modules. No artwork in the quiet zone.
   const n=state.modules.length,cell=Math.max(1,Math.floor((219*s)/(n+8)));
   const len=(n+8)*cell,off=Math.round((a.width-len)*.5);
   g.resetTransform();g.fillStyle=white;g.fillRect(off,off,len,len);
   g.fillStyle='#090B0D';
   state.modules.forEach((row,i)=>row.forEach((on,j)=>{if(on)g.fillRect(off+(4+j)*cell,off+(4+i)*cell,cell,cell)}));
   const edge=len/2/s+5;
   g.translate(a.width*.5,a.height*.5);g.scale(s,s);
   for(let i=0;i<4;i++){
    g.rotate(pi*.5);g.beginPath();g.moveTo(-edge,-edge+24*open);g.lineTo(-edge,-edge);g.lineTo(-edge+24*open,-edge);
    g.lineWidth=2;g.strokeStyle=orange;g.stroke()
   }
  }else{
   if(ok){
    const draw=easing(t,.015,.924);
    g.beginPath();g.arc(0,0,111,-pi*.5,-pi*.5+2*pi*draw);g.strokeStyle=orange;g.lineWidth=2.85;g.stroke();
    const u=easing(t,.201,.45),v=easing(t,.37,.749);
    g.beginPath();g.moveTo(-39,1);g.lineTo(-39+26*u,1+26*u);g.lineTo(-39+26*u+56*v,1+26*u-58*v);g.strokeStyle=white;g.lineWidth=6.2;g.stroke()
   }else{
    Meridian.emblem(g,0,-6,62,orange,open);
    Meridian.word(g,0,64,16,white,open)
   }
  }
  if(active){
   const left=Math.ceil(remaining/1000),clock=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
   if($('seconds'))$('seconds').textContent=clock;
   else $('time').innerHTML='<strong id="seconds">'+clock+'</strong>remaining';
  }else $('time').textContent=ok?'Paired · You can close this window':state.error?'Check network':'MERIDIAN    /    1.4.0';
  if(t<1&&!document.hidden)raf=requestAnimationFrame(paint)
 }
 function render(v){
  state=v;clearInterval(interval);
  const ready=!!(v.modules&&v.expires>Date.now()),ok=v.active&&!ready;
  const k=ready?'ready':ok?'connected':v.error?'error':v.known?'idle':v.expires?'expired':'wait';
  const titles={
   ready:['PAIR DEVICE',v.active?'Replace device':'Scan to pair',v.active?'Scan with the new device.\nPairing will disconnect the old device.':'Connect both devices to the same network.\nScan the code with your camera.'],
   connected:['LINK ESTABLISHED','Connected','The display follows your device orientation.\nTap the dashboard for Keep awake.'],
   idle:['STANDBY','Waiting for device','Open the browser on your paired device.\nGenerate a new code to switch devices.'],
   expired:['PAIRING EXPIRED','Code expired','Refresh and scan the new code.'],
   error:['CHECK NETWORK','Check network',v.error],
   wait:['LOCAL NETWORK','Ready to pair','Refresh the code to start a new connection.']
  };
  const [en,title,subtitle]=titles[k];
  $('mode').textContent='MOBILE   /   '+(v.demo?'DEMO':'LIVE');
  $('eyebrow').textContent=en;$('headline').textContent=title;$('sub').textContent=subtitle;
  const list=v.choices||[];
  $('network').replaceChildren(...(list.length?list:[{name:'No network',address:''}]).map(z=>new Option(z.name+'   '+z.address,z.address)));
  $('network').value=v.current||'';$('network').disabled=list.length<2;
  $('done').hidden=!ok;$('refresh').textContent=ok?'Replace device':v.error?'Check again':'Refresh code';
  $('detail').textContent=list.length>1?'Unencrypted. Switching adapters disconnects the device.':'Use a trusted private network. Traffic is unencrypted.';
  document.body.dataset.state=k;
  if(key!==k+v.expires){
   key=k+v.expires;stamp=performance.now();
   for(const el of [$('headline'),$('sub')]){el.classList.remove('enter');void el.offsetWidth;el.classList.add('enter')}
  }
  paint();
  if(ready)interval=setInterval(()=>{if(Date.now()>=state.expires)render({...state,modules:null});else paint()},500)
 }
 for(const id of ['refresh','stop','done'])$(id).onclick=()=>window.pairing.act(id==='done'?'close':id);
 $('network').onchange=()=>window.pairing.act('select',$('network').value);
 window.addEventListener('resize',resize);
 addEventListener('keydown',e=>{if(e.key==='Escape')window.pairing.act('close')});
 resize();window.pairing.listen(render)
})();
