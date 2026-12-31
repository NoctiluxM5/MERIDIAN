'use strict';
const {app,BrowserWindow,screen,Tray,Menu,nativeImage,ipcMain,safeStorage,dialog,shell}=require('electron');
const path=require('node:path'),fs=require('node:fs');
const stampBoarding=require('./boarding.cjs').createBoarding(); // @flight-only
const {HardwareSampler}=require('./hardware.cjs');
const trayLabels=require('./tray-labels.cjs');

const {physical,pick,layout,checkViewport,displayKey}=require('./displays.cjs');
const outputs=require('./displays.cjs').outputReader(screen,()=>{
 if(closing)return;
 if(target)target=outputs.decorate(target);
 if(alive(panel))panelSend('meridian-displays',displayOptions());
 if(!firstRun&&desktop)send('control',{visible:localVisible(),steady});
 updateTray()
},process.platform==='linux');
const {productName,version,edition}=require('../package.json');
const performanceOnly=edition==='performance';
const name=productName+' '+version,root=path.resolve(__dirname,'..'),ui=path.join(__dirname,'renderer');
const linux=process.platform==='linux',windowIcon=path.join(root,'assets',linux?'icon.png':'icon.ico');
const {storageReady}=require('./telemetry-storage.cjs'); // @flight-only
app.setName(name);
const appId=performanceOnly?'Meridian.Performance.Desktop':'Meridian.FlightInstruments.Desktop';
if(!linux)app.setAppUserModelId(appId);
const autoStart=require('./auto-start.cjs').createAutoStart(app,process,appId);
let profile=path.join(app.getPath('appData'),productName);
if(!performanceOnly)profile=require('./profile.cjs').profileLocation(app.getPath('appData')); // @flight-only
fs.mkdirSync(profile,{recursive:true});
app.setPath('userData',profile);
const logFile=path.join(profile,'monitor.log'),cfgFile=path.join(profile,'display.json');
const secretFile=path.join(profile,'telemetry-auth.bin'); // @flight-only
const {RememberedDisplay}=require('./remembered-display.cjs');
const remembered=new RememberedDisplay(path.join(profile,'mobile-display.json'));
let restoreTimer,retireTimer,expiredInvite=false;
function log(text){
 try{
  if(fs.existsSync(logFile)&&fs.statSync(logFile).size>1024*1024)fs.renameSync(logFile,logFile+'.old');
  fs.appendFileSync(logFile,new Date().toISOString()+'  '+text+'\n')
 }catch{}
}
const arg=(argv,k)=>argv.includes('--'+k);
// The Windows login entry uses BOTH flags. Only a manual request opens setup.
const atLogin=arg(process.argv,'meridian-login');
const manualLaunch=!atLogin&&arg(process.argv,'meridian-launcher');
let preferred='auto',steady=false,desktop=true,mobile=false,lastPaired=false;
let adapter='',choices=[],pairWindow,bridge,lanError='',epoch=0,closeTimer,expiryTimer,standbyTimer,minimized=false;
let fleet=!performanceOnly&&arg(process.argv,'fleet'),horizon=!performanceOnly&&arg(process.argv,'horizon');
let tour=!performanceOnly&&arg(process.argv,'tour');
const {createRates,frameStatus}=require('./rates.cjs');
let rateFactory=createRates;
if(!performanceOnly)rateFactory=require('./flight-rates.cjs').createRates; // @flight-only
const rates=rateFactory(),phoneRates=rateFactory();
const routes=require('./outputs.cjs');
let lastPhone=null;
const localRoute=()=>({suite,pin});
const split=()=>!performanceOnly&&saved.independent===true;
const mobileKey=()=>routes.valid(saved.mobileMode)?saved.mobileMode:'sc';
const phoneRoute=()=>split()?routes.unpack(mobileKey()):localRoute();
const demand=()=>routes.demand(localVisible(),bridge?.active,localRoute(),phoneRoute());
// @flight
const routeDisplay=require('./telemetry/route-display.cjs').routeDisplay();
let resumeTimer;
function stopGrace(){clearTimeout(resumeTimer);resumeTimer=null}
function pauseForPhone(){
 if(!link||demo||!mobile||bridge?.active||!routes.flight(phoneRoute())||!routeDisplay.active)return false;
 if(!resumeTimer)resumeTimer=setTimeout(()=>{stopGrace();routeDisplay.reset();sync()},30000);
 return true
}
const statusFor=r=>demo?'demo':routes.flight(r)?linkKind:'idle';
function statuses(){
 send('telemetry-status',{kind:statusFor(localRoute())});
 bridge?.send('status',{kind:statusFor(phoneRoute())})
}
// @endflight
function applyRoutes(){
 lastPhone=lastSample=null;
 send('control',{visible:localVisible(),steady});
 bridge?.send('suite',phoneRoute());
 statuses() // @flight-only
}

