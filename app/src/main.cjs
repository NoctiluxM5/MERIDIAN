'use strict';
const {app,BrowserWindow,screen,Tray,Menu,nativeImage,ipcMain,safeStorage,dialog,shell}=require('electron');
const path=require('node:path'),fs=require('node:fs');
const {HardwareSampler}=require('./hardware.cjs');

const {physical,pick,layout}=require('./displays.cjs');
const name='MERIDIAN 1.2.1',root=path.resolve(__dirname,'..'),ui=path.join(__dirname,'renderer');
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
let tour=arg(process.argv,'tour');
const mode=()=>({demo,highlights,tour,steady,kind:linkKind});
function persist(){try{fs.writeFileSync(cfgFile,JSON.stringify({target:preferred,steady,desktop,mobile,adapter}))}catch{log('Display settings could not be saved')}}

try{const cfg=JSON.parse(fs.readFileSync(cfgFile,'utf8')),v=cfg.target;steady=cfg.steady===true;
desktop=cfg.desktop!==false;mobile=cfg.mobile===true;adapter=typeof cfg.adapter==='string'?cfg.adapter:'';if(typeof v==='string')preferred=v}catch{}
function selectOutputs(argv){
 if(arg(argv,'mobile-only')){desktop=false;mobile=true}
 else if(arg(argv,'desktop-only')){desktop=true;mobile=false}
 else if(arg(argv,'demo')||arg(argv,'windowed')||arg(argv,'screen'))desktop=true;
}
selectOutputs(process.argv);
let highlights=arg(process.argv,'highlights');
let demo=arg(process.argv,'demo'),windowOnly=arg(process.argv,'windowed')||(demo&&!arg(process.argv,'screen'));
let win,settings,tray,hardware,link,screenTimer,closing=false,hidden=false;
let target=null,scene='clock',lastSample=null,latest=null,loaded=false,restarts=0,layoutSig='';
let linkKind='idle',lastKind='',lastLine='';
const statusNames={
 idle:'正在初始化',connecting:'正在连接游戏',connected:'已连接遥测',
 waiting_game:'等待游戏或遥测服务',auth_error:'遥测口令被拒绝',waiting_auth:'需要遥测口令',
 error:'连接异常，正在重试',demo:'离线演示 · 未连接游戏'
};
function alive(w){return !!w&&!w.isDestroyed()}
function send(topic,value){
 if(!desktop||((hidden||minimized)&&topic!=='control'))return;
 if(loaded&&alive(win)&&!win.webContents.isDestroyed())win.webContents.send(topic,value)
}
function publish(kind){
 linkKind=kind;
 if(kind!=='connected')latest=null;
 send('telemetry-status',{kind});bridge?.send('status',{kind});
 if(!['connecting','idle'].includes(kind)&&kind!==lastKind){log('link '+kind);lastKind=kind}
 updateTray()
}
function secret(){
 try{
  if(fs.existsSync(secretFile)&&safeStorage.isEncryptionAvailable())return safeStorage.decryptString(fs.readFileSync(secretFile)).trim()
 }catch{log('Cannot load local encrypted telemetry setting.')}
 return ''
}
function localVisible(){return desktop&&!hidden&&!minimized&&alive(win)}
function needed(){return !closing&&(localVisible()||!!bridge?.active)}
function monitorHardware(){
 if(!hardware)return;
 const useClock=(localVisible()&&scene==='clock')||(bridge?.active&&bridge.idle);
 if(!closing&&useClock)hardware.start();
 else {hardware.stop();if(lastSample){lastSample=null;updateTray()}}
}
function sync(){
 if(closing)return;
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
 if(reason==='error')lanError='连接已关闭，请刷新网络。';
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
 if(!current){bridge.stop();lanError='没有可用的局域网地址，请连接 Wi-Fi 或有线网络。';sync();pushPair();return}
 if(!bridge.listening||bridge.net.address!==current.address||bridge.net.netmask!==current.netmask){
  const promise=bridge.open(current);sync();
  try{if(!await promise||id!==epoch)return}
  catch{if(id===epoch){lanError='无法启动，请检查网卡和专用网络权限。';sync();pushPair()}return}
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
  show:false,title:name+'  /  移动设备',resizable:false,maximizable:false,autoHideMenuBar:true,backgroundColor:'#090B0D',
  icon:path.join(root,'assets','icon.ico'),webPreferences:{...webPreferences('pair-preload.cjs'),backgroundThrottling:true}});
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
 }).catch(()=>{if(w===pairWindow){w.destroy();dialog.showErrorBox(name,'无法打开配对页，请完整解压运行包。')}})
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
   onFrame:model=>{latest=model;send('telemetry',model);bridge?.frame(model)},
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
function chooseMode(isDemo,asWindow,short=false,quick=false){
 tour=isDemo&&quick;
 highlights=isDemo&&short;
 const changed=demo!==isDemo;
 demo=isDemo;windowOnly=asWindow;hidden=false;minimized=false;
 if(changed){latest=null;scene='clock';loaded=false}
 if(desktop)place(true);else if(alive(win))desktopVisible(false);
 if(bridge?.active)bridge.send('mode',{demo,highlights,tour});
 if(changed)restartLink();
 sync();pushPair()
}
function updateTray(){
 if(!tray||closing)return;
 const primary=screen.getPrimaryDisplay();
 const opts=screen.getAllDisplays().filter(d=>d.id!==primary.id);
 const mode=!needed()?'PAUSED':demo?'DEMO':(localVisible()?scene==='clock':bridge?.idle)?'STANDBY':'LIVE';
 const subtitle=needed()?statusNames[linkKind]||'请查看连接状态':mobile?'等候手机连接 · 采样已暂停':'输出已暂停';
 const where=!desktop?'副屏已关':target?physical(target).join(' × '):'窗口';
 const entries=[
  {label:'MERIDIAN 1.2.1   /   '+mode+'   ·   '+where,enabled:false},
  {label:subtitle,enabled:false},
  {type:'separator'},
  {label:'桌面副屏',type:'checkbox',checked:desktop,click:()=>{desktopVisible(!desktop);persist()}},
  {label:'手机与平板'+(bridge?.active?' · 已连接':''),type:'checkbox',checked:mobile,click:()=>{setPhone(!mobile);persist()}},
  {label:bridge?.active?'管理移动设备…':'连接移动设备…',click:()=>{setPhone(true);persist()}},
  {type:'separator'},
  {label:hidden?'显示仪表':'显示或定位仪表',enabled:desktop,click:show},
  {label:'隐藏到托盘',enabled:desktop&&!hidden,click:()=>{if(alive(win)){hidden=true;win.hide();visibility()}}},
  {label:'显示位置',enabled:desktop,submenu:[
    {label:'自动识别 960 × 640 副屏',type:'radio',checked:!windowOnly&&preferred==='auto',click:()=>setTarget('auto')},
    {label:'普通窗口',type:'radio',checked:windowOnly||preferred==='window',click:()=>setTarget('window')},
    ...opts.map((d,i)=>({label:'副屏 '+(i+1)+'    '+physical(d).join(' × ')+'    '+String(d.label||'').slice(0,40),
       type:'radio',checked:!windowOnly&&preferred===String(d.id),click:()=>setTarget(String(d.id))}))
  ]},
  {type:'separator'},
  {label:'警示灯常亮（关闭闪烁提醒）',type:'checkbox',checked:steady,click:()=>{steady=!steady;persist();send('control',{visible:localVisible(),steady});bridge?.send('steady',steady);pushPair();updateTray()}},
  {label:'设置遥测口令…',enabled:!demo,click:configure},
  {label:'重新连接',enabled:!demo&&needed(),click:restartLink},
  {label:'预览起飞、量子与四面盾 · 64 秒',click:()=>chooseMode(true,windowOnly,false,true)},
  {label:'预览起降与战斗 · 60 秒',click:()=>chooseMode(true,windowOnly,true)},
  {label:demo?'返回实时监控':'播放离线演示',click:()=>chooseMode(!demo,demo?false:windowOnly)},
  ...(lastSample?[{label:lastSample.cpuSensorOk?
    (Number.isFinite(lastSample.cpuTempC)&&Number.isFinite(lastSample.cpuPowerW)?'CPU 传感器桥 · 已连接':'CPU 传感器桥 · 部分读数不可用'):
    'CPU 扩展读数未更新 · 可运行 Start-SensorBridge.cmd',enabled:false}]:[]),
  {label:'打开本地日志目录',click:()=>shell.openPath(profile)},
  {type:'separator'},
  {label:'退出 MERIDIAN',click:()=>app.quit()}
 ];
 tray.setToolTip(name+'  /  '+mode+'  ·  '+subtitle);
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
 const w=new BrowserWindow({...bounds,useContentSize:true,show:false,backgroundColor:'#090B0D',
   frame:normal,focusable:normal,skipTaskbar:!normal,fullscreenable:!normal,autoHideMenuBar:true,
   maximizable:normal,minimizable:normal,resizable:normal,
   icon:path.join(root,'assets','icon.ico'),title:name+(demo?' DEMO':' LIVE'),
   webPreferences:webPreferences('preload.cjs')});
 win=w;minimized=false;secureWindow(w);
 w.on('minimize',()=>{if(w===win){minimized=true;visibility()}});
 w.on('restore',()=>{if(w===win){minimized=false;visibility()}});
 w.on('closed',()=>{if(w===win){win=null;loaded=false;if(!closing){if(mobile)desktopVisible(false);else app.quit()}}});
 w.webContents.on('render-process-gone',(_e,detail)=>{
   if(closing||w!==win||detail.reason==='clean-exit')return;
   log('renderer stopped '+detail.reason);
   if(restarts++<2)setTimeout(()=>{if(w===win)place(true)},750);
   else {dialog.showErrorBox(name,'仪表绘制进程未能启动，请重新解压完整文件夹并查看本地日志。');app.quit()}
 });
 w.loadFile(path.join(ui,demo?'demo.html':'index.html'),demo&&tour?{hash:'tour'}:demo&&highlights?{hash:'highlights'}:{}).then(()=>{
   if(w!==win||!alive(w))return;
   loaded=true;
   send('telemetry-status',{kind:linkKind});
   if(lastSample&&Date.now()-lastSample.at<4500)send('hardware',lastSample);
   if(latest&&!demo&&Date.now()-latest.timestamp<500)send('telemetry',latest);
   if(target){
     // On Windows, DWM can still inset a frameless window. Place it on
     // the secondary display in DIPs before entering native fullscreen.
     w.setBounds(bounds);
     w.setFullScreen(true);
     w.setAlwaysOnTop(true,'pop-up-menu');w.setIgnoreMouseEvents(true);
     if(!hidden)w.showInactive()
   }else if(!hidden)w.showInactive();
   send('control',{visible:localVisible(),steady});sync();
   log('display '+(normal?'window':physical(target).join('x'))+' / '+(demo?'demo':'monitor'));updateTray()
 }).catch(()=>{if(w===win){dialog.showErrorBox(name,'找不到仪表文件。请先完整解压，再运行启动脚本。');app.quit()}})
}
function configure(){
 if(alive(settings)){settings.show();settings.focus();return}
 const w=new BrowserWindow({width:546,height:430,useContentSize:true,resizable:false,maximizable:false,show:false,
  title:name+' / 遥测设置',backgroundColor:'#101214',icon:path.join(root,'assets','icon.ico'),webPreferences:webPreferences('settings-preload.cjs')});
 settings=w;secureWindow(w);
 w.on('closed',()=>{if(settings===w)settings=null});
 w.loadFile(path.join(ui,'settings.html')).then(()=>{if(alive(w)){w.show();w.focus()}}).catch(()=>log('settings unavailable'));
}
function handleSecond(args){
 if(arg(args,'configure')){if(demo)chooseMode(false,false);configure();return}
 selectOutputs(args);
 if(!mobile&&(bridge||pairWindow))clearPair();
 if(arg(args,'demo'))chooseMode(true,!arg(args,'screen'),arg(args,'highlights'),arg(args,'tour'));
 else if(arg(args,'live')||arg(args,'windowed'))chooseMode(false,arg(args,'windowed'));
 else show();
 if(mobile&&(!bridge?.active||arg(args,'mobile-only')))pair()
}
if(!app.requestSingleInstanceLock())app.quit();
else{
 app.on('second-instance',(_e,args)=>{app.whenReady().then(()=>handleSecond(args))});
 app.on('before-quit',()=>{closing=true;clearTimeout(screenTimer);clearPair();link?.stop();hardware?.stop();tray?.destroy()});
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
    if(s?.error){log('renderer error / '+String(s.error).replace(/[^A-Za-z0-9_.-]/g,'').slice(0,32));return}
    if(typeof s?.id==='string'&&/^[a-z]{2,16}$/.test(s.id)&&scene!==s.id){scene=s.id;monitorHardware();updateTray()}
  });
  ipcMain.handle('v5-setting',(e,action,key)=>{
    if(!alive(settings)||e.sender!==settings.webContents||!e.senderFrame||e.senderFrame.parent!==null)return 'denied';
    try{
      if(action==='clear'){if(fs.existsSync(secretFile))fs.unlinkSync(secretFile)}
      else if(action==='save'){
        if(typeof key!=='string'||!key.trim()||key.trim().length>128||/[^\x20-\x7e]/.test(key.trim()))return 'invalid';
        if(!safeStorage.isEncryptionAvailable())return 'storage';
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
  if(!desktop&&!mobile&&!arg(process.argv,'configure'))tray.displayBalloon?.({title:name,content:'两路输出已关闭。右键托盘图标可选择副屏或手机。',noSound:true});
  if(arg(process.argv,'configure'))configure()
 }).catch(err=>{log('startup '+err.name+' '+String(err.code||''));dialog.showErrorBox(name,'启动失败，请完整解压文件夹并查看本地日志。\n'+String(err.message).slice(0,200));app.exit(1)})
}
