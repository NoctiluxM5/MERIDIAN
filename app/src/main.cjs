'use strict';
const {app,BrowserWindow,screen,Tray,Menu,nativeImage,ipcMain,safeStorage,dialog,shell}=require('electron');
const path=require('node:path'),fs=require('node:fs');
const {HardwareSampler}=require('./hardware.cjs');
const {LiveService}=require('./telemetry/live-service.cjs');
const {physical,pick,layout}=require('./displays.cjs');
const name='MERIDIAN 1.1',root=path.resolve(__dirname,'..'),ui=path.join(__dirname,'renderer');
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
let preferred='auto',steady=false;
function persist(){try{fs.writeFileSync(cfgFile,JSON.stringify({target:preferred,steady}))}catch{log('Display settings could not be saved')}}

try{const cfg=JSON.parse(fs.readFileSync(cfgFile,'utf8')),v=cfg.target;steady=cfg.steady===true;if(typeof v==='string')preferred=v}catch{}
let highlights=arg(process.argv,'highlights');
let demo=arg(process.argv,'demo'),windowOnly=arg(process.argv,'windowed')||(demo&&!arg(process.argv,'screen'));
let win,settings,tray,hardware,link,screenTimer,closing=false,hidden=false,changing=false;
let target=null,scene='clock',lastSample=null,latest=null,loaded=false,restarts=0,layoutSig='';
let linkKind='idle',lastKind='',lastLine='';
const statusNames={
 idle:'正在初始化',connecting:'正在连接游戏',connected:'已连接遥测',
 waiting_game:'等待游戏或遥测服务',auth_error:'遥测口令被拒绝',waiting_auth:'需要遥测口令',
 error:'连接异常，正在重试',demo:'离线演示 · 未连接游戏'
};
function alive(w){return !!w&&!w.isDestroyed()}
function send(topic,value){
 if(loaded&&alive(win)&&!win.webContents.isDestroyed())win.webContents.send(topic,value)
}
function publish(kind){
 linkKind=kind;
 if(kind!=='connected')latest=null;
 send('telemetry-status',{kind});
 if(!['connecting','idle'].includes(kind)&&kind!==lastKind){log('link '+kind);lastKind=kind}
 updateTray()
}
function secret(){
 try{
  if(fs.existsSync(secretFile)&&safeStorage.isEncryptionAvailable())return safeStorage.decryptString(fs.readFileSync(secretFile)).trim()
 }catch{log('Cannot load local encrypted telemetry setting.')}
 return ''
}
function monitorHardware(){
 if(!hardware)return;
 if(demo||scene==='clock')hardware.start();
 else hardware.stop()
}
function restartLink(){
 if(link){link.stop();link=null}
 latest=null;
 if(demo){publish('demo');return}
 publish('idle');
 link=new LiveService({
   address:'127.0.0.1:2942',protoDir:path.join(__dirname,'telemetry','proto'),password:secret(),
   onFrame:model=>{latest=model;send('telemetry',model)},
   onStatus:s=>publish(s.kind),
   log:{error:msg=>{const code=String(msg).split(':')[0];if(code!==lastLine){log('service '+code.slice(0,70));lastLine=code}}}
 });
 link.start()
}
function setTarget(value){
 windowOnly=false;preferred=value;
 persist();
 hidden=false;place(true)
}
function show(){
 hidden=false;
 if(!alive(win)){place(true);return}
 if(target){win.showInactive()}else{if(win.isMinimized())win.restore();win.show();win.focus()}
 send('control',{visible:true});updateTray()
}
function chooseMode(isDemo,asWindow,short=false){
 highlights=isDemo&&short;
 const changed=demo!==isDemo;
 demo=isDemo;windowOnly=asWindow;hidden=false;
 if(changed){latest=null;scene='clock';loaded=false;monitorHardware();restartLink()}
 place(true)
}
function updateTray(){
 if(!tray||closing)return;
 const primary=screen.getPrimaryDisplay();
 const opts=screen.getAllDisplays().filter(d=>d.id!==primary.id);
 const mode=demo?'DEMO':scene==='clock'?'STANDBY':'LIVE';
 const subtitle=statusNames[linkKind]||'请查看连接状态';
 const where=target?physical(target).join(' × '):'窗口';
 const entries=[
  {label:'MERIDIAN 1.1   /   '+mode+'   ·   '+where,enabled:false},
  {label:subtitle,enabled:false},
  {type:'separator'},
  {label:hidden?'显示仪表':'显示或定位仪表',click:show},
  {label:'隐藏到托盘',click:()=>{if(alive(win)){hidden=true;win.hide();send('control',{visible:false});updateTray()}}},
  {label:'显示位置',submenu:[
    {label:'自动识别 960 × 640 副屏',type:'radio',checked:!windowOnly&&preferred==='auto',click:()=>setTarget('auto')},
    {label:'普通窗口',type:'radio',checked:windowOnly||preferred==='window',click:()=>setTarget('window')},
    ...opts.map((d,i)=>({label:'副屏 '+(i+1)+'    '+physical(d).join(' × ')+'    '+String(d.label||'').slice(0,40),
       type:'radio',checked:!windowOnly&&preferred===String(d.id),click:()=>setTarget(String(d.id))}))
  ]},
  {type:'separator'},
  {label:'警示灯常亮（关闭量子与战斗联闪）',type:'checkbox',checked:steady,click:()=>{steady=!steady;persist();send('control',{visible:!hidden,steady});updateTray()}},
  {label:'设置遥测口令…',enabled:!demo,click:configure},
  {label:'重新连接',enabled:!demo,click:restartLink},
  {label:'预览 1.1 新动效 · 60 秒',click:()=>chooseMode(true,windowOnly,true)},
  {label:demo?'返回实时监控':'播放离线演示',click:()=>chooseMode(!demo,demo?false:windowOnly)},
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
 if(closing)return;
 const primary=screen.getPrimaryDisplay();
 const next=pick(screen.getAllDisplays(),primary,windowOnly?'window':preferred);
 const bounds=layout(next,primary);
 const signature=JSON.stringify([demo,next?.id,primary.id,bounds,next?.scaleFactor]);
 if(!force&&layoutSig===signature&&alive(win)){if(!hidden&&!win.isVisible())win.showInactive();updateTray();return}
 layoutSig=signature;target=next;loaded=false;
 const old=win;changing=true;win=null;if(alive(old))old.destroy();
 const normal=!target;
 scene='clock';monitorHardware();
 const w=new BrowserWindow({...bounds,useContentSize:true,show:false,backgroundColor:'#090B0D',
   frame:normal,focusable:normal,skipTaskbar:!normal,fullscreenable:false,autoHideMenuBar:true,
   maximizable:normal,minimizable:normal,resizable:normal,
   icon:path.join(root,'assets','icon.ico'),title:name+(demo?' DEMO':' LIVE'),
   webPreferences:webPreferences('preload.cjs')});
 win=w;changing=false;secureWindow(w);
 w.on('closed',()=>{if(w===win){win=null;if(!closing)app.quit()}});
 w.webContents.on('render-process-gone',(_e,detail)=>{
   if(closing||w!==win||detail.reason==='clean-exit')return;
   log('renderer stopped '+detail.reason);
   if(restarts++<2)setTimeout(()=>{if(w===win)place(true)},750);
   else {dialog.showErrorBox(name,'仪表绘制进程未能启动，请重新解压完整文件夹并查看本地日志。');app.quit()}
 });
 w.loadFile(path.join(ui,demo?'demo.html':'index.html'),demo&&highlights?{hash:'highlights'}:{}).then(()=>{
   if(w!==win||!alive(w))return;
   loaded=true;
   send('telemetry-status',{kind:linkKind});
   if(lastSample&&Date.now()-lastSample.at<4500)send('hardware',lastSample);
   if(latest&&!demo&&Date.now()-latest.timestamp<500)send('telemetry',latest);
   if(target){
     w.setBounds(bounds);w.setAlwaysOnTop(true,'pop-up-menu');w.setIgnoreMouseEvents(true);
     if(!hidden)w.showInactive()
   }else if(!hidden)w.showInactive();
   send('control',{visible:!hidden,steady});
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
 if(arg(args,'demo'))chooseMode(true,!arg(args,'screen'),arg(args,'highlights'));
 else if(arg(args,'live')||arg(args,'windowed'))chooseMode(false,arg(args,'windowed'));
 else show()
}
if(!app.requestSingleInstanceLock())app.quit();
else{
 app.on('second-instance',(_e,args)=>{app.whenReady().then(()=>handleSecond(args))});
 app.on('before-quit',()=>{closing=true;clearTimeout(screenTimer);link?.stop();hardware?.stop();tray?.destroy()});
 app.on('window-all-closed',()=>{if(!closing&&!changing&&!win)app.quit()});
 app.whenReady().then(()=>{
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
     if(target&&(screen.getPrimaryDisplay().id===target.id||!screen.getAllDisplays().some(d=>d.id===target.id)))win?.hide();
     clearTimeout(screenTimer);screenTimer=setTimeout(()=>place(),380);
   })
  }
  hardware=new HardwareSampler(s=>{lastSample=s;send('hardware',s)});
  hardware.start();place(true);restartLink();
  if(arg(process.argv,'configure'))configure()
 }).catch(err=>{log('startup '+err.name+' '+String(err.code||''));dialog.showErrorBox(name,'启动失败，请完整解压文件夹并查看本地日志。\n'+String(err.message).slice(0,200));app.exit(1)})
}
