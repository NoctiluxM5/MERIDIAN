'use strict';
(()=>{
const api=window.meridianSetup,el=id=>document.getElementById(id);
const buildTitle=document.title;
const word=el('word');
word.setAttribute('viewBox','0 0 '+Meridian.length(2)+' 100');
for(const {left,d} of Meridian.letters(2)){
 const path=document.createElementNS('http://www.w3.org/2000/svg','path');
 path.setAttribute('transform','translate('+left+' 0)');path.setAttribute('d',d);word.append(path)
}
let independent=false,viewPhone=false;
const copy={
 quality:['Desktop rendering','桌面渲染'],eco:['Eco','节能'],balanced:['Balanced','均衡'],high:['High','高清'],native:['Native','原生'],
 inactive:['Mobile only','仅移动端'],physical:['Native pixels','屏幕像素'],
 sync:['Sync','同步显示'],split:['Independent','独立显示'],desk:['Desktop','桌面端'],remote:['Mobile','移动端'],
 deskDemo:['Desktop preview','桌面预览'],phoneDemo:['Mobile mode','移动端模式预览'],
 welcome:['Setup','启动设置'],settings:['Settings','仪表设置'],
 theme:['Desktop theme','桌面主题'],dark:['Dark','深色'],light:['Horizon Light','浅色 · HORIZON'],chapters:['Preview scenes','预览场景'],sample:['Demo preview','模拟预览'],
 play:['Play','播放'],pause:['Pause','暂停'],mode:['Dashboard mode','仪表模式'],
 display:['Display','输出屏幕'],
 auto:['Automatic · Star Citizen priority','自动切换 · 星际公民优先'], // @flight-only
 scOnly:['Star Citizen only','仅星际公民'], // @flight-only
 system:['System monitor with standby clock','性能监控 · 空闲时显示时钟'],
 pin:['Performance + SC server FPS','常驻性能仪表 · 含 SC 服务器帧率'], // @flight-only
 pure:['Performance only · always on','仅性能 · 常驻仪表'],window:['Desktop window','桌面窗口'],phone:['Phone or tablet only','仅手机或平板'],
 detect:['Automatic','自动选择'],unplug:['Offline · using a window','未连接 · 暂用窗口'],screen:['Display','副屏'],monitor:['Display','显示器'],
 left:[' (left)','（左侧）'],right:[' (right)','（右侧）'],above:[' (above)','（上方）'],below:[' (below)','（下方）'],
 sc:['Star Citizen telemetry','星际公民遥测'],edit:['Configure','设置'], // @flight-only
 mobile:['Phone or tablet','手机与平板'],
 off:['QR or six-digit code','扫码或六位码配对'],on:['Pair or reconnect on save','保存时配对或重连'],paired:['Connected','设备已连接'],
 login:['Start with Windows','开机自启动'],
 loginBlocked:['Startup disabled in Windows','开机自启动 · Windows 已禁用'],
 loginOff:['Startup unavailable','开机自启动 · 不可用'],
 loginTip:['Restore saved displays at sign-in without opening settings or pairing.','登录 Windows 时恢复已保存的仪表，不弹出设置或配对窗口。'],
 startup:['Could not update startup.','开机自启动设置失败。'],
 steady:['Steady warning lights','警示灯常亮'],
 saved:['Encrypted passphrase saved','已保存加密口令'],scan:['Automatic detection','自动检测'],disabled:['Paused in this mode','当前模式暂停游戏遥测'], // @flight-only
 locked:['Saved key unavailable · auto-detecting','口令不可用 · 自动检测中'], // @flight-only
 tools:['Tools','高级工具'],hint:['Double-click MERIDIAN.exe to reopen settings.','双击 MERIDIAN.exe 可随时打开设置'],
 demo:['Save & demo','保存并演示'],go:['Start dashboard','启动仪表'],save:['Save settings','保存设置'],live:['Return to live','返回实时仪表'],
 wait:['Applying…','正在应用…'],invalid:['Display unavailable. Select a display again.','屏幕已断开，请重新选择。'],
 storage:['Could not save. Check access to your profile.','保存失败，请检查个人配置目录的写入权限。'],
 unavailable:['Tools not found. Extract the whole ZIP.','找不到工具目录，请完整解压。'],failed:['Could not apply. Restart and try again.','设置失败，请重启程序后重试。']
};
let s,cn=false,theme='dark',target='auto',phoneOnly=false,alsoMobile=false,waiting=false;
const preview=SetupPreview,order=Object.keys(preview.clips);
let modeKey=order[0],clip=preview.clips[modeKey],t=0,playing=false,start=0,prev=-1,frameId=0;
let turnAt=0,span=0,index=-1,buttons=[],scrubbing=false;
const str=id=>copy[id][cn?1:0];
function notice(id='hint'){
 el('notice').classList.toggle('error',!['hint','wait'].includes(id));
 el('notice').textContent=str(id)
}
function playLabel(){
 el('play').title=str(playing?'pause':'play');
 el('play').setAttribute('aria-label',str(playing?'pause':'play')+' · '+str('sample'));
 el('symbol').setAttribute('d',playing?'M3 2H7V14H3ZM10 2H14V14H10Z':'M4 2 L14 8 4 14 Z')
}
const stamp=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(Math.floor(n%60)).padStart(2,'0');
const pointName=point=>cn?point.zh:point.en;
function fitRail(){
 const w=el('chapters').clientWidth;
 if(!w)return;
 let right=0,crowded=false;
 for(let i=0;i<buttons.length;i++){
  const b=buttons[i],label=b.querySelector('span'),x=clip.points[i].at/clip.duration*w;
  const left=Math.max(0,Math.min(w-label.offsetWidth,x-label.offsetWidth/2));
  if(i&&left<right+8)crowded=true;
  right=left+label.offsetWidth;
  label.style.left=(left-x+10)+'px'
 }
 el('chapters').classList.toggle('compact',crowded)
}
function rail(){
 const list=el('chapters');list.setAttribute('aria-label',str('chapters'));
 el('seek').max=String(clip.duration);el('played').max=clip.duration;
 el('total').textContent=stamp(clip.duration);
 buttons=clip.points.map((p,i)=>{
  const b=document.createElement('button'),label=document.createElement('span');
  b.type='button';b.className='cue';b.dataset.scene=p.key;
  b.style.left=100*p.at/clip.duration+'%';b.style.setProperty('--lag',i*22+'ms');
  label.textContent=pointName(p);b.title=stamp(p.at)+' · '+label.textContent;
  b.setAttribute('aria-label',b.title);b.append(label);
  // A marker directly under the thumb is both a button and a drag origin.
  let pointer=null,x0=0,moved=false;
  b.onpointerdown=e=>{
   if(e.button!==0||e.isPrimary===false)return;
   pointer=e.pointerId;x0=e.clientX;moved=false;scrubbing=true;
   b.setPointerCapture?.(pointer)
  };
  b.onpointermove=e=>{
   if(e.pointerId!==pointer||(!moved&&Math.abs(e.clientX-x0)<3))return;
   moved=true;
   const r=list.getBoundingClientRect();
   scrub(Math.max(0,Math.min(1,(e.clientX-r.left)/Math.max(1,r.width)))*clip.duration)
  };
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>{pointer=null;scrubbing=false;start=performance.now()-t*1000};
  b.onclick=e=>{
   if(moved&&e.detail){moved=false;return}
   go(modeKey,p.at,'seek',p.at<t?-1:1)
  };
  return b
 });
 list.replaceChildren(...buttons);index=-1;fitRail()
}
const segments={
 park:['Landed','停泊'],align:['Alignment','量子校准'],arrival:['Arrival','抵达'],missile:['Missile','导弹来袭'],flight:['Flight','飞行'],hit:['Combat','战斗'], // @flight-only
};
function readout(scene){
 el('seek').value=String(t);el('played').value=t;
 const value=stamp(t),n=clip.points.reduce((k,p,i)=>t+.000001>=p.at?i:k,0);
 // Mark the visible scene as soon as it changes. The dot itself points to
 // a settled frame, which can be later than the start of the animation.
 const exact=Math.abs(clip.points[n].at-t)<.01;
 const sceneKey=scene==='hit'?'combat':scene;
 let at=-1;
 if(exact||span)at=n;
 else for(let i=0;i<clip.points.length;i++){
  if(clip.points[i].key===sceneKey&&(at<0||Math.abs(clip.points[i].at-t)<Math.abs(clip.points[at].at-t)))at=i
 }
 const key=n+'/'+at;
 if(key!==index){
  index=key;
  buttons.forEach((b,i)=>{
   if(i===at)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
   b.classList.toggle('passed',i<=n)
  })
 }
 const name=at>=0?pointName(clip.points[at]):segments[scene]?.[cn?1:0]||pointName(clip.points[n]);
 if(el('sceneName').textContent!==name)el('sceneName').textContent=name;
 if(el('time').value!==value)el('time').value=value;
 const info=name+' · '+value+' / '+stamp(clip.duration);
 if(el('seek').getAttribute('aria-valuetext')!==info)el('seek').setAttribute('aria-valuetext',info)
}
function paint(now=performance.now()){
 try{
  const progress=span?Math.max(0,Math.min(1,(now-turnAt)/span)):1;
  const scene=preview.paint(modeKey,t,progress);
  if(progress>=1)span=0;
  readout(scene)
 }catch(err){
  playing=false;span=0;preview.cancel();el('play').disabled=true;playLabel();
  console.error('Preview',err.name,err.message)
 }
}
function schedule(){
 if((span||playing)&&!frameId&&!document.hidden)frameId=requestAnimationFrame(animate)
}
function animate(now){
 frameId=0;
 if(document.hidden)return;
 if(now-prev>=1000/(span?60:30)-1){
  prev=now;
  if(playing&&!span&&!scrubbing){
   t=Math.max(0,(now-start)/1000);
   if(t>=clip.duration){go(modeKey,0,'wrap',1);return}
  }
  const turning=span>0;
  paint(now);
  if(turning&&!span)start=now-t*1000
 }
 schedule()
}
function go(mode,at,kind,dir){
 const change=mode!==modeKey;
 if(!change&&Math.abs(t-at)<.005&&!span&&kind!=='wrap')return;
 span=preview.capture(mode,at,dir,kind);
 modeKey=mode;clip=preview.clips[mode];t=at;
 if(change)rail();
 prev=-100;turnAt=performance.now();start=turnAt-t*1000;
 paint(turnAt);schedule()
}
function scrub(time){
 t=Math.min(clip.duration-.01,time);span=0;preview.cancel();
 start=performance.now()-t*1000;paint()
}
function toggle(){
 playing=!playing;playLabel();
 if(playing){start=performance.now()-t*1000;prev=-100;schedule()}
}
function setTheme(next){
 // A mode transition may contain an outgoing bitmap in the last palette.
 // Keep the timeline in place and repaint it with the selected face.
 if(next!==theme&&span){span=0;preview.cancel()}
 theme=next;
 for(const id of ['light','dark'])el(id).setAttribute('aria-pressed',String(id===theme));
 DisplayTheme.set(theme);paint();schedule()
}
function fillScreens(){
 const list=el('target'),rows=s.displays.rows;
 const unnamed=r=>r.number?str('monitor')+' '+r.number+(r.side?str(r.side):''):str('screen')+' '+(rows.indexOf(r)+1);
 const label=r=>(r.label||unnamed(r))+'  ·  '+r.dimensions;
 const matched=rows.find(r=>r.id===s.displays.auto);
 list.replaceChildren(new Option(str('detect')+'  ·  '+(matched?label(matched):str('window')),'auto'),new Option(str('window'),'window'));
 for(const r of rows)list.add(new Option(label(r),r.id));
 if(!['auto','window'].includes(target)&&!rows.some(r=>r.id===target))list.add(new Option(str('unplug'),target));
 list.add(new Option(str('phone'),'phone'));
 list.value=phoneOnly?'phone':target;
 list.title=list.selectedOptions[0]?.textContent||'';
 const selected=phoneOnly?null:target==='auto'?matched:rows.find(r=>r.id===target);
 const [w,h]=(selected?.dimensions||'960 × 640').split(' × ').map(Number);
 const preview=el('preview'),k=Math.min(1280/w,1280/h,1);
 if([w,h].every(n=>n>0&&Number.isFinite(n))){
   const width=Math.max(1,Math.round(w*k)),height=Math.max(1,Math.round(h*k));
   if(preview.width!==width||preview.height!==height){
    span=0;SetupPreview.cancel();preview.width=width;preview.height=height;start=performance.now()-t*1000
   }
   paint()
 }
}
function loginLabel(){
 if(s.linux)return;
 const key=s.loginState==='blocked'&&!el('autoStart').checked?'loginBlocked':el('autoStart').disabled?'loginOff':'login';
 el('startupName').textContent=str(key);
 el('startupRow').title=str('loginTip')
}
function loginState(value){
 s.loginState=value;
 const control=el('autoStart');
 control.disabled=!['on','off','blocked'].includes(value);
 control.checked=value==='on';
 loginLabel()
}
const budgets={eco:'2.07 MP · 30 FPS',balanced:'2.56 MP · 60 FPS',high:'4.10 MP · 60 FPS',native:'60 FPS'};
let quality='balanced';
function showQuality(){
 for(const b of el('quality').querySelectorAll('button')){
  b.disabled=phoneOnly;
  b.setAttribute('aria-pressed',String(b.dataset.i===quality))
 }
 el('budget').textContent=phoneOnly?str('inactive'):(quality==='native'?str('physical')+' · ':'')+'≤ '+budgets[quality]
}
function reflect(){
 showQuality();
 el('deskLabel').textContent=str('mode');
 // @flight
 const cell=el('mobileMode');
 const on=phoneOnly||alsoMobile;
 const paused=[...(!phoneOnly?[el('mode').value]:[]),...(on?[independent?cell.value:el('mode').value]:[])].every(k=>['system','pure'].includes(k));
 document.querySelector('.prefs').classList.toggle('dual',independent);
 el('split').setAttribute('aria-pressed',String(independent));
 el('sync').setAttribute('aria-pressed',String(!independent));
 if(independent)el('deskLabel').textContent=str('desk');
 el('remote').hidden=!independent;
 cell.title=cell.selectedOptions[0]?.textContent||'';
 el('sample').textContent=str(independent?(viewPhone?'phoneDemo':'deskDemo'):'sample');
 // @endflight
 el('mode').title=el('mode').selectedOptions[0]?.textContent||'';
 el('state').textContent=str(paused?'disabled':s.configured?'saved':s.locked?'locked':'scan'); // @flight-only
 const mobile=el('mobile');
 mobile.disabled=phoneOnly;mobile.checked=phoneOnly||alsoMobile;
 el('pair').textContent=str(mobile.checked?(s.paired?'paired':'on'):'off')
}
function language(chinese){
 cn=chinese;
 document.documentElement.lang=cn?'zh-CN':'en';
 el('en').setAttribute('aria-pressed',String(!cn));el('zh').setAttribute('aria-pressed',String(cn));
 for(const node of document.querySelectorAll('[data-i]'))node.textContent=str(node.dataset.i);
 const mode=el('mode'),value=mode.value||s.mode;
 mode.replaceChildren(...order.map(k=>new Option(str(k==='sc'?'scOnly':k),k)));
 mode.value=value;
 // @flight
 const cell=el('mobileMode'),remote=cell.value||s.mobileMode||'sc';
 cell.replaceChildren(...order.map(k=>new Option(str(k==='sc'?'scOnly':k),k)));
 cell.value=remote;
 // @endflight
 modeKey=viewPhone?el('mobileMode').value:value;clip=preview.clips[modeKey];rail();
 el('title').textContent=str(s.first?'welcome':'settings');
 HorizonFace.decorate(el('title'));
 el('action').textContent=str(s.first?'go':s.demo?'live':'save');
 document.title=buildTitle+' · '+(cn?el('title').textContent:s.first?'Dashboard setup':'Dashboard settings');
 playLabel();fillScreens();reflect();loginLabel();notice()
}
async function apply(demo){
 if(waiting||!s)return;
 waiting=true;el('demo').disabled=el('launch').disabled=true;notice('wait');
 const prefs={
  independent,mobileMode:el('mobileMode').value, // @flight-only
  renderQuality:quality,language:cn?'zh-CN':'en',theme,mode:el('mode').value,target,desktop:!phoneOnly,mobile:el('mobile').checked,steady:el('steady').checked};
 try{
  const login=el('autoStart');
  if(!login.disabled&&login.checked!==(s.loginState==='on'))prefs.autoStart=login.checked;
  const answer=await (demo?api.demo(prefs):api.save(prefs));
  if(answer==='ok')return;
  if(answer==='invalid'){
   const next=await api.read();s.displays=next.displays;target='auto';fillScreens()
  }
  if(answer==='startup')loginState((await api.read()).loginState);
  notice(['storage','invalid','startup'].includes(answer)?answer:'failed')
 }catch{notice('failed')}
 waiting=false;el('demo').disabled=el('launch').disabled=false
}
async function init(){
 // Subscribe before the initial read. A disconnect during that IPC round
 // trip must take precedence over the snapshot when the form opens.
 let pendingPair;
 api.onPaired?.(active=>{
  if(!s){pendingPair=active;return}
  s.paired=active;reflect()
 });
 s=await api.read();if(!s?.displays)throw Error('No settings');
 if(s.linux){
   document.documentElement.classList.add('linux');
   copy.tools=['Profile folder','配置目录'];
   copy.unavailable=['Cannot open the profile folder.','无法打开配置目录。'];
   copy.hint=['Run the launcher again to reopen settings.','再次运行启动脚本即可打开设置。']
 }
 if(pendingPair!==undefined)s.paired=pendingPair;
 if(Object.hasOwn(budgets,s.renderQuality))quality=s.renderQuality;
 for(const b of el('quality').querySelectorAll('button'))b.onclick=()=>{quality=b.dataset.i;showQuality()};
 independent=s.independent===true;viewPhone=independent&&!s.desktop;target=s.target;phoneOnly=!s.desktop;alsoMobile=s.desktop&&s.mobile;noFlash=s.steady;
 loginState(s.loginState);api.onLogin?.(state=>{if(s.loginState!==state)loginState(state)});
 el('autoStart').onchange=()=>{el('startupName').textContent=str('login');notice()};
 el('steady').checked=s.steady;language(s.lang==='zh-CN');
 el('en').onclick=()=>language(false);el('zh').onclick=()=>language(true);
 el('target').onchange=e=>{
   phoneOnly=e.target.value==='phone';
   if(!phoneOnly)target=e.target.value;
   fillScreens();previewOutput(phoneOnly);notice()
 };
 function previewOutput(phone){
  viewPhone=independent&&phone;
  const next=el(viewPhone?'mobileMode':'mode').value;
  reflect();if(next!==modeKey)go(next,0,'mode',order.indexOf(next)>order.indexOf(modeKey)?1:-1)
 };
 for(const id of ['mode','mobileMode'].filter(id=>el(id))){
  el(id).onfocus=el(id).onchange=()=>previewOutput(id==='mobileMode')
 }
 // @flight
 el('split').onclick=()=>{
   if(!independent&&!phoneOnly)alsoMobile=true;
   independent=true;previewOutput(phoneOnly)
 };
 el('sync').onclick=()=>{independent=false;previewOutput(false)};
 // @endflight
 el('mobile').onchange=e=>{alsoMobile=e.target.checked;reflect()};
 el('steady').onchange=e=>{noFlash=e.target.checked;paint()};
 el('play').onclick=toggle;
 const seek=el('seek');
 seek.addEventListener('pointerdown',()=>{scrubbing=true});
 const up=()=>{if(scrubbing){scrubbing=false;start=performance.now()-t*1000}};
 window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);window.addEventListener('blur',up);
 seek.oninput=e=>scrub(Number(e.currentTarget.value));
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
   if(playing)toggle();cancelAnimationFrame(frameId);frameId=0;
   if(span){span=0;preview.cancel();paint()}
  }
 });
 if(typeof ResizeObserver==='function')new ResizeObserver(fitRail).observe(el('chapters'));
 else window.addEventListener('resize',fitRail);
 el('light').onclick=()=>setTheme('light');el('dark').onclick=()=>setTheme('dark');
 el('telemetry').onclick=async()=>{try{if(await api.telemetry(cn?'zh-CN':'en')!=='ok')notice('failed')}catch{notice('failed')}}; // @flight-only
 el('tools').onclick=async()=>{try{notice((await api.tools())==='ok'?'hint':'unavailable')}catch{notice('unavailable')}};
 api.onDisplays(d=>{s.displays=d;fillScreens()});
 api.onConnection(d=>{s.configured=d.configured;s.locked=d.locked;reflect()}); // @flight-only
 el('demo').onclick=()=>apply(true);el('launch').onclick=()=>apply(false);
 el('demo').disabled=el('launch').disabled=false;
 setTheme(s.theme);
 await Promise.allSettled(['500 40px B','600 16px B','600 24px C'].map(f=>document.fonts.load(f)));
 fitRail();paint()
}
init().catch(()=>{el('notice').classList.add('error');el('notice').textContent='Restart MERIDIAN and check the local log. 请重启并检查本地日志。'})
})();