const mode=()=>performanceOnly?{suite,pin,study,demo,steady}:({...phoneRoute(),study,demo,highlights,tour,fleet,horizon,review:review?.snapshot(),steady,kind:statusFor(phoneRoute())});
let saved={};
try{
 const data=JSON.parse(fs.readFileSync(cfgFile,'utf8'));
 if(data&&typeof data==='object'&&!Array.isArray(data))saved=data
}catch{}
let suite=performanceOnly?'system':['auto','sc','system'].includes(saved.fullMode)?saved.fullMode:'auto';
let pin=saved.fullPin===true;
const studyArg=argv=>performanceOnly?(arg(argv,'demo')?'system':''):arg(argv,'full-demo')?'full':arg(argv,'system-demo')?'system':'';
let study=studyArg(process.argv);
function temporary(argv){
 if(performanceOnly){if(arg(argv,'system'))pin=arg(argv,'pin');return}
 // @flight
 if(arg(argv,'full')){suite='auto';pin=false}
 else if(arg(argv,'system')){suite='system';pin=arg(argv,'pin')}
 else if(arg(argv,'flight-only')){suite='sc';pin=false}
 // @endflight
}
temporary(process.argv);
const isSystemPage=id=>['clock','performance','cpu','gpu','ram','combined'].includes(id);
function changeRoute(changes){
 persist(changes);
 if(demo)chooseMode(false,windowOnly);
 applyRoutes();sync()
}
function setSuite(value,pinned){
 if(performanceOnly&&value!=='system')return;
 suite=value;pin=pinned;
 changeRoute({fullMode:suite,fullPin:pin})
}
if(typeof saved.target==='string')preferred=saved.target;
steady=saved.steady===true;desktop=saved.desktop!==false;mobile=saved.mobile===true;
if(typeof saved.adapter==='string')adapter=saved.adapter;
const trayLanguage=()=>saved.trayLanguage==='zh-CN'?'zh-CN':'en';
function persist(changes={target:preferred,steady,desktop,mobile,adapter}){
 saved={...saved,...changes};
 try{fs.writeFileSync(cfgFile,JSON.stringify(saved))}catch{log('Display settings could not be saved')}
}
// Display choices are independent. Never forward a desktop palette to the phone.
const desktopTheme=()=>saved.desktopTheme==='light'?'light':'dark';
const windowPaper=()=>desktopTheme()==='light'?'#EFF1F5':'#090B0D';
function themeItem(value,label){
 return {label,type:'radio',checked:desktopTheme()===value,click:()=>{
   if(desktopTheme()===value)return;
   persist({desktopTheme:value});
   if(alive(win))win.setBackgroundColor(windowPaper());
   send('control',{visible:localVisible(),steady});
   pushPair();updateTray()
 }}
}
function languageItem(value,label){
 return {label,type:'radio',checked:trayLanguage()===value,click:()=>{
   if(trayLanguage()===value)return;
   // Keep temporary --mobile-only, --desktop-only and demo overrides out of the profile.
   persist({trayLanguage:value});pushPair();updateTray()
 }}
}
function selectOutputs(argv){
 if(arg(argv,'mobile-only')){desktop=false;mobile=true}
 else if(arg(argv,'desktop-only')){desktop=true;mobile=false}
 else if(arg(argv,'demo')||arg(argv,'windowed')||arg(argv,'screen'))desktop=true;
}
selectOutputs(process.argv);
let highlights=!performanceOnly&&arg(process.argv,'highlights');
let demo=arg(process.argv,'demo'),windowOnly=arg(process.argv,'windowed')||(demo&&!arg(process.argv,'screen'));
let win,settings,tray,hardware,link,screenTimer,closing=false,hidden=false;
let target=null,scene='clock',lastSample=null,latest=null,loaded=false,layoutSig='';
let linkKind='idle',lastKind='',lastLine='';
let review=null;
// Count exits in a sliding window. A long session should not exhaust a lifetime budget.
let rendererExits=[];
// @flight
function selectReview(enabled){
 review?.close();review=null;
 if(!enabled)return;
 const {BoardingReview}=require('./boarding-review.cjs');
 review=new BoardingReview(cue=>{
   if(closing||!review)return;
   if(localVisible()&&loaded)showReview(cue);
   if(bridge?.active)bridge.send('review',cue)
 })
}
selectReview(demo&&arg(process.argv,'random-boarding'));
function showReview(cue){
 if(!target&&alive(win))win.setTitle?.(name+'   /   DEMO   ·   '+cue.position+' of '+cue.count+'   ·   '+cue.maker+' '+cue.model+
   '   /   '+cue.style+(cue.held?'   ·   HOLD':'')+'      ← →   Ship     Space   Hold     V   Layout     R   Replay');
 send('control',{visible:localVisible(),steady,review:cue})
}
function reviewMenu(text){
 const action=(label,op)=>({label,click:()=>review?.command(op)});
 const makers=new Map();
 require('./boarding-review.cjs').roster.forEach(({maker,model},id)=>{
   if(!makers.has(maker))makers.set(maker,[]);
   makers.get(maker).push({label:model,click:()=>review?.command('pick',id)})
 });
 return {label:text.controls,submenu:[
    action(text.hold,'hold'),action(text.prev,'prev'),action(text.next,'next'),
    action(text.swap,'swap'),action(text.replay,'replay'),{type:'separator'},
    {label:text.pick,submenu:[...makers].map(([label,submenu])=>({label,submenu}))}
 ]}
}
const reviewKeys=new Map([['Space','hold'],['ArrowLeft','prev'],['ArrowRight','next'],['KeyV','swap'],['KeyR','replay']]);
function reviewKeyboard(w,e,key){
 if(!review||!demo||w!==win||target||key.type!=='keyDown'||key.control||key.meta||key.alt)return;
 const action=reviewKeys.get(key.code);
 if(!action)return;
 e.preventDefault();if(!key.isAutoRepeat)review.command(action)
}
// @endflight
function alive(w){return !!w&&!w.isDestroyed()}
function send(topic,value){
 if(!desktop||((hidden||minimized)&&topic!=='control'))return;
 if(loaded&&alive(win)&&!win.webContents.isDestroyed())win.webContents.send(topic,topic==='control'?{...value,suite,pin,outputPixels:target?.outputPixels,renderQuality:saved.renderQuality||"balanced",theme:desktopTheme()}:value)
}
// @flight
// Reconnect and restore replay recent hardware before the next sampler tick.
// Remove only SC counters from those snapshots. Keep native presents and sensors.
function resetCachedRates(meter,s){
 meter.reset();
 if(!s||(s.frameSource!=='SC'&&s.serverFps==null))return s;
 const local=s.frameSource==='SC'?{...s,frameSource:null,gameFps:null,frameMs:null,lowFps:null}:s;
 return meter.merge(local,null)
}
function publish(kind){
 linkKind=kind;
 if(kind!=='connected'){
  latest=null;
  lastSample=resetCachedRates(rates,lastSample);
  lastPhone=resetCachedRates(phoneRates,lastPhone)
 }
 statuses();
 if(!['connecting','idle'].includes(kind)&&kind!==lastKind){log('link '+kind);lastKind=kind}
 updateTray()
}
function secret(){
 try{
  if(fs.existsSync(secretFile)&&storageReady(safeStorage))return safeStorage.decryptString(fs.readFileSync(secretFile)).trim()
 }catch{log('Cannot load local encrypted telemetry setting.')}
 return ''
}
function connectionState(){
 const savedKey=fs.existsSync(secretFile);
 const configured=savedKey&&(!linux||!!secret());
 return {configured,locked:savedKey&&!configured}
}
// @endflight
function localVisible(){return desktop&&!hidden&&!minimized&&alive(win)}
function needed(){return !closing&&(localVisible()||!!bridge?.active)}
const sensorManager=require('./sensor-manager.cjs').create({
  log,login:atLogin,needed:()=>!closing&&!demo&&hardware?.full===true&&demand().sensors,changed:()=>{if(!closing&&tray)updateTray()}
});
function monitorHardware(){
 if(!hardware)return;
 const useClock=(localVisible()&&isSystemPage(scene))||(bridge?.active&&bridge.idle);
 if(!closing&&!review&&useClock&&!study){
    const full=!demo&&routes.demand(localVisible()&&isSystemPage(scene),bridge?.active&&bridge.idle,localRoute(),phoneRoute()).sensors;
    hardware.start(full);
    if(full&&process.platform==='win32')sensorManager.ensure()
 }
 else {hardware.stop();lastPhone=null;if(lastSample){lastSample=null;updateTray()}}
}
function sync(){
 if(closing)return;
 // Update the open settings panel on session changes only. No connection
 // details leave the main process and unsaved settings stay in the renderer.
 const paired=!!bridge?.active;
 if(paired!==lastPaired){
  lastPaired=paired;panelSend('meridian-paired',paired)
 }
 // @flight
 review?.visible(!!((localVisible()&&loaded)||bridge?.active));
 const waiting=(!needed()||!demand().full)&&pauseForPhone();
 if(!waiting)stopGrace();
 if(!waiting&&(!needed()||demo||!demand().link)){
  routeDisplay.reset();
  if(link){link.stop();link=null}
  const state=demo?'demo':'idle';
  if(latest||linkKind!==state)publish(state)
 }else if(!link)restartLink();
 // @endflight
 monitorHardware();updateTray()
}
function desktopVisible(value){
 desktop=!!value;minimized=hidden=false;
 if(desktop){if(!alive(win))place(true);else show()}
 else{
  loaded=false;target=null;layoutSig='';scene='clock';
  const old=win;win=null;if(alive(old))old.destroy()
 }
 sync()
}
function visibility(){
 const show=localVisible();
 send('control',{visible:show,steady});
 if(show){
  // @flight
  if(review&&loaded)showReview(review.snapshot());
  send('telemetry-status',{kind:statusFor(localRoute())});
  if(latest&&!latest.ratesOnly&&routes.flight(localRoute())&&!demo&&Date.now()-latest.timestamp<500)send('telemetry',latest);
  // @endflight
  if(lastSample&&Date.now()-lastSample.at<650)send('hardware',lastSample)
 }
 sync()
}
function waitForResume(){
 clearTimeout(standbyTimer);
 if(!bridge?.session||bridge.active||!Number.isFinite(bridge.session.until))return;
 standbyTimer=setTimeout(()=>{
  if(!bridge||bridge.active)return;
  if(bridge.session?.until>Date.now()){waitForResume();return}
  bridge.session=null;
  if(!bridge.ticket()&&!remembered.saved&&!alive(pairWindow))bridge.stop();
  pushPair();sync()
 },Math.max(5,bridge.session.until-Date.now()+5));
 standbyTimer.unref()
}
function waitForExpiry(){
 clearTimeout(retireTimer);
 const row=remembered.saved;
 if(!row)return;
 // setTimeout has a signed 32-bit range.
 retireTimer=setTimeout(()=>{
  if(remembered.saved){waitForExpiry();return}
  if(!bridge)return;
  bridge.send('remembered',false);
  if(!bridge.session&&!bridge.ticket()&&!alive(pairWindow))bridge.stop();
  pushPair();updateTray()
 },Math.min(86400000,Math.max(1,row.until-Date.now()+5)));
 retireTimer.unref()
}
function mobileEvent(reason){
 if(closing)return;
 if(reason==='error')lanError='Connection closed. Refresh the network list.';
 if(reason==='idle')waitForResume();
 if(reason==='leave'&&!bridge.ticket()&&!alive(pairWindow))bridge.stop();
 if(['trust','leave','paired'].includes(reason))waitForExpiry();
 if(reason==='paired')expiredInvite=false;
 if(reason==='paired'||reason==='resumed'){
  clearTimeout(standbyTimer);
  if(reason==='paired')clearTimeout(expiryTimer);
  if(alive(pairWindow)&&!bridge.ticket()){
   clearTimeout(closeTimer);
   closeTimer=setTimeout(()=>{if(bridge?.active&&!bridge.ticket()&&alive(pairWindow))pairWindow.close()},2450)
  }
  if(latest&&!latest.ratesOnly&&routes.flight(phoneRoute())&&!demo&&Date.now()-latest.timestamp<500)bridge.frame(latest); // @flight-only
  if(lastPhone&&Date.now()-lastPhone.at<650)bridge.sample(lastPhone)
 }
 if(reason==='scene'){monitorHardware();return}
 sync();pushPair()
}
function clearPair(){
 clearTimeout(restoreTimer);clearTimeout(retireTimer);expiredInvite=false;
 clearTimeout(expiryTimer);clearTimeout(closeTimer);clearTimeout(standbyTimer);
 epoch++;bridge?.stop();bridge=null;
 if(alive(pairWindow))pairWindow.destroy();pairWindow=null;lanError='';sync()
}
function issueCode(){
 clearTimeout(closeTimer);clearTimeout(expiryTimer);
 expiredInvite=false;
 const pin=bridge?.invite();
 if(!pin)return;
 expiryTimer=setTimeout(()=>{
  if(bridge?.pin!==pin)return;
  bridge.pin=null;expiredInvite=true;
  pushPair();updateTray()
 },Math.max(0,pin.until-Date.now())+20);expiryTimer.unref()
}
// A login with a previously trusted display does not create a fresh invitation.
// Give Wi-Fi time to come up and never silently move the listener to another adapter.
function startPhone(quiet){
 if(remembered.saved)bindPhone('',false,1,quiet);
 else if(!quiet)pair()
}
async function bindPhone(value,force=false,restore=0,quiet=false){
 const {MobileHost,networks}=require('./mobile-host.cjs');
 const id=++epoch;lanError='';clearTimeout(restoreTimer);
 choices=networks();
 const row=remembered.saved;
 const previous=row&&choices.find(x=>x.address===row.address&&x.name===row.adapter);
 const current=choices.find(x=>x.address===value)||previous||choices.find(x=>x.name===adapter)||choices[0];
 if(restore&&!previous){
  if(restore<9&&row){
   restoreTimer=setTimeout(()=>{if(id===epoch&&mobile&&!closing)bindPhone('',false,restore+1,quiet)},4000);
   restoreTimer.unref()
  }else if(!quiet)pair();
  return
 }
 clearTimeout(expiryTimer);clearTimeout(standbyTimer);clearTimeout(closeTimer);
 if(!bridge)bridge=new MobileHost({change:mobileEvent,state:mode,remembered});
 if(!current){bridge.stop();lanError='network';sync();pushPair();return}
 if(!bridge.listening||bridge.net.address!==current.address||bridge.net.netmask!==current.netmask){
  const promise=bridge.open(current,current===previous?row.port:42880);sync();
  try{if(!await promise||id!==epoch)return}
  catch{if(id===epoch){lanError='bind';sync();if(restore&&!quiet)pair();else pushPair()}return}
 }
 if(!mobile||id!==epoch||closing)return;
 const same=!!previous&&previous===current&&bridge.port===row.port;
 if(restore&&!same){
  // Never leave a listener on an unexpected port or offer a new code at login.
  if(quiet){bridge.stop();sync()}else pair();
  return
 }
 if(!restore&&alive(pairWindow)&&(force||(!bridge.active&&!same)))issueCode();
 else{bridge.pin=null;expiredInvite=false}
 waitForResume();waitForExpiry();
 pushPair();updateTray()
}
function pushPair(){
 if(!alive(pairWindow)||pairWindow.webContents.isDestroyed())return;
 const ticket=bridge?.ticket();
 pairWindow.webContents.send('pair-state',{
  choices:choices.map(({address,name})=>({address,name})),current:bridge?.net?.address,
  address:bridge?.origin||'',active:!!bridge?.active,known:!!bridge?.session,
  theme:desktopTheme(),lang:trayLanguage(),remembered:!!remembered.saved,expired:expiredInvite,
  digits:ticket?.tries?ticket.digits:'',locked:ticket?.tries===0,
  expires:ticket?.until,modules:ticket?.modules,error:lanError,steady,demo
 })
}
function pair(){
 if(closing||!mobile)return;
 clearTimeout(restoreTimer);
 if(alive(pairWindow)){
  if(pairWindow.isMinimized())pairWindow.restore();
  pairWindow.show();pairWindow.focus();
  if(!bridge?.ticket()&&!bridge?.active)bindPhone();
  else pushPair();
  return
 }
 const area=screen.getPrimaryDisplay().workArea;
 const w=new BrowserWindow({frame:false,width:Math.min(area.width-18,856),height:Math.min(area.height-45,526),useContentSize:true,
  show:false,title:name+'  /  Mobile device',resizable:false,maximizable:false,autoHideMenuBar:true,backgroundColor:windowPaper(),
  icon:windowIcon,webPreferences:{...webPreferences('pair-preload.cjs'),backgroundThrottling:true}});
 pairWindow=w;secureWindow(w);
 w.on('closed',()=>{
  if(pairWindow!==w)return;
  pairWindow=null;clearTimeout(expiryTimer);clearTimeout(closeTimer);epoch++;
  expiredInvite=false;
  if(bridge){bridge.pin=null;if(!bridge.session&&!remembered.saved)bridge.stop();else waitForExpiry()}
  sync()
 });
 w.loadFile(path.join(ui,'pair.html')).then(()=>{
  if(w!==pairWindow||!alive(w))return;
  pushPair();w.show();w.focus();bindPhone(bridge?.net?.address)
 }).catch(()=>{if(w===pairWindow){w.destroy();dialog.showErrorBox(name,linux?'Pairing files missing. Check the source checkout.':'Cannot open pairing. Extract the entire ZIP first.')}})
}
function setPhone(value){
 mobile=value;
 if(mobile)pair();else clearPair();
 updateTray()
}
// @flight
function restartLink(){
 stopGrace();routeDisplay.reset();
 if(link){link.stop();link=null}
 latest=null;
 if(demo||!needed()||!demand().link){publish(demo?'demo':'idle');return}
 publish('idle');
 const {LiveService}=require('./telemetry/live-service.cjs');
 link=new LiveService({
   address:'127.0.0.1:2942',protoDir:path.join(__dirname,'telemetry','proto'),password:secret(),
   onFrame:sample=>{
   if(resumeTimer&&!demand().full){
    routeDisplay.stamp(sample);
    if(!routeDisplay.active){stopGrace();sync()}
    if(!demand().link)return
   }
   if(!demand().full){
     const {source,timestamp,context,telemetry}=sample;
     latest={source,timestamp,context:{game:context?.game,epoch:context?.epoch,menuOpen:context?.menuOpen},
       telemetry:{fps:telemetry?.fps,serverFps:telemetry?.serverFps,frameTime:telemetry?.frameTime},ratesOnly:true};return
   }
   const model=routeDisplay.stamp(stampBoarding(sample));latest=model;
   if(routes.flight(localRoute()))send('telemetry',model);
   if(routes.flight(phoneRoute()))bridge?.frame(model)},
   onStatus:s=>{if(s.kind!=='connected')routeDisplay.reset();publish(s.kind)},
   log:{error:msg=>{const code=String(msg).split(':')[0];if(code!==lastLine){log('service '+code.slice(0,70));lastLine=code}}}
 });
 link.start()
}
// @endflight
function setTarget(value){
 windowOnly=false;preferred=value;
 persist();
 hidden=minimized=false;place(true);sync()
}
function show(){
 if(!desktop){
  if(mobile)pair();else{desktopVisible(true);persist()}
  return
 }
 hidden=minimized=false;
 if(!alive(win)){place(true);sync();return}
 if(target){win.showInactive()}else{if(win.isMinimized())win.restore();win.show();win.focus()}
 visibility()
}
function chooseMode(isDemo,asWindow,short=false,quick=false,ships=false,skies=false,random=false,studyName=''){
 study=isDemo?(performanceOnly?'system':studyName):'';
 // @flight
 selectReview(isDemo&&random);
 horizon=isDemo&&skies;
 fleet=isDemo&&ships;
 tour=isDemo&&quick;
 highlights=isDemo&&short;
 // @endflight
 const changed=demo!==isDemo;
 demo=isDemo;windowOnly=asWindow;hidden=false;minimized=false;
 if(changed){latest=null;scene='clock';loaded=false}
 if(desktop)place(true);else if(alive(win))desktopVisible(false);
 if(bridge?.active)bridge.send('mode',performanceOnly?{demo}:{demo,highlights,tour,fleet,horizon});
 if(changed)restartLink(); // @flight-only
 sync();pushPair()
}
function startupMenu(zh){
 const state=autoStart.read();
 const blocked=state==='blocked';
 return {type:'checkbox',checked:state==='on',enabled:state!=='unavailable',
   label:(zh?'开机自启动':'Start with Windows')+(blocked?(zh?'（Windows 已禁用）':' (disabled in Windows)'):''),
   click:()=>{
     const ok=autoStart.change(state!=='on');
     if(!ok)dialog.showErrorBox('MERIDIAN',zh?'无法更改开机自启动，请检查 Windows 启动应用设置。':'Could not update startup. Check Startup apps in Windows Settings.');
     panelSend('meridian-login-state',autoStart.read(true));
     updateTray()
   }}
}
function cpuMenu(zh,text){
 if(demo||process.platform!=='win32')return [{label:lastSample.cpuSensorOk?
  (Number.isFinite(lastSample.cpuTempC)&&(linux||Number.isFinite(lastSample.cpuPowerW))?text.cpuConnected:text.cpuPartial):
  text.cpuUnavailable,enabled:false}];
 const complete=lastSample.cpuTempC>0&&lastSample.cpuPowerW>0;
 const reason=sensorManager.message(trayLanguage());
 const retry=sensorManager.canRetry&&(!complete||!!reason);
 const status=reason||(complete?text.cpuConnected:
  lastSample.cpuTempC>0||lastSample.cpuPowerW>0?text.cpuPartial:(zh?'CPU · 暂无读数':'CPU · No readings'));
 const action=['busy','shared'].includes(sensorManager.state)?(zh?' · 重新检测…':' · Check again…'):(zh?' · 重启 SensorBridge…':' · Restart SensorBridge…');
 return [{label:retry?status+action:status,
  enabled:retry,click:()=>sensorManager.retry()}]
}
function updateTray(){
 if(!tray||closing)return;
 if(firstRun){
  const cn=defaultLanguage()==='zh-CN';
  tray.setToolTip(name);
  tray.setContextMenu(Menu.buildFromTemplate([{label:cn?'启动设置…':'Setup…',click:ensurePanel},{type:'separator'},{label:cn?'退出':'Quit',click:()=>app.quit()}]));
  return
 }
 const primary=screen.getPrimaryDisplay();
 const opts=outputs.all().filter(d=>d.id!==primary.id);
 const text=trayLabels[trayLanguage()];
 const active=needed(),idle=localVisible()?scene==='clock':bridge?.idle;
 const state=!active?'paused':demo?'demo':idle?'standby':'live';
 const subtitle=labels=>{
   if(!active)return mobile?labels.waiting:labels.outputPaused;
   if(demo)return labels.status.demo;
   if(performanceOnly)return labels.local;
   // @flight
   return !demand().link?(trayLanguage()==='zh-CN'?'性能监控 · 飞行遥测已暂停':'System · flight telemetry paused'):labels.status[linkKind]||labels.check;
   // @endflight
 };
 const where=!desktop?text.desktopOff:target?physical(target).join(' × '):text.window;
 const zh=trayLanguage()==='zh-CN';
 const choicesFor=phone=>{
  const r=phone?phoneRoute():localRoute();
  const route=(label,value,lock=false)=>({label,checked:!demo&&r.suite===value&&r.pin===lock,type:'radio',
   click:()=>phone?changeRoute({mobileMode:routes.key({suite:value,pin:lock})}):setSuite(value,lock)});
  return [
    // @flight
    route(zh?'自动 · 星际公民优先':'Auto · Star Citizen first','auto'),
    route(zh?'仅星际公民':'Star Citizen only','sc'),
    // @endflight
    route(zh?'仅性能 · 自动待机':'System · automatic standby','system'),
    route(zh?'常驻性能仪表 · 含 SC 服务器帧率':'Performance + SC server FPS','auto',true), // @flight-only
    route(zh?'仅性能 · 常驻仪表':'System · pin dashboard','system',true),
  ]
 };
 const entries=[
  {label:name+'   /   '+text[state]+'   ·   '+where,enabled:false},
  {label:subtitle(text),enabled:false},
  {type:'separator'},
  {label:zh?'仪表设置…':'Dashboard settings…',click:ensurePanel},
  ...(linux?[]:[startupMenu(zh)]),
  {type:'separator'},
  {label:text.desktop,type:'checkbox',checked:desktop,click:()=>{desktopVisible(!desktop);persist()}},
  {label:text.phone+(bridge?.active?text.connected:''),type:'checkbox',checked:mobile,click:()=>{setPhone(!mobile);persist()}},
  {label:bridge?.active||remembered.saved?text.manage:text.connect,click:()=>{setPhone(true);persist()}},
  {type:'separator'},
  {label:hidden?text.show:text.locate,enabled:desktop,click:show},
  {label:text.hide,enabled:desktop&&!hidden,click:()=>{if(alive(win)){hidden=true;win.hide();visibility()}}},
  {label:text.location,enabled:desktop,submenu:[
    {label:text.auto,type:'radio',checked:!windowOnly&&preferred==='auto',click:()=>setTarget('auto')},
    {label:text.windowed,type:'radio',checked:windowOnly||preferred==='window',click:()=>setTarget('window')},
    ...opts.map((d,i)=>({label:text.display+' '+(d.number||i+1)+(text.sides[d.side]||'')+'    '+physical(d).join(' × ')+'    '+String(d.label||'').slice(0,40),
       type:'radio',checked:!windowOnly&&preferred===displayKey(d),click:()=>setTarget(displayKey(d))}))
  ]},
  {label:zh?'仪表模式':'Dashboard',submenu:[
    // @flight
    {label:zh?'独立显示':'Independent displays',type:'checkbox',checked:split(),click:()=>changeRoute({independent:!split()})},
    {type:'separator'},
    // @endflight
    ...(split()?[{label:zh?'桌面端':'Desktop',submenu:choicesFor(false)},{label:zh?'移动端':'Mobile',submenu:choicesFor(true)}]:choicesFor(false)),
    // @flight
    {type:'separator'},
    {label:zh?'完整演示 · 性能 → 星际公民':'Full demo · System → Star Citizen',click:()=>chooseMode(true,windowOnly,false,false,false,false,false,'full')},
    {label:zh?'循环演示 · 性能':'Loop system demo',click:()=>chooseMode(true,windowOnly,false,false,false,false,false,'system')}
    // @endflight
  ]},
  ...(!demo&&demand().sensors?[{label:(zh?'帧率来源   ·   ':'Frame source   ·   ')+frameStatus(localVisible()&&suite!=='sc'?lastSample:lastPhone,zh),enabled:false}]:[]),
  {label:text.theme,submenu:[themeItem('dark',text.dark),themeItem('light',text.light)]},
  {label:'Language / 语言',submenu:[languageItem('en','English'),languageItem('zh-CN','简体中文')]},
  {type:'separator'},
  {label:text.steady,type:'checkbox',checked:steady,click:()=>{steady=!steady;persist();send('control',{visible:localVisible(),steady});bridge?.send('steady',steady);pushPair();updateTray()}},
  // @flight
  {label:text.passphrase,enabled:!demo,click:configure},
  {label:zh?'量子抵达动画诊断…':'Arrival animation diagnostics…',click:showPlayback},
  {label:text.reconnect,enabled:!demo&&needed(),click:restartLink},
  {label:text.random,click:()=>chooseMode(true,windowOnly,false,false,false,false,true)},
  ...(review?[reviewMenu(text)]:[]),
  {label:text.horizon,click:()=>chooseMode(true,windowOnly,false,false,false,true)},
  {label:text.fleet,click:()=>chooseMode(true,windowOnly,false,false,true)},
  {label:text.tour,click:()=>chooseMode(true,windowOnly,false,true)},
  {label:text.highlights,click:()=>chooseMode(true,windowOnly,true)},
  // @endflight
  {label:demo?text.returnLive:performanceOnly?text.systemDemo:text.play,click:()=>chooseMode(!demo,demo?false:windowOnly)},
  ...((lastSample&&(demo||demand().sensors))?cpuMenu(zh,text):[]),
  {label:text.log,click:()=>shell.openPath(profile)},
  {type:'separator'},
  {label:text.quit,click:()=>app.quit()}
 ];
 // Language selection applies strictly to the context menu and its submenus.
 tray.setToolTip(name+'  /  '+trayLabels.en[state]+'  ·  '+subtitle(trayLabels.en));
 tray.setContextMenu(Menu.buildFromTemplate(entries))
}
// Only the top-level document can act on its own window. A physical
// dashboard has no desktop controls, even during display changes.
function windowCommand(e,action){
 if(closing||!e.senderFrame||e.senderFrame.parent!==null||e.senderFrame!==e.sender.mainFrame)return;
 const w=[panel,settings,pairWindow,win].find(v=>alive(v)&&v.webContents===e.sender);
 if(!w||(w===win&&target))return;
 if(action==='close')w.close();
 else if(action==='minimize')w.minimize();
 else if(action==='maximize'&&(w===panel||w===win)){
  if(w.isMaximized())w.unmaximize();else w.maximize()
 }
}
// A Windows non-client drag can look like a document mouseleave. Only the
// windowed dashboard can ask, and it never receives global cursor coordinates.
const movingTitles=new WeakSet();
function titleHovered(e){
 if(closing||target||!alive(win)||e.sender!==win.webContents||!e.senderFrame||
    e.senderFrame!==win.webContents.mainFrame||!win.isVisible()||win.isMinimized())return false;
 if(movingTitles.has(win))return true;
 // Both the bounds and cursor use screen DIPs, including on mixed-DPI desktops.
 const p=screen.getCursorScreenPoint(),b=win.getContentBounds();
 return p.x>=b.x&&p.x<b.x+b.width&&p.y>=b.y&&p.y<b.y+Math.min(b.height,44*win.webContents.getZoomFactor())
}
function secureWindow(w){
 if(w===panel||w===win&&!target){
  const notify=()=>{
   if(alive(w)&&!w.webContents.isDestroyed())w.webContents.send('meridian-window-state',w.isMaximized())
  };
  w.on('maximize',notify);w.on('unmaximize',notify);
  w.webContents.on('did-finish-load',notify)
 }
 w.setMenu(null);
 w.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 w.webContents.on('will-navigate',e=>e.preventDefault());
 w.webContents.on('preload-error',()=>log('preload failed'));
}
function webPreferences(preload){
 return {preload:path.join(__dirname,preload),contextIsolation:true,nodeIntegration:false,sandbox:true,spellcheck:false,backgroundThrottling:false,devTools:false};
}
function place(force=false){
 if(closing||!desktop)return;
 const primary=screen.getPrimaryDisplay();
 const next=pick(outputs.all(),primary,windowOnly?'window':preferred);
 const bounds=layout(next,primary);
 const signature=JSON.stringify([demo,next?.id,primary.id,bounds,next?.scaleFactor]);
 if(!force&&layoutSig===signature&&alive(win)){if(!hidden&&!minimized&&!win.isVisible())win.showInactive();updateTray();return}
 layoutSig=signature;target=next;loaded=false;
 const old=win;win=null;if(alive(old))old.destroy();
 const normal=!target;
 scene='clock';monitorHardware();
 const w=new BrowserWindow({...bounds,useContentSize:true,show:false,backgroundColor:windowPaper(),
   // Linux window managers only size and place a managed, resizable window
   // for fullscreen. It is still shown inactive and ignores the mouse.
   frame:false,focusable:normal||linux,skipTaskbar:!normal,fullscreenable:!normal,thickFrame:normal,autoHideMenuBar:true,
   maximizable:normal,minimizable:normal,resizable:normal||linux,
   icon:windowIcon,title:name+(demo?' DEMO':' LIVE'),
   webPreferences:{...webPreferences('preload.cjs'),additionalArguments:['--meridian-theme='+desktopTheme(),...(normal?['--meridian-windowed','--meridian-lang='+trayLanguage()]:[])]}});
 win=w;minimized=false;secureWindow(w);
 if(normal){
   w.on('will-move',()=>movingTitles.add(w));
   for(const event of ['moved','blur','hide','minimize'])w.on(event,()=>movingTitles.delete(w))
 }
 if(review&&normal)w.webContents.on('before-input-event',(e,k)=>reviewKeyboard(w,e,k)); // @flight-only
 w.on('minimize',()=>{if(w===win){minimized=true;visibility()}});
 w.on('restore',()=>{if(w===win){minimized=false;visibility()}});
 w.on('closed',()=>{if(w===win){win=null;loaded=false;if(!closing){if(mobile)desktopVisible(false);else app.quit()}}});
 let recovering=false;
 w.webContents.on('render-process-gone',(_e,detail)=>{
   if(closing||w!==win||recovering||detail.reason==='clean-exit')return;
   recovering=true;
   loaded=false; // Do not queue telemetry or gallery events for a lost renderer.
   const now=performance.now();
   rendererExits=rendererExits.filter(t=>now-t<60000);
   rendererExits.push(now);
   log('renderer stopped '+detail.reason+' / '+detail.exitCode+' / '+rendererExits.length+' in 60s');
   review?.visible(!!bridge?.active);
   if(rendererExits.length<=2){
     setTimeout(()=>{if(!closing&&desktop&&w===win)place(true)},750);
   }else{
     const zh=trayLanguage()==='zh-CN';
     const message=zh?'桌面仪表在一分钟内多次退出。请检查本地日志，再从托盘重新开启桌面副屏。':
       'The dashboard stopped repeatedly in one minute. Check the local log and enable Desktop display again from the tray.';
     // Keep a paired phone running. Do not persist a temporary recovery decision.
     desktopVisible(false);
     dialog.showErrorBox(name,message)
   }
 });
 let options=demo?{hash:'system'}:{};
 // @flight
 options=review?{hash:'random-boarding'}:demo&&study?{hash:study}:demo&&horizon?{hash:'horizon'}:
   demo&&fleet?{hash:'fleet'}:demo&&tour?{hash:'tour'}:demo&&highlights?{hash:'highlights'}:{};
 // @endflight
 lastPlayback='idle';sendPlayback(); // @flight-only
 w.loadFile(path.join(ui,demo?'demo.html':'index.html'),options).then(()=>{
   if(closing||recovering||w!==win||!alive(w))return;
   loaded=true;
   send('telemetry-status',{kind:statusFor(localRoute())}); // @flight-only
   if(lastSample&&Date.now()-lastSample.at<650)send('hardware',lastSample);
   if(latest&&!latest.ratesOnly&&routes.flight(localRoute())&&!demo&&Date.now()-latest.timestamp<500)send('telemetry',latest); // @flight-only
   if(target){
     // On Windows, DWM can inset or enlarge a frameless window. Keep thickFrame off for the native display. Place it on
     // the secondary display in DIPs before entering native fullscreen.
     w.setBounds(bounds);
     // On X11, mapping a fullscreen window takes focus from the game. Map it first.
     if(linux&&!hidden)w.showInactive();
     w.setFullScreen(true);
     w.setAlwaysOnTop(true,'pop-up-menu');w.setIgnoreMouseEvents(true);
     if(!linux&&!hidden)w.showInactive()
   }else if(!hidden){
     if(review)w.show();else w.showInactive()
   }
   if(review&&!hidden)showReview(review.snapshot()); // @flight-only
   send('control',{visible:localVisible(),steady});sync();
   log('display '+(normal?'window':physical(target).join('x'))+' / '+(demo?'demo':'monitor'));updateTray()
 }).catch(()=>{if(!closing&&!recovering&&w===win){dialog.showErrorBox(name,linux?'Dashboard files missing. Check the source checkout.':'Dashboard files missing. Extract the entire ZIP before starting.');app.quit()}})
}
// The portable entry point has its own first-run UI. Direct, legacy and demo
// launches keep using the previous dispatch rules.
const portable=require('./launch-settings.cjs');
let panel=null,firstRun=false,applying=false;
const displayOptions=()=>portable.screens(outputs.all(),screen.getPrimaryDisplay());
function defaultLanguage(){
 if(saved.trayLanguage==='zh-CN'||saved.trayLanguage==='en')return trayLanguage();
 return firstRun&&/^zh/i.test(app.getLocale?.()||'')?'zh-CN':'en'
}
function panelSend(topic,value){
 if(alive(panel)&&!panel.webContents.isDestroyed())panel.webContents.send(topic,value)
}
function ensurePanel(){
 if(closing)return;
 if(alive(panel)){
   if(panel.isMinimized())panel.restore();
   panel.show();panel.focus();return
 }
 const area=screen.getPrimaryDisplay().workArea;
 const width=Math.min(1056,Math.max(320,area.width-24)),height=Math.min(672,Math.max(326,area.height-24));
 const w=new BrowserWindow({frame:false,width,height,useContentSize:true,show:false,minWidth:Math.min(610,width),minHeight:Math.min(450,height),
  x:area.x+Math.max(0,Math.round((area.width-width)/2)),
  y:area.y+Math.max(0,Math.round((area.height-height)/2)),
  title:name,resizable:true,maximizable:true,autoHideMenuBar:true,
  icon:windowIcon,backgroundColor:windowPaper(),
  webPreferences:{...webPreferences('setup-preload.cjs'),backgroundThrottling:true}});
 panel=w;secureWindow(w);
 w.on('focus',()=>{
   if(panel===w&&!closing&&!applying){
     panelSend('meridian-login-state',autoStart.read(true));updateTray()
   }
 });
 w.on('closed',()=>{
   if(panel!==w)return;
   panel=null;
   if(firstRun&&!closing)app.quit()
 });
 const fail=()=>{
   if(closing||panel!==w)return;
   dialog.showErrorBox(name,linux?'Setup files missing. Check the source checkout.\n请检查源码目录是否完整。':'Setup could not start. Extract the entire ZIP, then retry.\n请将压缩包完整解压后重试。');
   if(alive(w))w.destroy()
 };
 w.webContents.on('render-process-gone',fail);
 w.loadFile(path.join(ui,'setup.html')).then(()=>{
   if(!closing&&alive(w)&&panel===w){w.show();w.focus()}
 }).catch(fail)
}
function savePanel(next,asDemo){
 const first=firstRun;
 // The login item belongs to Windows, not to the profile. Only an explicit
 // change from the setup form may modify it. Stage preferences first.
 const {autoStart:choice,...prefs}=next;
 const changes={...saved,...prefs};
 let loginEdit;
 const temp=cfgFile+'.setup.tmp';
 try{
  fs.writeFileSync(temp,JSON.stringify(changes),{mode:0o600});
  if(choice!==undefined){
    loginEdit=autoStart.change(choice);
    if(!loginEdit){
      try{fs.unlinkSync(temp)}catch{}
      log('Login item change could not be verified');return 'startup'
    }
  }
  fs.renameSync(temp,cfgFile)
 }catch{
  try{fs.unlinkSync(temp)}catch{}
  if(loginEdit&&!loginEdit.rollback())log('Please verify the Windows startup setting');
  log('Setup preferences not saved');return 'storage'
 }
 // A live suite change keeps both renderers. In mobile-only operation
 // there is no desktop window, which is an expected state.
 const reroute=first||demo||asDemo||desktop!==next.desktop||
    (next.desktop&&((windowOnly?'window':preferred)!==next.target||!alive(win)));
 const oldMobile=mobile;
 firstRun=false;saved=changes;
 suite=next.fullMode;pin=next.fullPin;preferred=next.target;steady=next.steady;
 desktop=next.desktop;mobile=next.mobile;
 if(!mobile&&oldMobile)clearPair();
 if(reroute){
   chooseMode(asDemo,false,false,false,false,false,false,asDemo?'full':'')
 }else if(desktop){
   win.setBackgroundColor(windowPaper());show()
 }
 applyRoutes();bridge?.send('steady',steady);
 if(mobile&&(!oldMobile||first||!bridge?.active))pair();
 if(mobile)pushPair();
 sync();updateTray();
 return 'ok'
}
async function panelRequest(event,action,value){
 if(closing||!alive(panel)||event.sender!==panel.webContents||
   !event.senderFrame||event.senderFrame.parent!==null||applying)return 'denied';
 if(action==='read')return {
   renderQuality:saved.renderQuality||'balanced',independent:split(),mobileMode:mobileKey(),first:firstRun,loginState:autoStart.read(true),lang:defaultLanguage(),theme:desktopTheme(),mode:pin&&suite!=='sc'?(suite==='auto'?'pin':'pure'):suite,
   target:preferred,desktop:desktop||!mobile,mobile,steady,displays:displayOptions(),
   ...connectionState(), // @flight-only
   linux,paired:!!bridge?.active,demo
 };
 // @flight
 if(action==='telemetry'){
   configure(value==='zh-CN'?'zh-CN':'en');return 'ok'
 }
 // @endflight
 if(action==='tools'){
   try{return (await shell.openPath(linux?profile:path.resolve(root,'..','..','..','Tools')))?'unavailable':'ok'}catch{return 'unavailable'}
 }
 if(action!=='save'&&action!=='demo')return 'denied';
 if(performanceOnly&&(value?.independent||!['system','pure'].includes(value?.mode)))return 'invalid';
 const next=portable.accepted(value,displayOptions(),preferred);
 if(!next)return 'invalid';
 applying=true;
 try{
   const answer=savePanel(next,action==='demo');
   if(answer==='ok'){
     const current=panel;
     setImmediate(()=>{if(current===panel&&alive(current))current.close()})
   }
   return answer
 }catch{log('Setup could not apply display preferences');return 'failed'}
 finally{applying=false}
}

