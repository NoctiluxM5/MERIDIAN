'use strict';
(()=>{
 const $=id=>document.getElementById(id),store='meridian.12.resume';
 // This preference belongs to this browser and origin, never to a pairing ticket.
 const themeKey='meridian.display.theme';
 function chooseTheme(value,write=false){
  const theme=value==='light'?'light':'dark';
  document.documentElement.dataset.theme=theme;
  document.querySelector('meta[name="theme-color"]').content=theme==='light'?'#EFF1F5':'#090B0D';
  for(const option of $('theme-choice').querySelectorAll('button')){
   option.setAttribute('aria-pressed',String(option.dataset.themeChoice===theme))
  }
  if(typeof DisplayTheme!=='undefined')DisplayTheme.set(theme);
  if(write)try{localStorage.setItem(themeKey,theme)}catch{}
 }
 let initial='dark';
 try{initial=localStorage.getItem(themeKey)}catch{}
 const decorate=node=>{if(typeof HorizonFace!=='undefined')HorizonFace.decorate(node)};
 decorate($('display-title'));decorate($('hint'));
 chooseTheme(initial);
 for(const option of $('theme-choice').querySelectorAll('button')){
  option.onclick=()=>{chooseTheme(option.dataset.themeChoice,true);closePanel()}
 }
 let key='',ticket=new URLSearchParams(location.hash.slice(1)).get('pair')||'';
 try{key=sessionStorage.getItem(store)||''}catch{}
 if(location.hash)try{history.replaceState(null,'',location.pathname)}catch{}
 let ws,deadline,generation=0,loading=null,mode='',retryTimer,attempt=0,ready=false,blocked=false,uiTimer,hideTimer,loadingFailed=false;
 let reviewPending=null;
 let digits='',wantMemory=false,remembered=false,permit='',saving=false,unsaved=false,showOffer=false;
 const pair=displayPairing({
  submit(code,consent){
   digits=code;ticket='';wantMemory=consent;attempt=0;blocked=false;connect()
  },
  updateMemory(){if(ready&&!saving){keepPanel();changeMemory(!remembered,generation)}}
 });
 const t=pair.t;
 // @flight
 $('arrival-title').textContent=t('Arrival animation diagnostics','量子抵达动画诊断');
 // @endflight
 async function request(action,grant){
  const cancel=new AbortController(),timeout=setTimeout(()=>cancel.abort(),4500);
  try{
   const result=await fetch('/display/'+action,{method:'POST',credentials:'same-origin',
    headers:{'X-Meridian-Link':grant},signal:cancel.signal,cache:'no-store',redirect:'error'});
   return result.status===204
  }catch{return false}finally{clearTimeout(timeout)}
 }
 async function changeMemory(on,g){
  if(saving||!permit||generation!==g)return false;
  const grant=permit;
  saving=true;pair.memory(remembered,true);
  const ok=on?await request('remember',grant)&&g===generation&&await request('confirm',grant):await request('forget',grant);
  if(g!==generation)return false;
  saving=false;unsaved=!ok;if(ok)remembered=on;
  pair.memory(remembered,false,!ok);
  return ok
 }
 function entry(reason=''){
  blocked=true;ticket=digits='';wantMemory=false;permit='';save('');
  present(t('Pair display','配对副屏'),t('Use the code shown on your PC.','请使用电脑上显示的配对码。'));
  pair.show(reason)
 }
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
  $('link').classList.remove('ready');$('hint').textContent=title;decorate($('hint'));$('info').textContent=detail;$('retry').hidden=!retry
 }
 // A LAN IP reached over HTTP normally has no Screen Wake Lock API.
 const system=window.isSecureContext&&typeof navigator.wakeLock?.request==='function';
 const apple=/iP(ad|hone|od)/.test(navigator.userAgent)||
   (/Mac/.test(navigator.platform)&&navigator.maxTouchPoints>1)||
   (/AppleWebKit/.test(navigator.userAgent)&&!/Android|Chrome|Chromium/.test(navigator.userAgent));
 const setting='meridian.display.keepAwake';
 $('awake').firstElementChild.textContent=system?t('Keep screen awake','保持屏幕常亮'):t('Compatibility mode','兼容常亮');
 let preferred=!!system,turn=0;
 try{const v=system?localStorage.getItem(setting):null;if(v==='1'||v==='0')preferred=v==='1'}catch{}
 let badgeTimer;
 function showRetry(show){
  clearTimeout(badgeTimer);$('resume-awake').hidden=!show;
  if(show)badgeTimer=setTimeout(()=>$('resume-awake').hidden=true,4400)
 }
 const awake=createScreenAwake({
  preferred,gestureRequired:!system,
  request:system?()=>navigator.wakeLock.request('screen'):null,
  video:failure=>localDisplayVideo(apple,failure),
  save:enabled=>{if(system)try{localStorage.setItem(setting,enabled?'1':'0')}catch{}},
  change({enabled,state}){
   const messages=document.documentElement.lang==='zh-CN'?{
    off:system?'跟随系统的自动锁屏设置。':'仅在屏幕自动休眠时开启。无音轨视频可能让系统显示播放标识。',pending:'正在请求保持常亮…',idle:'正在启动…',paused:'返回仪表后恢复。',
    system:'仪表连接且可见时将保持屏幕常亮。',compatible:'无音轨视频常亮，可能显示播放标识，省电时仍可能锁屏。',
    interrupted:'常亮已中断，请重试或调整自动锁屏时间。',tap:'轻触恢复兼容常亮，系统可能显示播放标识。'
   }:{
    off:system?'Your device will use its normal screen timeout.':'Enable only if the screen goes to sleep. Video without audio may show media controls.',
    pending:'Requesting screen wake lock…',idle:'Starting…',paused:'Paused. Return to the dashboard to resume.',
    system:'System wake lock active while the dashboard is visible.',
    compatible:'Video only. Media controls may appear. Power saving can still lock the screen.',
    interrupted:'Wake lock interrupted. Retry or adjust your screen timeout.',
    tap:'Tap to resume. Media controls may appear.'
   };
   $('awake').setAttribute('aria-checked',String(enabled));
   $('wake-kind').textContent=system?t('SYSTEM','系统'):t('VIDEO','视频');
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
  if(ready&&ws?.readyState===1)ws.send(['clock','performance','gpu','cpu','ram','combined'].includes(id)?'clock':'flight')
 }
 function reveal(){
  if(!ready||document.hidden)return;
  if(!$('join').hidden&&$('join').classList.contains('leaving')){
   const g=generation;clearTimeout(uiTimer);
   uiTimer=setTimeout(()=>{if(generation===g)reveal()},85);return
  }
  $('link').classList.add('ready');awake.visible(true);
  if(unsaved){
   $('tip').textContent=t('Not saved. Tap the dashboard to retry.','自动重连未保存，轻触仪表重试。');
   $('tip').hidden=false;uiTimer=setTimeout(()=>$('tip').hidden=true,4400)
  }else if(!window.__shown&&$('resume-awake').hidden){
   window.__shown=true;
   if(showOffer)$('tip').textContent=t('Tap to set up auto reconnect','轻触仪表，开启自动重连');
   $('tip').hidden=false;uiTimer=setTimeout(()=>$('tip').hidden=true,showOffer?2800:2120)
  }
 }
 function pause(){
  clearTimeout(deadline);clearTimeout(retryTimer);clearTimeout(uiTimer);clearTimeout(hideTimer);
  ++generation;saving=false;permit='';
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
 let sessionMode={};
 async function hello(v,g){
  sessionMode={suite:v.suite,pin:v.pin};
  clearTimeout(deadline);
  const first=!!(digits||ticket);
  save(v.key);ticket=digits='';attempt=0;permit=v.permit||'';
  remembered=!!v.remembered;unsaved=false;pair.memory(remembered);
  const enable=first&&wantMemory;wantMemory=false;
  showOffer=first&&!enable;
  if(enable){await changeMemory(true,g);if(g!==generation)return}
  pair.leave();
  window.pendingSteady=undefined;
  const config=[v.demo,v.highlights,v.tour,v.fleet,v.horizon,v.study,!!v.review].join('/');
  if(mode&&mode!==config){pause();location.reload();return}
  mode=config;
  document.body.dataset.mode=v.demo?'demo':'live';
  window.mobileMode={study:v.study,highlights:v.highlights,tour:v.tour,fleet:v.fleet,horizon:v.horizon,random:!!(v.demo&&v.review)};
  if(window.mobileMode.random)reviewPending={cue:v.review,at:performance.now()};
  else reviewPending=null;
  present(t('Connected','已连接'),t('Loading dashboard','正在加载仪表'));
  try{
   loading??=(async()=>{
    // Fetch in parallel and execute once, in the same dependency order as the desktop.
    // The connection card uses the same outlines before telemetry starts.
    const scripts=v.code.filter(f=>f!=='v5/horizon-face.js'||typeof HorizonFace==='undefined');
    for(const f of scripts){
     if(!/^v5\/[\w-]+\.js$/.test(f))throw Error('Bad module');
     const l=document.createElement('link');l.rel='preload';l.as='script';l.href='/'+f;document.head.append(l)
    }
    for(const f of scripts)await script(f);
    await window.mobileReady;
    showPlaybackRows($('arrival-stages'),'idle',document.documentElement.lang==='zh-CN'); // @flight-only
    if(!callbacks.has('control'))throw Error('Renderer')
   })();
   await loading
  }catch{
   loadingFailed=true;
   if(g===generation){pause();present(t('Unable to load','加载失败'),t('Check the connection to your PC and try again.','请检查电脑连接后重试。'),true)}
   return
  }
  if(g!==generation||document.hidden)return;
  ready=true;
  const pending=reviewPending;
  const review=pending?{...pending.cue,elapsed:pending.cue.elapsed+(pending.cue.held?0:Math.max(0,performance.now()-pending.at))}:undefined;
  reviewPending=null;
  emit('control',{visible:true,...sessionMode,steady:window.pendingSteady??v.steady,review});window.pendingSteady=undefined;scene(window.__monitorStats?.id||'clock')
 }
 function timer(g,ms){
  clearTimeout(deadline);deadline=setTimeout(()=>{if(g===generation){pause();retry()}},ms)
 }
 function retry(){
  clearTimeout(retryTimer);
  if(blocked||document.hidden)return;
  if(digits){entry('network');return}
  if(++attempt>6){
   present(t('Connection paused','连接暂停'),t('Check mobile output and the address on your PC.','请核对电脑上的地址，确认移动输出已开启。'),true);
   if(remembered)retryTimer=setTimeout(connect,15000);return
  }
  present(t('Reconnecting','正在重连'),t('Keep both devices on the same network.','请将两台设备连接到同一局域网。'));
  retryTimer=setTimeout(connect,Math.min(6000,400*2**(attempt-1)))
 }
 function connect(){
  if(document.hidden||ws||blocked)return;
  clearTimeout(retryTimer);
  // A saved browser supplies an HttpOnly cookie during the WebSocket upgrade.
  const g=++generation;
  try{ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/display')}catch{retry();return}
  const current=ws;
  timer(g,6500);
  current.onopen=()=>{
   if(g!==generation)return;
   current.send(JSON.stringify(digits?{digits}:ticket?{pair:ticket}:{resume:key,saved:true}))
  };
  current.onmessage=e=>{
   if(g!==generation||document.hidden)return;
   timer(g,12500);
   const [topic,msg]=JSON.parse(e.data);
   if(topic==='hello'){
    emit('status',{kind:msg.kind});hello(msg,g);timer(g,12500)
   }else if(topic==='disabled'){
    pause();if(remembered)retry();else entry('ended')
   }
   else if(topic==='remembered'){remembered=msg===true;pair.memory(remembered)}
   else if(topic==='forgetFailed'){pair.memory(remembered,false,true)}
   else if(topic==='suite'){sessionMode={suite:msg.suite,pin:msg.pin};emit('control',{suite:msg.suite,pin:msg.pin,visible:!document.hidden})}
   else if(topic==='mode'){pause();location.reload()}
   else if(topic==='review'&&window.mobileMode?.random){
    if(ready)emit('control',{visible:true,review:msg});
    else reviewPending={cue:msg,at:performance.now()}
   }
   else if(topic==='steady'){if(ready)emit('control',{visible:true,...sessionMode,steady:msg});else window.pendingSteady=msg}
   else if(topic==='hardware')emit(topic,msg)
   else if(topic==='telemetry'||topic==='status')emit(topic,msg) // @flight-only
  };
  current.onclose=e=>{
   if(g!==generation)return;
   pause();
   const reason=({4001:'other',4003:key?'ended':'',1008:'ended',4401:'wrong',4408:'expired',4429:'locked',4503:'storage'})[e.code];
   if(reason!==undefined){entry(reason);return}
   retry()
  }
 }
 window.monitor={
  onTelemetry:cb=>on('telemetry',cb),onTelemetryStatus:cb=>on('status',cb), // @flight-only
  onHardware:cb=>on('hardware',cb),onControl:cb=>on('control',cb),
   report(s){if(s?.error){loadingFailed=true;pause();present(t('Display paused','显示已暂停'),t('Tap Reconnect to reload the dashboard.','轻触重连以重新加载仪表。'),true)}
   else if(s?.playback)showPlaybackRows($('arrival-stages'),s.playback,document.documentElement.lang==='zh-CN'); // @flight-only
   else if(s?.id)scene(s.id)},reveal};
 function background(){
  if(blocked)return;
  pause();present(t('Dashboard paused','仪表暂停'),t('Return to this page to resume.','返回此页面即可继续。'))
 }
 function back(){
  if(!blocked&&!document.hidden){attempt=0;connect()}
 }
 // A scanner can hand the URL to an already open tab. Changing only the
 // fragment does not reload the entry page or run the first handshake again.
 addEventListener('hashchange',()=>{
  const invite=new URLSearchParams(location.hash.slice(1)).get('pair');
  if(!invite||!/^[A-Za-z0-9_-]{32}$/.test(invite))return;
  try{history.replaceState(null,'',location.pathname)}catch{}
  pause();pair.leave();attempt=0;blocked=false;ticket=invite;digits='';wantMemory=false;
  present(t('Connecting','正在连接'),t('Checking the QR code.','正在验证二维码。'));connect()
 });
 document.addEventListener('visibilitychange',()=>document.hidden?background():back());
 addEventListener('pagehide',background);addEventListener('pageshow',back);addEventListener('online',back);
 for(const event of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(event,closePanel);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')closePanel()});
 $('actions').addEventListener('click',e=>{if(e.target===$('actions'))closePanel()});
 $('retry').onclick=()=>{if(loadingFailed){location.reload();return}pause();back()};
 $('leave').onclick=async()=>{
  if(saving)return;
  if(remembered&&!await changeMemory(false,generation)){keepPanel();return}
  if(ws?.readyState===1)ws.send('leave');
  pause();entry('left')
 };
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
  const stats=window.__monitorStats,qt=window.meridianTrace?.at(-1);
  $('build-info').textContent=['1.6.2-dev R2',stats?.mode?.toUpperCase(),stats?.reduced?'REDUCED':stats?.fps+' FPS',qt?.reason].filter(Boolean).join(' · ');
  orient();$('tip').hidden=true;showRetry(false);$('actions').hidden=false;
  $('fullscreen').textContent=document.fullscreenElement||document.webkitFullscreenElement?t('Exit full screen','退出全屏'):t('Full screen','全屏');
  keepPanel()
 });
 if(document.documentElement.lang==='zh-CN'){
  $('retry').textContent='重连';present('正在连接','请将两台设备连接至同一局域网。')
 }
 connect()
})();
