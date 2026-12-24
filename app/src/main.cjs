'use strict';
const {app,BrowserWindow,screen,Tray,Menu,nativeImage,ipcMain,safeStorage,dialog,shell}=require('electron');
const path=require('node:path'),fs=require('node:fs');
const stampBoarding=require('./boarding.cjs').createBoarding();
const {HardwareSampler}=require('./hardware.cjs');
const trayLabels=require('./tray-labels.cjs');

const {physical,pick,layout,checkViewport}=require('./displays.cjs');
const name='MERIDIAN 1.5.0',root=path.resolve(__dirname,'..'),ui=path.join(__dirname,'renderer'),linux=process.platform==='linux',
 windowIcon=path.join(root,'assets',linux?'icon.png':'icon.ico');
app.setName(name);
app.setAppUserModelId('Meridian.FlightInstruments.Desktop');
const profile=require('./profile.cjs').profileLocation(app.getPath('appData'));
fs.mkdirSync(profile,{recursive:true});
app.setPath('userData',profile);
const logFile=path.join(profile,'monitor.log'),cfgFile=path.join(profile,'display.json'),secretFile=path.join(profile,'telemetry-auth.bin');
function log(text){
 try{
  if(fs.existsSync(logFile)&&fs.statSync(logFile).size>1024*1024)fs.renameSync(logFile,logFile+'.old');
  fs.appendFileSync(logFile,new Date().toISOString()+'  '+text+'\n')
 }catch{}
}
const arg=(argv,k)=>argv.includes('--'+k);
let preferred='auto',steady=false,desktop=true,mobile=false;
let adapter='',choices=[],pairWindow,bridge,lanError='',epoch=0,closeTimer,expiryTimer,standbyTimer,minimized=false;
let fleet=arg(process.argv,'fleet'),horizon=arg(process.argv,'horizon');
let tour=arg(process.argv,'tour');
const mode=()=>({demo,highlights,tour,fleet,horizon,review:review?.snapshot(),steady,kind:linkKind});
let saved={};
try{
 const data=JSON.parse(fs.readFileSync(cfgFile,'utf8'));
 if(data&&typeof data==='object'&&!Array.isArray(data))saved=data
}catch{}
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
   updateTray()
 }}
}
function languageItem(value,label){
 return {label,type:'radio',checked:trayLanguage()===value,click:()=>{
   if(trayLanguage()===value)return;
   // Keep temporary --mobile-only, --desktop-only and demo overrides out of the profile.
   persist({trayLanguage:value});updateTray()
 }}
}
function selectOutputs(argv){
 if(arg(argv,'mobile-only')){desktop=false;mobile=true}
 else if(arg(argv,'desktop-only')){desktop=true;mobile=false}
 else if(arg(argv,'demo')||arg(argv,'windowed')||arg(argv,'screen'))desktop=true;
}
selectOutputs(process.argv);
let highlights=arg(process.argv,'highlights');
let demo=arg(process.argv,'demo'),windowOnly=arg(process.argv,'windowed')||(demo&&!arg(process.argv,'screen'));
let win,settings,tray,hardware,link,screenTimer,closing=false,hidden=false;
let target=null,scene='clock',lastSample=null,latest=null,loaded=false,layoutSig='';
let linkKind='idle',lastKind='',lastLine='';
let review=null;
// Count exits in a sliding window. A long session should not exhaust a lifetime budget.
let rendererExits=[];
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
function alive(w){return !!w&&!w.isDestroyed()}
function send(topic,value){
 if(!desktop||((hidden||minimized)&&topic!=='control'))return;
 if(loaded&&alive(win)&&!win.webContents.isDestroyed())win.webContents.send(topic,topic==='control'?{...value,theme:desktopTheme()}:value)
}
function publish(kind){
 linkKind=kind;
 if(kind!=='connected')latest=null;
 send('telemetry-status',{kind});bridge?.send('status',{kind});
 if(!['connecting','idle'].includes(kind)&&kind!==lastKind){log('link '+kind);lastKind=kind}
 updateTray()
}
function storageReady(){
 if(!safeStorage.isEncryptionAvailable())return false;
 // Linux without a keyring falls back to basic_text, which is not real encryption.
 return !linux||typeof safeStorage.getSelectedStorageBackend!=='function'||!['basic_text','unknown'].includes(safeStorage.getSelectedStorageBackend())
}
function secret(){
 try{
  if(fs.existsSync(secretFile)&&storageReady())return safeStorage.decryptString(fs.readFileSync(secretFile)).trim()
 }catch{log('Cannot load local encrypted telemetry setting.')}
 return ''
}
function localVisible(){return desktop&&!hidden&&!minimized&&alive(win)}
function needed(){return !closing&&(localVisible()||!!bridge?.active)}
function monitorHardware(){
 if(!hardware)return;
 const useClock=(localVisible()&&scene==='clock')||(bridge?.active&&bridge.idle);
 if(!closing&&!review&&useClock)hardware.start();
 else {hardware.stop();if(lastSample){lastSample=null;updateTray()}}
}
function sync(){
 if(closing)return;
 review?.visible(!!((localVisible()&&loaded)||bridge?.active));
 if(!needed()||demo){
  if(link){link.stop();link=null}
  latest=null;
  const state=demo?'demo':'idle';
  if(linkKind!==state)publish(state)
 }else if(!link)restartLink();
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
  if(review&&loaded)showReview(review.snapshot());
  send('telemetry-status',{kind:linkKind});
  if(latest&&!demo&&Date.now()-latest.timestamp<500)send('telemetry',latest);
  if(lastSample&&Date.now()-lastSample.at<4500)send('hardware',lastSample)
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
  if(!bridge.ticket())bridge.stop();
  pushPair();sync()
 },Math.max(5,bridge.session.until-Date.now()+5));
 standbyTimer.unref()
}
function mobileEvent(reason){
 if(closing)return;
 if(reason==='error')lanError='Connection closed. Refresh the network list.';
 if(reason==='idle')waitForResume();
 if(reason==='leave'&&!bridge.ticket())bridge.stop();
 if(reason==='paired'||reason==='resumed'){
  clearTimeout(standbyTimer);
  if(reason==='paired')clearTimeout(expiryTimer);
  if(alive(pairWindow)&&!bridge.ticket()){
   clearTimeout(closeTimer);
   closeTimer=setTimeout(()=>{if(bridge?.active&&!bridge.ticket()&&alive(pairWindow))pairWindow.close()},2450)
  }
  if(latest&&!demo&&Date.now()-latest.timestamp<500)bridge.frame(latest);
  if(lastSample&&Date.now()-lastSample.at<4500)bridge.sample(lastSample)
 }
 if(reason==='scene'){monitorHardware();return}
 sync();pushPair()
}
function clearPair(){
 clearTimeout(expiryTimer);clearTimeout(closeTimer);clearTimeout(standbyTimer);
 epoch++;bridge?.stop();bridge=null;
 if(alive(pairWindow))pairWindow.destroy();pairWindow=null;lanError='';sync()
}
function issueCode(){
 clearTimeout(closeTimer);clearTimeout(expiryTimer);
 const pin=bridge?.invite();
 if(!pin)return;
 expiryTimer=setTimeout(()=>{
  if(bridge?.pin!==pin)return;
  bridge.pin=null;
  if(!bridge.session)bridge.stop();
  pushPair();updateTray()
 },Math.max(0,pin.until-Date.now())+20);expiryTimer.unref()
}
async function bindPhone(value,force=false){
 const {MobileHost,networks}=require('./mobile-host.cjs');
 const id=++epoch;lanError='';
 choices=networks();
 const current=choices.find(x=>x.address===value)||choices.find(x=>x.name===adapter)||choices[0];
 clearTimeout(expiryTimer);clearTimeout(standbyTimer);clearTimeout(closeTimer);
 if(!bridge)bridge=new MobileHost({change:mobileEvent,state:mode});
 if(!current){bridge.stop();lanError='No local address. Connect to Wi-Fi or Ethernet.';sync();pushPair();return}
 if(!bridge.listening||bridge.net.address!==current.address||bridge.net.netmask!==current.netmask){
  const promise=bridge.open(current);sync();
  try{if(!await promise||id!==epoch)return}
  catch{if(id===epoch){lanError='Check the network adapter and private network permissions.';sync();pushPair()}return}
 }
 if(!mobile||id!==epoch||closing)return;
 if(force||!bridge.active)issueCode();
 if(bridge.active&&!force)bridge.pin=null;
 waitForResume();
 pushPair();updateTray()
}
function pushPair(){
 if(!alive(pairWindow)||pairWindow.webContents.isDestroyed())return;
 const ticket=bridge?.ticket();
 pairWindow.webContents.send('pair-state',{
  choices:choices.map(({address,name})=>({address,name})),current:bridge?.net?.address,
  address:bridge?.origin||'',active:!!bridge?.active,known:!!bridge?.session,
  expires:ticket?.until,modules:ticket?.modules,error:lanError,steady,demo
 })
}
function pair(){
 if(closing||!mobile)return;
 if(alive(pairWindow)){
  if(pairWindow.isMinimized())pairWindow.restore();
  pairWindow.show();pairWindow.focus();
  if(!bridge?.ticket()&&!bridge?.active)bindPhone();
  else pushPair();
  return
 }
 const area=screen.getPrimaryDisplay().workArea;
 const w=new BrowserWindow({width:Math.min(area.width-18,856),height:Math.min(area.height-45,526),useContentSize:true,
  show:false,title:name+'  /  Mobile device',resizable:false,maximizable:false,autoHideMenuBar:true,backgroundColor:'#090B0D',
  icon:windowIcon,webPreferences:{...webPreferences('pair-preload.cjs'),backgroundThrottling:true}});
 pairWindow=w;secureWindow(w);
 w.on('closed',()=>{
  if(pairWindow!==w)return;
  pairWindow=null;clearTimeout(expiryTimer);clearTimeout(closeTimer);epoch++;
  if(bridge){bridge.pin=null;if(!bridge.session)bridge.stop()}
  sync()
 });
 w.loadFile(path.join(ui,'pair.html')).then(()=>{
  if(w!==pairWindow||!alive(w))return;
  pushPair();w.show();w.focus();bindPhone(bridge?.net?.address)
 }).catch(()=>{if(w===pairWindow){w.destroy();dialog.showErrorBox(name,'Cannot open pairing. '+(linux?'Required runtime files are missing.':'Extract the entire ZIP first.'))}})
}
function setPhone(value){
 mobile=value;
 if(mobile)pair();else clearPair();
 updateTray()
}
function restartLink(){
 if(link){link.stop();link=null}
 latest=null;
 if(demo||!needed()){publish(demo?'demo':'idle');return}
 publish('idle');
 const {LiveService}=require('./telemetry/live-service.cjs');
 link=new LiveService({
   address:'127.0.0.1:2942',protoDir:path.join(__dirname,'telemetry','proto'),password:secret(),
   onFrame:sample=>{const model=stampBoarding(sample);latest=model;send('telemetry',model);bridge?.frame(model)},
   onStatus:s=>publish(s.kind),
   log:{error:msg=>{const code=String(msg).split(':')[0];if(code!==lastLine){log('service '+code.slice(0,70));lastLine=code}}}
 });
 link.start()
}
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
function chooseMode(isDemo,asWindow,short=false,quick=false,ships=false,skies=false,random=false){
 selectReview(isDemo&&random);
 horizon=isDemo&&skies;
 fleet=isDemo&&ships;
 tour=isDemo&&quick;
 highlights=isDemo&&short;
 const changed=demo!==isDemo;
 demo=isDemo;windowOnly=asWindow;hidden=false;minimized=false;
 if(changed){latest=null;scene='clock';loaded=false}
 if(desktop)place(true);else if(alive(win))desktopVisible(false);
 if(bridge?.active)bridge.send('mode',{demo,highlights,tour,fleet,horizon});
 if(changed)restartLink();
 sync();pushPair()
}
function updateTray(){
 if(!tray||closing)return;
 const primary=screen.getPrimaryDisplay();
 const opts=screen.getAllDisplays().filter(d=>d.id!==primary.id);
 const text=trayLabels[trayLanguage()];
 const active=needed(),idle=localVisible()?scene==='clock':bridge?.idle;
 const state=!active?'paused':demo?'demo':idle?'standby':'live';
 const subtitle=labels=>active?labels.status[linkKind]||labels.check:mobile?labels.waiting:labels.outputPaused;
 const where=!desktop?text.desktopOff:target?physical(target).join(' × '):text.window;
 const entries=[
  {label:name+'   /   '+text[state]+'   ·   '+where,enabled:false},
  {label:subtitle(text),enabled:false},
  {type:'separator'},
  {label:text.desktop,type:'checkbox',checked:desktop,click:()=>{desktopVisible(!desktop);persist()}},
  {label:text.phone+(bridge?.active?text.connected:''),type:'checkbox',checked:mobile,click:()=>{setPhone(!mobile);persist()}},
  {label:bridge?.active?text.manage:text.connect,click:()=>{setPhone(true);persist()}},
  {type:'separator'},
  {label:hidden?text.show:text.locate,enabled:desktop,click:show},
  {label:text.hide,enabled:desktop&&!hidden,click:()=>{if(alive(win)){hidden=true;win.hide();visibility()}}},
  {label:text.location,enabled:desktop,submenu:[
    {label:text.auto,type:'radio',checked:!windowOnly&&preferred==='auto',click:()=>setTarget('auto')},
    {label:text.windowed,type:'radio',checked:windowOnly||preferred==='window',click:()=>setTarget('window')},
    ...opts.map((d,i)=>({label:text.display+' '+(i+1)+'    '+physical(d).join(' × ')+'    '+String(d.label||'').slice(0,40),
       type:'radio',checked:!windowOnly&&preferred===String(d.id),click:()=>setTarget(String(d.id))}))
  ]},
  {label:text.theme,submenu:[themeItem('dark',text.dark),themeItem('light',text.light)]},
  {label:'Language / 语言',submenu:[languageItem('en','English'),languageItem('zh-CN','简体中文')]},
  {type:'separator'},
  {label:text.steady,type:'checkbox',checked:steady,click:()=>{steady=!steady;persist();send('control',{visible:localVisible(),steady});bridge?.send('steady',steady);pushPair();updateTray()}},
  {label:text.passphrase,enabled:!demo,click:configure},
  {label:text.reconnect,enabled:!demo&&needed(),click:restartLink},
  {label:text.random,click:()=>chooseMode(true,windowOnly,false,false,false,false,true)},
  ...(review?[reviewMenu(text)]:[]),
  {label:text.horizon,click:()=>chooseMode(true,windowOnly,false,false,false,true)},
  {label:text.fleet,click:()=>chooseMode(true,windowOnly,false,false,true)},
  {label:text.tour,click:()=>chooseMode(true,windowOnly,false,true)},
  {label:text.highlights,click:()=>chooseMode(true,windowOnly,true)},
  {label:demo?text.returnLive:text.play,click:()=>chooseMode(!demo,demo?false:windowOnly)},
  ...(lastSample?[{label:lastSample.cpuSensorOk?
    (Number.isFinite(lastSample.cpuTempC)&&Number.isFinite(lastSample.cpuPowerW)?text.cpuConnected:text.cpuPartial):
    text.cpuUnavailable,enabled:false}]:[]),
  {label:text.log,click:()=>shell.openPath(profile)},
  {type:'separator'},
  {label:text.quit,click:()=>app.quit()}
 ];
 // Language selection applies strictly to the context menu and its submenus.
 tray.setToolTip(name+'  /  '+trayLabels.en[state]+'  ·  '+subtitle(trayLabels.en));
 tray.setContextMenu(Menu.buildFromTemplate(entries))
}
function secureWindow(w){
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
 const next=pick(screen.getAllDisplays(),primary,windowOnly?'window':preferred);
 const bounds=layout(next,primary);
 const signature=JSON.stringify([demo,next?.id,primary.id,bounds,next?.scaleFactor]);
 if(!force&&layoutSig===signature&&alive(win)){if(!hidden&&!minimized&&!win.isVisible())win.showInactive();updateTray();return}
 layoutSig=signature;target=next;loaded=false;
 const old=win;win=null;if(alive(old))old.destroy();
 const normal=!target;
 scene='clock';monitorHardware();
 const w=new BrowserWindow({...bounds,useContentSize:true,show:false,backgroundColor:windowPaper(),
   frame:normal,focusable:normal,skipTaskbar:!normal,fullscreenable:!normal,thickFrame:normal,autoHideMenuBar:true,
   maximizable:normal,minimizable:normal,resizable:normal,
   icon:windowIcon,title:name+(demo?' DEMO':' LIVE'),
   webPreferences:{...webPreferences('preload.cjs'),additionalArguments:['--meridian-theme='+desktopTheme()]}});
 win=w;minimized=false;secureWindow(w);
 if(review&&normal)w.webContents.on('before-input-event',(e,k)=>reviewKeyboard(w,e,k));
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
 w.loadFile(path.join(ui,demo?'demo.html':'index.html'),review?{hash:'random-boarding'}:demo&&horizon?{hash:'horizon'}:demo&&fleet?{hash:'fleet'}:demo&&tour?{hash:'tour'}:demo&&highlights?{hash:'highlights'}:{}).then(()=>{
   if(closing||recovering||w!==win||!alive(w))return;
   loaded=true;
   send('telemetry-status',{kind:linkKind});
   if(lastSample&&Date.now()-lastSample.at<4500)send('hardware',lastSample);
   if(latest&&!demo&&Date.now()-latest.timestamp<500)send('telemetry',latest);
   if(target){
     // On Windows, DWM can inset or enlarge a frameless window. Keep thickFrame off for the native display. Place it on
     // the secondary display in DIPs before entering native fullscreen.
     w.setBounds(bounds);
     w.setFullScreen(true);
     w.setAlwaysOnTop(true,'pop-up-menu');w.setIgnoreMouseEvents(true);
     if(!hidden)w.showInactive()
   }else if(!hidden){
     if(review)w.show();else w.showInactive()
   }
   if(review&&!hidden)showReview(review.snapshot());
   send('control',{visible:localVisible(),steady});sync();
   log('display '+(normal?'window':physical(target).join('x'))+' / '+(demo?'demo':'monitor'));updateTray()
 }).catch(()=>{if(!closing&&!recovering&&w===win){dialog.showErrorBox(name,'Dashboard files missing. '+(linux?'Required runtime files are missing.':'Extract the entire ZIP before starting.'));app.quit()}})
}
function configure(){
 if(alive(settings)){settings.show();settings.focus();return}
 const w=new BrowserWindow({width:546,height:430,useContentSize:true,resizable:false,maximizable:false,show:false,
  title:name+' / Telemetry settings',backgroundColor:'#101214',icon:windowIcon,webPreferences:webPreferences('settings-preload.cjs')});
 settings=w;secureWindow(w);
 w.on('closed',()=>{if(settings===w)settings=null});
 w.loadFile(path.join(ui,'settings.html')).then(()=>{if(alive(w)){w.show();w.focus()}}).catch(()=>log('settings unavailable'));
}
function handleSecond(args){
 if(arg(args,'configure')){if(demo)chooseMode(false,false);configure();return}
 selectOutputs(args);
 if(!mobile&&(bridge||pairWindow))clearPair();
 if(arg(args,'demo'))chooseMode(true,!arg(args,'screen'),arg(args,'highlights'),arg(args,'tour'),arg(args,'fleet'),arg(args,'horizon'),arg(args,'random-boarding'));
 else if(arg(args,'live')||arg(args,'windowed'))chooseMode(false,arg(args,'windowed'));
 else show();
 if(mobile&&(!bridge?.active||arg(args,'mobile-only')))pair()
}
if(!app.requestSingleInstanceLock())app.quit();
else{
 app.on('second-instance',(_e,args)=>{app.whenReady().then(()=>handleSecond(args))});
 app.on('before-quit',()=>{closing=true;selectReview(false);clearTimeout(screenTimer);clearPair();link?.stop();hardware?.stop();tray?.destroy()});
 app.on('window-all-closed',()=>{}); // Both outputs can be off while the tray is alive.
 app.whenReady().then(()=>{
  ipcMain.on('pair-action',(e,action,value)=>{
   if(!mobile||!alive(pairWindow)||e.sender!==pairWindow.webContents||!e.senderFrame||e.senderFrame.parent!==null)return;
   if(action==='close')pairWindow.close();
   if(action==='stop'){setPhone(false);persist()}
   if(action==='refresh')bindPhone(bridge?.net?.address,true);
   if(action==='select'){
    const network=choices.find(n=>n.address===value);
    if(network){adapter=network.name;persist();bindPhone(value,true)}
   }
  });
  ipcMain.on('renderer-status',(e,s)=>{
    if(!alive(win)||e.sender!==win.webContents)return;
    if(s?.viewport&&target){const text=checkViewport(target,s.viewport);if(text&&win.lastViewport!==text){win.lastViewport=text;log(text)}}
    if(s?.error){log('renderer error / '+String(s.error).replace(/[^A-Za-z0-9_.-]/g,'').slice(0,32));return}
    if(typeof s?.id==='string'&&/^[a-z]{2,16}$/.test(s.id)&&scene!==s.id){scene=s.id;monitorHardware();if(!review)updateTray()}
  });
  ipcMain.handle('v5-setting',(e,action,key)=>{
    if(!alive(settings)||e.sender!==settings.webContents||!e.senderFrame||e.senderFrame.parent!==null)return 'denied';
    try{
      if(action==='clear'){if(fs.existsSync(secretFile))fs.unlinkSync(secretFile)}
      else if(action==='save'){
        if(typeof key!=='string'||!key.trim()||key.trim().length>128||/[^\x20-\x7e]/.test(key.trim()))return 'invalid';
        if(!storageReady())return 'storage';
        const temp=secretFile+'.tmp';
        fs.writeFileSync(temp,safeStorage.encryptString(key.trim()),{mode:0o600});fs.renameSync(temp,secretFile)
      }else return 'denied';
      restartLink();return 'ok'
    }catch{log('local setting failed');return 'storage'}
  });
  const icon=nativeImage.createFromPath(path.join(root,'assets','icon.png'));
  tray=new Tray(icon.isEmpty()?nativeImage.createFromPath(path.join(root,'assets','icon.ico')):icon.resize({width:32,height:32}));
  tray.on('click',show);
  for(const ev of ['display-added','display-removed','display-metrics-changed']){
   screen.on(ev,()=>{
     if(!desktop)return;
     if(target&&(screen.getPrimaryDisplay().id===target.id||!screen.getAllDisplays().some(d=>d.id===target.id)))win?.hide();
     clearTimeout(screenTimer);screenTimer=setTimeout(()=>place(),380);
   })
  }
  hardware=new HardwareSampler(s=>{
   if(!needed()||!((localVisible()&&scene==='clock')||(bridge?.active&&bridge.idle)))return;
   const state=x=>x&&[x.cpuSensorOk,Number.isFinite(x.cpuTempC),Number.isFinite(x.cpuPowerW)].join('/');
   const changed=state(s)!==state(lastSample);
   lastSample=s;if(scene==='clock')send('hardware',s);bridge?.sample(s);
   if(changed)updateTray()
  });
  if(desktop)place(true);
  if(mobile)pair();
  sync();
  if(!desktop&&!mobile&&!arg(process.argv,'configure'))tray.displayBalloon?.({title:name,content:'Both outputs are off. Right-click the tray icon to enable a display.',noSound:true});
  if(arg(process.argv,'configure'))configure()
 }).catch(err=>{log('startup '+err.name+' '+String(err.code||''));dialog.showErrorBox(name,(linux?'Startup failed. Check the local log.\n':'Startup failed. Extract the full ZIP and check the local log.\n')+String(err.message).slice(0,200));app.exit(1)})
}
