'use strict';
(()=>{
 const $=id=>document.getElementById(id),store='meridian.12.resume';
 let key='',ticket=new URLSearchParams(location.hash.slice(1)).get('pair')||'';
 try{key=sessionStorage.getItem(store)||''}catch{}
 if(location.hash)try{history.replaceState(null,'',location.pathname)}catch{}
 let ws,deadline,generation=0,loading=null,mode='',retryTimer,attempt=0,ready=false,blocked=false,uiTimer,hideTimer,loadingFailed=false;
 const callbacks=new Map(),queue=new Map();
 function save(v){
  key=v;
  try{if(key)sessionStorage.setItem(store,key);else sessionStorage.removeItem(store)}catch{}
 }
 function emit(type,msg){
  const cb=callbacks.get(type);
  if(cb)cb(msg);else queue.set(type,msg)
 }
 function on(type,cb){
  callbacks.set(type,cb);
  if(queue.has(type)){const value=queue.get(type);queue.delete(type);cb(value)}
  return ()=>callbacks.delete(type)
 }
 function present(title,detail,retry=false){
  clearTimeout(uiTimer);$('actions').hidden=$('tip').hidden=true;
  $('link').classList.remove('ready');$('hint').textContent=title;$('info').textContent=detail;$('retry').hidden=!retry
 }
 // A LAN IP reached over HTTP normally has no Screen Wake Lock API.
 const system=window.isSecureContext&&typeof navigator.wakeLock?.request==='function';
 const apple=/iP(ad|hone|od)/.test(navigator.userAgent)||
   (/Mac/.test(navigator.platform)&&navigator.maxTouchPoints>1)||
   (/AppleWebKit/.test(navigator.userAgent)&&!/Android|Chrome|Chromium/.test(navigator.userAgent));
 const setting='meridian.display.keepAwake';
 let preferred=!!system,turn=0;
 try{const v=localStorage.getItem(setting);if(v==='1'||v==='0')preferred=v==='1'}catch{}
 let badgeTimer;
 function showRetry(show){
  clearTimeout(badgeTimer);$('resume-awake').hidden=!show;
  if(show)badgeTimer=setTimeout(()=>$('resume-awake').hidden=true,4400)
 }
 const awake=createScreenAwake({
  preferred,gestureRequired:apple,
  request:system?()=>navigator.wakeLock.request('screen'):null,
  video:failure=>localDisplayVideo(apple,failure),
  save:enabled=>{try{localStorage.setItem(setting,enabled?'1':'0')}catch{}},
  change({enabled,state}){
   const messages={
    off:system?'关闭后沿用系统的自动锁屏时间。':apple?'使用本地无声视频尝试常亮，可能暂停其他音频。':'使用本地无声视频尝试常亮，省电模式可能限制效果。',
    pending:'正在申请保持亮屏…',idle:'正在启动…',paused:'已暂停，回到仪表后恢复。',
    system:'系统常亮已生效。离开仪表或断开时自动释放。',
    compatible:'兼容模式运行中。系统仍可能锁屏，省电模式下请留意。',
    interrupted:'系统或浏览器已暂停常亮。可轻点重试，或调整设备自动锁屏时间。',
    tap:'需要轻点一次才能恢复。兼容模式可能暂停其他音频。'
   };
   $('awake').setAttribute('aria-checked',String(enabled));
   $('wake-status').textContent=messages[state];$('wake-status').dataset.state=state;
   const retry=state==='interrupted'||state==='tap';
   $('wake-retry').hidden=!retry;
   showRetry(retry&&$('actions').hidden);
   if(retry)$('tip').hidden=true
  }
 });
 function closePanel(){
  clearTimeout(hideTimer);$('actions').hidden=true;
  showRetry(ready&&['tap','interrupted'].includes(awake.state))
 }
 function keepPanel(){
  clearTimeout(hideTimer);hideTimer=setTimeout(closePanel,12000)
 }
 function setTurn(value){
  turn=value;
  for(const b of $('turn').querySelectorAll('button'))b.setAttribute('aria-pressed',String(Number(b.dataset.turn)===turn));
  window.dispatchEvent(new Event('meridian-direction'))
 }
 const portraitQuery=matchMedia('(orientation: portrait)');
 function orient(){
  const segments=window.viewport?.segments||window.visualViewport?.segments;
  const [a,b]=segments?.length===2?segments:[];
  const gap=a&&b&&Math.max(a.left-b.left-b.width,b.left-a.left-a.width,a.top-b.top-b.height,b.top-a.top-a.height)>1;
  const portrait=portraitQuery.matches&&innerWidth<innerHeight&&!gap;
  $('orientation').hidden=!portrait;
  if(!portrait&&turn)setTurn(0)
 }
 window.mobileTurn=()=>turn;
 portraitQuery.addEventListener?.('change',orient);addEventListener('resize',orient);
 navigator.devicePosture?.addEventListener?.('change',orient);orient();
 for(const b of $('turn').querySelectorAll('button'))b.onclick=()=>{setTurn(Number(b.dataset.turn));closePanel()};
 $('awake').onclick=()=>{awake.set(!awake.enabled);keepPanel()};
 $('wake-retry').onclick=()=>{awake.retry();keepPanel()};
 $('resume-awake').onclick=()=>awake.retry();
 function scene(id){
  if(ready&&ws?.readyState===1)ws.send(id==='clock'?'clock':'flight')
 }
 function reveal(){
  if(!ready||document.hidden)return;
  $('link').classList.add('ready');awake.visible(true);
  if(!window.__shown&&$('resume-awake').hidden){
   window.__shown=true;$('tip').hidden=false;uiTimer=setTimeout(()=>$('tip').hidden=true,2120)
  }
 }
 function pause(){
  clearTimeout(deadline);clearTimeout(retryTimer);clearTimeout(uiTimer);clearTimeout(hideTimer);
  ++generation;
  if(ready||callbacks.has('control'))emit('control',{visible:false});
  ready=false;queue.clear();ws?.close(1000);ws=null;
  awake.visible(false);showRetry(false)
 }
 function script(file){
  return new Promise((ok,fail)=>{
   if(!/^v5\/[\w-]+\.js$/.test(file))return fail(Error('Unknown module'));
   const tag=document.createElement('script');
   tag.src='/'+file;tag.onload=ok;tag.onerror=fail;
   document.head.append(tag)
  })
 }
 async function hello(v,g){
  clearTimeout(deadline);
  save(v.key);ticket='';attempt=0;
  window.pendingSteady=undefined;
  const config=[v.demo,v.highlights,v.tour].join('/');
  if(mode&&mode!==config){pause();location.reload();return}
  mode=config;
  document.body.dataset.mode=v.demo?'demo':'live';
  window.mobileMode={highlights:v.highlights,tour:v.tour};
  present('已连接','正在载入仪表');
  try{
   loading??=(async()=>{
    // Fetch in parallel and execute once, in the same dependency order as the desktop.
    for(const f of v.code){
     if(!/^v5\/[\w-]+\.js$/.test(f))throw Error('Bad module');
     const l=document.createElement('link');l.rel='preload';l.as='script';l.href='/'+f;document.head.append(l)
    }
    for(const f of v.code)await script(f);
    await window.mobileReady;
    if(!callbacks.has('control'))throw Error('Renderer')
   })();
   await loading
  }catch{
   loadingFailed=true;
   if(g===generation){pause();present('仪表未能载入','请确认手机能访问电脑，再重新连接。',true)}
   return
  }
  if(g!==generation||document.hidden)return;
  ready=true;
  emit('control',{visible:true,steady:window.pendingSteady??v.steady});window.pendingSteady=undefined;scene(window.__monitorStats?.id||'clock')
 }
 function expired(taken){
  blocked=true;ticket='';save('');
  present(taken?'该连接已在其他页面打开':'请重新扫码','在电脑托盘选择「连接移动设备」，扫描新的配对码。')
 }
 function timer(g,ms){
  clearTimeout(deadline);deadline=setTimeout(()=>{if(g===generation){pause();retry()}},ms)
 }
 function retry(){
  clearTimeout(retryTimer);
  if(blocked||document.hidden)return;
  if(++attempt>6){present('连接已暂停','确认电脑已开启手机输出，或重新扫码配对。',true);return}
  present('正在重连','请确认电脑和手机仍在同一局域网。');
  retryTimer=setTimeout(connect,Math.min(6000,400*2**(attempt-1)))
 }
 function connect(){
  if(document.hidden||ws||blocked)return;
  clearTimeout(retryTimer);
  if(!ticket&&!key){expired(false);return}
  const g=++generation;
  try{ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/display')}catch{retry();return}
  const current=ws;
  timer(g,6500);
  current.onopen=()=>{
   if(g!==generation)return;
   current.send(JSON.stringify(ticket?{pair:ticket}:{resume:key}))
  };
  current.onmessage=e=>{
   if(g!==generation||document.hidden)return;
   timer(g,12500);
   const [topic,msg]=JSON.parse(e.data);
   if(topic==='hello'){
    emit('status',{kind:msg.kind});hello(msg,g);timer(g,12500)
   }else if(topic==='disabled'){pause();expired(false)}
   else if(topic==='mode'){pause();location.reload()}
   else if(topic==='steady'){if(ready)emit('control',{visible:true,steady:msg});else window.pendingSteady=msg}
   else if(topic==='telemetry'||topic==='hardware'||topic==='status')emit(topic,msg)
  };
  current.onclose=e=>{
   if(g!==generation)return;
   pause();
   if([4001,4003,1008].includes(e.code)){expired(e.code===4001);return}
   retry()
  }
 }
 window.monitor={onTelemetry:cb=>on('telemetry',cb),onHardware:cb=>on('hardware',cb),onTelemetryStatus:cb=>on('status',cb),onControl:cb=>on('control',cb),
   report(s){if(s?.error){loadingFailed=true;pause();present('仪表绘制已暂停','轻点重新连接，再次载入仪表。',true)}
   else if(s?.id)scene(s.id)},reveal};
 function background(){
  if(blocked)return;
  pause();present('仪表已暂停','返回此页即可继续。')
 }
 function back(){
  if(!blocked&&!document.hidden){attempt=0;connect()}
 }
 document.addEventListener('visibilitychange',()=>document.hidden?background():back());
 addEventListener('pagehide',background);addEventListener('pageshow',back);addEventListener('online',back);
 for(const event of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(event,closePanel);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')closePanel()});
 $('actions').addEventListener('click',e=>{if(e.target===$('actions'))closePanel()});
 $('retry').onclick=()=>{if(loadingFailed){location.reload();return}pause();back()};
 $('leave').onclick=()=>{blocked=true;if(ws?.readyState===1)ws.send('leave');pause();save('');present('已断开连接','再次使用时，请扫描电脑上的新配对码。')};
 $('back').onclick=closePanel;
 $('fullscreen').hidden=!document.fullscreenEnabled&&!document.webkitFullscreenEnabled;
 $('fullscreen').onclick=async()=>{
   closePanel();
   try{const el=document.documentElement;
    if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
    else await (el.requestFullscreen||el.webkitRequestFullscreen).call(el)
   }catch{}
 };
 document.addEventListener('click',e=>{
  if(!ready||!$('link').classList.contains('ready')||e.target.tagName!=='CANVAS')return;
  orient();$('tip').hidden=true;showRetry(false);$('actions').hidden=false;
  $('fullscreen').textContent=document.fullscreenElement||document.webkitFullscreenElement?'退出全屏':'全屏显示';
  keepPanel()
 });
 connect()
})();
