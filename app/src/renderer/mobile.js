'use strict';
(()=>{
 const $=id=>document.getElementById(id),store='meridian.12.resume';
 let key='',ticket=new URLSearchParams(location.hash.slice(1)).get('pair')||'';
 try{key=sessionStorage.getItem(store)||''}catch{}
 if(location.hash)try{history.replaceState(null,'',location.pathname)}catch{}
 let ws,deadline,generation=0,loading=null,mode='',retryTimer,attempt=0,ready=false,blocked=false,wake,uiTimer,hideTimer,loadingFailed=false;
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
 function renew(){
  if(navigator.wakeLock&&window.isSecureContext&&!document.hidden&&ready&&!wake)
   navigator.wakeLock.request('screen').then(v=>{if(!ready||document.hidden){v.release().catch(()=>{});return}
    wake=v;v.addEventListener('release',()=>{if(wake===v)wake=null})}).catch(()=>{})
 }
 function scene(id){
  if(ready&&ws?.readyState===1)ws.send(id==='clock'?'clock':'flight')
 }
 function reveal(){
  if(!ready||document.hidden)return;
  $('link').classList.add('ready');renew();
  if(!window.__shown){
   window.__shown=true;$('tip').hidden=false;uiTimer=setTimeout(()=>$('tip').hidden=true,2120)
  }
 }
 function pause(){
  clearTimeout(deadline);clearTimeout(retryTimer);clearTimeout(uiTimer);clearTimeout(hideTimer);
  ++generation;
  if(ready||callbacks.has('control'))emit('control',{visible:false});
  ready=false;queue.clear();ws?.close(1000);ws=null;
  if(wake){wake.release().catch(()=>{});wake=null}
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
  try{ws=new WebSocket('ws://'+location.host+'/display')}catch{retry();return}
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
  if(!blocked&&!document.hidden){attempt=0;connect();renew()}
 }
 document.addEventListener('visibilitychange',()=>document.hidden?background():back());
 addEventListener('pagehide',background);addEventListener('pageshow',back);addEventListener('online',back);
 document.addEventListener('fullscreenchange',()=>{renew();$('actions').hidden=true});
 $('retry').onclick=()=>{if(loadingFailed){location.reload();return}pause();back()};
 $('leave').onclick=()=>{blocked=true;if(ws?.readyState===1)ws.send('leave');pause();save('');present('已断开连接','再次使用时，请扫描电脑上的新配对码。')};
 $('back').onclick=()=>$('actions').hidden=true;
 $('fullscreen').hidden=!document.fullscreenEnabled&&!document.webkitFullscreenEnabled;
 $('fullscreen').onclick=async()=>{
   $('actions').hidden=true;
   try{const el=document.documentElement;
    if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
    else await (el.requestFullscreen||el.webkitRequestFullscreen).call(el)
   }catch{}
 };
 document.addEventListener('click',e=>{
  if(!ready||e.target.tagName!=='CANVAS')return;
  $('tip').hidden=true;$('actions').hidden=false;
  $('fullscreen').textContent=document.fullscreenElement||document.webkitFullscreenElement?'退出全屏':'全屏显示';
  clearTimeout(hideTimer);hideTimer=setTimeout(()=>$('actions').hidden=true,4500)
 });
 connect()
})();