// @flight
let playbackWindow,lastPlayback='idle';
const playbackStates=new Set(['idle','travel','confirmed','selected','drawn','complete','interrupted','hold','priority','unconfirmed']);
function sendPlayback(){
 if(alive(playbackWindow))playbackWindow.webContents.send('control',{
  playback:lastPlayback,light:desktopTheme()==='light',zh:trayLanguage()==='zh-CN'
 })
}
function showPlayback(){
 if(alive(playbackWindow)){sendPlayback();playbackWindow.show();playbackWindow.focus();return}
 const w=new BrowserWindow({width:716,height:534,minWidth:485,minHeight:388,show:false,
   title:name+' / Diagnostics',backgroundColor:'#101214',icon:windowIcon,
   webPreferences:webPreferences('preload.cjs')});
 playbackWindow=w;secureWindow(w);
 w.on('closed',()=>{if(playbackWindow===w)playbackWindow=null});
 w.loadFile(path.join(ui,'diagnostics.html')).then(()=>{
   if(alive(w)){sendPlayback();w.show()}
 }).catch(()=>{if(alive(w))w.destroy();log('diagnostics unavailable')})
}
function configure(language){
 const lang=language==='zh-CN'||language==='en'?language:trayLanguage();
 if(alive(settings)){if(settings.isMinimized())settings.restore();settings.show();settings.focus();return}
 const w=new BrowserWindow({frame:false,width:560,height:458,useContentSize:true,resizable:false,maximizable:false,show:false,
  title:name+(lang==='zh-CN'?' / 遥测设置':' / Telemetry settings'),backgroundColor:'#101214',icon:windowIcon,webPreferences:webPreferences('settings-preload.cjs')});
 settings=w;secureWindow(w);
 w.on('closed',()=>{if(settings===w)settings=null});
 w.loadFile(path.join(ui,'settings.html'),{hash:lang+(firstRun?'-start':'')}).then(()=>{if(alive(w)){w.show();w.focus()}}).catch(()=>log('settings unavailable'));
}
// @endflight
function handleSecond(args){
 if(arg(args,'meridian-login'))return;
 if(arg(args,'meridian-launcher')){ensurePanel();return}
 if(firstRun){firstRun=false;if(alive(panel))panel.close();updateTray()}
 if(arg(args,'configure')){if(demo)chooseMode(false,false);configure();return} // @flight-only
 temporary(args);selectOutputs(args);
 if(!mobile&&(bridge||pairWindow))clearPair();
 if(arg(args,'demo')){
  if(performanceOnly)chooseMode(true,!arg(args,'screen'));
  else chooseMode(true,!arg(args,'screen'),arg(args,'highlights'),arg(args,'tour'),arg(args,'fleet'),arg(args,'horizon'),arg(args,'random-boarding'),studyArg(args)); // @flight-only
 }
 else if(arg(args,'live')||arg(args,'windowed'))chooseMode(false,arg(args,'windowed'));
 else show();
 if(mobile&&(!bridge?.active||arg(args,'mobile-only')))pair()
}
if(!app.requestSingleInstanceLock())app.quit();
else{
 app.on('second-instance',(_e,args)=>{app.whenReady().then(()=>handleSecond(args))});
 app.on('before-quit',stopGrace); // @flight-only
 app.on('before-quit',()=>{closing=true;review?.close();clearTimeout(screenTimer);clearPair();link?.stop();hardware?.stop();tray?.destroy()});
 app.on('window-all-closed',()=>{}); // Both outputs can be off while the tray is alive.
 app.whenReady().then(()=>{
  ipcMain.on('meridian-window',windowCommand);
  ipcMain.handle('meridian-title-hover',titleHovered);
  ipcMain.handle('meridian-setup',panelRequest);
  ipcMain.on('pair-action',(e,action,value)=>{
   if(!mobile||!alive(pairWindow)||e.sender!==pairWindow.webContents||!e.senderFrame||e.senderFrame.parent!==null)return;
   if(action==='close')pairWindow.close();
   if(action==='stop'){setPhone(false);persist()}
   if(action==='refresh')bindPhone(bridge?.net?.address,true);
   if(action==='forget'&&bridge){
    clearTimeout(closeTimer);
    if(!bridge.forget()){lanError='storage';pushPair();return}
    clearTimeout(retireTimer);clearTimeout(standbyTimer);
    sync();bindPhone(bridge.net?.address,true)
   }
   if(action==='select'){
    const network=choices.find(n=>n.address===value);
    if(network){adapter=network.name;persist();bindPhone(value,true)}
   }
  });
  ipcMain.on('renderer-status',(e,s)=>{
    if(!alive(win)||e.sender!==win.webContents)return;
    // @flight
    if(playbackStates.has(s?.playback)){lastPlayback=s.playback;sendPlayback()}
    // @endflight
    if(typeof s?.diag==='string'&&/^[a-zA-Z0-9.,/_ -]{1,220}$/.test(s.diag))log('1.6.1 '+s.diag);
    if(s?.renderSize&&Array.isArray(s.renderSize)&&s.renderSize.length===4&&s.renderSize.every(v=>Number.isSafeInteger(v)&&v>0&&v<=65536)){
     const [w,h,x,y]=s.renderSize;
     log('desktop / output '+(target?physical(target).join('x'):'window')+' / logical '+w+'x'+h+' / render '+x+'x'+y)
    }
    if(s?.viewport&&target){const text=checkViewport(target,s.viewport);if(text&&win.lastViewport!==text){win.lastViewport=text;log(text)}}
    if(s?.error){log('renderer error / '+String(s.error).replace(/[^A-Za-z0-9_.-]/g,'').slice(0,32));return}
    if(typeof s?.id==='string'&&/^[a-z]{2,16}$/.test(s.id)&&scene!==s.id){scene=s.id;monitorHardware();if(!review)updateTray()}
  });
  // @flight
  ipcMain.handle('v5-setting',(e,action,key)=>{
    if(!alive(settings)||e.sender!==settings.webContents||!e.senderFrame||e.senderFrame.parent!==null)return 'denied';
    try{
      if(action==='available')return storageReady(safeStorage);
      if(action==='clear'){if(fs.existsSync(secretFile))fs.unlinkSync(secretFile)}
      else if(action==='save'){
        if(typeof key!=='string'||!key.trim()||key.trim().length>128||/[^\x20-\x7e]/.test(key.trim()))return 'invalid';
        if(!storageReady(safeStorage))return 'storage';
        const temp=secretFile+'.tmp';
        fs.writeFileSync(temp,safeStorage.encryptString(key.trim()),{mode:0o600});fs.renameSync(temp,secretFile)
      }else return 'denied';
      panelSend('meridian-connection',connectionState());
      if(!firstRun)restartLink();return 'ok'
    }catch{log('local setting failed');return 'storage'}
  });
  // @endflight
  const icon=nativeImage.createFromPath(path.join(root,'assets','icon.png'));
  tray=new Tray(icon.isEmpty()?nativeImage.createFromPath(windowIcon):icon.resize({width:32,height:32}));
  tray.on('click',()=>firstRun?ensurePanel():show());
  outputs.scan();
  for(const ev of ['display-added','display-removed','display-metrics-changed']){
   screen.on(ev,()=>{
     outputs.scan();
     if(alive(panel))panelSend('meridian-displays',displayOptions());
     if(firstRun||!desktop)return;
     if(target&&(screen.getPrimaryDisplay().id===target.id||!screen.getAllDisplays().some(d=>d.id===target.id)))win?.hide();
     clearTimeout(screenTimer);screenTimer=setTimeout(()=>place(),380);
   })
  }
  hardware=new HardwareSampler(s=>{
   if(study||!needed()||!((localVisible()&&isSystemPage(scene))||(bridge?.active&&bridge.idle)))return;
   const raw=s;
   s=rates.merge(raw,!demo&&suite==='auto'&&link?latest:null);
   lastPhone=phoneRates.merge(raw,!demo&&phoneRoute().suite==='auto'&&link?latest:null);
   if(!demo&&process.platform==='win32'){
    sensorManager.observe(s.cpuSensorOk&&(s.cpuTempC>0||s.cpuPowerW>0),s.at-(s.cpuSensorAgeMs||0),!(s.cpuTempC>0&&s.cpuPowerW>0));
    s={...s,sensorState:sensorManager.state};lastPhone.sensorState=sensorManager.state
   }
   const state=x=>x&&[x.cpuSensorOk,Number.isFinite(x.cpuTempC),Number.isFinite(x.cpuPowerW)].join('/');
   const changed=state(s)!==state(lastSample)||s.canTrace!==lastSample?.canTrace||s.frameSource!==lastSample?.frameSource||s.frameState!==lastSample?.frameState;
   lastSample=s;if(isSystemPage(scene))send('hardware',s);bridge?.sample(lastPhone);
   if(changed)updateTray()
  });
  if((manualLaunch||atLogin)&&saved.launcherSetup!==1&&
     (manualLaunch||!('desktop' in saved||'mobile' in saved))){
    firstRun=true;updateTray();
    if(manualLaunch)ensurePanel();
    return
  }
  if(desktop)place(true);
  // Restore trusted phones without opening a second window over setup. New
  // pairing remains available on Save, via the tray and from the CLI scripts.
  if(mobile)startPhone(atLogin||manualLaunch);
  sync();
  if(manualLaunch)ensurePanel();
  else if(!atLogin&&!desktop&&!mobile&&!arg(process.argv,'configure'))tray.displayBalloon?.({title:name,content:'Both outputs are off. Right-click the tray icon to enable a display.',noSound:true});
  if(arg(process.argv,'configure'))configure() // @flight-only
 }).catch(err=>{log('startup '+err.name+' '+String(err.code||''));dialog.showErrorBox(name,(linux?'Startup failed. Check the local log.\n':'Startup failed. Extract the full ZIP and check the local log.\n')+String(err.message).slice(0,200));app.exit(1)})
}
