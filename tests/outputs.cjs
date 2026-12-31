'use strict';
// Mock the Electron UI on Linux and Windows. Never open a hardware sensor or game account.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{createRequire}=require('node:module');
const {EventEmitter,once}=require('node:events');
const root=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'));
// The Linux package has no Windows shortcuts. Read those from the checkout.
const portable=process.env.MERIDIAN_TEST_APP&&!fs.existsSync(path.join(root,'../linux_start.sh'));
const dir=portable?path.resolve(root,'../../../Tools'):path.resolve(__dirname,'../launch');
const source=path.resolve(root,'src/main.cjs'),load=createRequire(source),WS=load('ws');
const noop=()=>{},flush=()=>new Promise(done=>setImmediate(done));
const primary={id:1,bounds:{width:1920,height:1080,x:0,y:0},workArea:{width:1920,height:1080,x:0,y:0}};
const aux={id:2,bounds:{width:768,height:512,x:1920,y:0},scaleFactor:1.25};
const cmd=name=>['MERIDIAN.exe',...fs.readFileSync(path.join(dir,name+'.cmd'),'utf8').match(/start "" .*?"%APP%" (.*)/)[1].trim().split(' ')];
async function wait(check,attempts=150){
 for(let i=0;i<attempts;i++){if(check())return;await new Promise(ok=>setTimeout(ok,10))}
 assert.ok(check(),'timeout waiting for local event')
}
async function fixture(t,name,clock=performance,{saved,single,trust,sensors,platform=sensors?'win32':undefined,transport}={}){
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'meridian-test-'));
 if(saved){
  const profile=path.join(home,'MERIDIAN Flight Instruments');
  fs.mkdirSync(profile);fs.writeFileSync(path.join(profile,'display.json'),JSON.stringify(saved))
 }
 let callbacks,full=false;let stopped=false,port=0;
 const handlers=new Map(),argv=value=>Array.isArray(value)?value:cmd(value);
 let menu=[],host,sampler,running=0,total=0,sampling=false;
 const windows=[],fail=[],app=Object.assign(new EventEmitter(),{
  getPath:()=>home,setName:noop,setAppUserModelId:noop,requestSingleInstanceLock:()=>true,
  whenReady:()=>Promise.resolve(),setPath:noop,exit:v=>fail.push(v),quit:()=>{stopped=true}
 });
 const ipcMain=Object.assign(new EventEmitter(),{handle:(k,f)=>handlers.set(k,f)});
 class Window extends EventEmitter{
  constructor(opts){super();this.opts=opts;this.webContents=Object.assign(new EventEmitter(),{isDestroyed:()=>!!this.dead,send:noop,setWindowOpenHandler:noop});windows.push(this)}
  isDestroyed(){return !!this.dead}
  close(){this.destroy()}
  destroy(){this.dead=true;this.emit('closed')}
  setBackgroundColor(){} setMenu(){} show(){this.shown=true} focus(){this.focused=true} setBounds(b){this.bounds=b}
  setFullScreen(v){assert.ok(this.bounds);assert.equal(this.opts.fullscreenable,true);this.full=v}
  setAlwaysOnTop(value,level){this.top=value&&level}
  setIgnoreMouseEvents(v){this.clickthrough=v}
  showInactive(){this.shownFullscreen=!!this.full}
  isMinimized(){return !!this.minimized} restore(){this.minimized=false} hide(){} isVisible(){return true}
  loadFile(file,extra){
   assert.ok(fs.existsSync(file)&&fs.existsSync(this.opts.webPreferences.preload));this.file=path.basename(file);this.hash=extra?.hash;return Promise.resolve()
  }
 }
 class Tray extends EventEmitter{setToolTip(){}displayBalloon(){fail.push("unexpected tray notification")}setContextMenu(v){menu=v}destroy(){}}
 const electron={app,BrowserWindow:Window,Tray,Menu:{buildFromTemplate:x=>x},ipcMain,
  nativeImage:{createFromPath:()=>({isEmpty:()=>false,resize:noop})},
  screen:Object.assign(new EventEmitter(),{getPrimaryDisplay:()=>primary,getAllDisplays:()=>single?[primary]:[primary,aux]}),dialog:{showErrorBox:(...a)=>fail.push(a)}};
 const shim=id=>{
  if(id==='electron')return electron;
  if(platform==='win32'&&id==='./flight-rates.cjs')return {createRates:()=>load(id).createRates(platform)};
  if(platform==='linux'&&id==='./sensor-manager.cjs'){
   // Record forbidden calls even if the caller swallows exceptions. Never launch a helper.
   const forbid=method=>()=>fail.push('Linux called SensorBridge.'+method);
   return {create:()=>({ensure:forbid('ensure'),observe:forbid('observe'),retry:forbid('retry')})}
  }
  if(sensors&&id==='./sensor-manager.cjs')return {create:o=>load(id).create({...o,...sensors})};
  if(trust&&id==='./remembered-display.cjs')return {RememberedDisplay:class{
   get saved(){return {address:'127.0.0.1',adapter:trust==='offline'?'Offline':'Loopback',until:Date.now()+60000,
     get port(){return trust==='moved'?1:port}}}
  }};
  if(id==='./hardware.cjs')return {HardwareSampler:class{constructor(cb){sampler=cb}start(value){sampling=true;full=value}stop(){sampling=false;full=false}}};
  if(id==='./telemetry/live-service.cjs')return {LiveService:class{
    constructor(x){callbacks=x;assert.equal(x.address,'127.0.0.1:2942')}
    start(){
     total++;running++;assert.equal(running,1);
     if(transport){
      this.client=new (load(id).LiveService)({...callbacks,...transport});
      this.client.start()
     }
    }
    stop(){this.client?.stop();running--;assert.equal(running,0)}
  }};
  if(id==='./mobile-host.cjs')return {networks:()=>[{name:'Loopback',address:'127.0.0.1',netmask:'255.0.0.0'}],
   MobileHost:class extends load(id).MobileHost{constructor(o){super(o);host=this}async open(row){
    if(trust==='failed')throw Error('simulated');
    const ok=await super.open(row,0);port=this.port;this.complete=true;return ok
   }}};
  return load(id)
 };
 t.after(()=>{app.emit('before-quit');fs.rmSync(home,{recursive:true,force:true});assert.equal(sampling,false);assert.equal(running,0);assert.ok(!host?.listening);assert.deepEqual(fail,[])});
 new Function('require','process','__dirname','performance',fs.readFileSync(source,'utf8'))(shim,{argv:argv(name),platform},path.dirname(source),clock);
 await flush();
 const windowsActive=()=>windows.filter(w=>!w.dead);
 const item=n=>menu.find(m=>m.label===n)||menu.find(m=>m.label?.startsWith(n));
 return {feed:v=>{callbacks.onFrame(v)},status:v=>callbacks.onStatus({kind:v}),home,ipcMain,fail,windows:windowsActive,sample:s=>sampler(s),screens:electron.screen,click:s=>{const entry=item(s);assert.ok(entry&&entry.enabled!==false,s);entry.click()},item,
  second:async name=>{app.emit('second-instance',{},argv(name));await flush()},
  quit:()=>stopped,panel:(w,...args)=>handlers.get('meridian-setup')({sender:w.webContents,senderFrame:{parent:null}},...args),
  full:()=>full,data:()=>({running,sampling,total}),host:()=>host}
}
test('default desktop: hide, restore, minimise, stop, remember both off',async t=>{
 const u=await fixture(t,'Start-Live');assert.equal(u.host(),undefined);const [w]=u.windows();
 assert.equal(w.file,'index.html');assert.equal(w.opts.width,768);
 assert.deepEqual(u.data(),{running:1,total:1,sampling:true});
 u.click('Hide to tray');assert.deepEqual(u.data(),{running:0,total:1,sampling:false});
 u.click('Show dashboard');assert.equal(u.data().running,1);
 w.emit('minimize');assert.equal(u.data().running,0);w.emit('restore');assert.equal(u.data().running,1);
 u.click('Desktop display');assert.equal(u.windows().length,0);assert.equal(u.data().sampling,false);
 const settings=JSON.parse(fs.readFileSync(path.join(u.home,'MERIDIAN Flight Instruments','display.json')));
 assert.equal(settings.desktop,false);assert.equal(settings.mobile,false)
});
test('mobile only, simultaneous use, idle, resume and independent shutdown',async t=>{
 const u=await fixture(t,'Start-Mobile');await wait(()=>u.host()?.ticket());
 const host=u.host();assert.deepEqual(u.windows().map(w=>w.file),['pair.html']);
 assert.deepEqual(u.data(),{running:0,total:0,sampling:false});
 const w=new WS(host.origin.replace('http:','ws:')+'/display',{origin:host.origin});await once(w,'open');
 w.send(JSON.stringify({pair:host.ticket().key}));const [raw]=await once(w,'message');const [type,hello]=JSON.parse(raw);
 assert.equal(type,'hello');assert.equal(hello.demo,false);
 assert.deepEqual(u.data(),{running:1,total:1,sampling:true});
 u.windows()[0].close();assert.ok(host.active);
 w.send('flight');await wait(()=>!u.data().sampling);
 u.click('Desktop display');assert.equal(u.windows().length,1);assert.deepEqual(u.data(),{running:1,total:1,sampling:true});
 const [display]=u.windows();u.ipcMain.emit('renderer-status',{sender:display.webContents},{id:'flight'});
 assert.equal(u.data().sampling,false);
 u.click('Desktop display');assert.deepEqual(u.data(),{running:1,total:1,sampling:false});assert.equal(u.windows().length,0);
 w.close();await wait(()=>!host.active&&u.data().running===0);
 const r=new WS(host.origin.replace('http:','ws:')+'/display',{origin:host.origin});await once(r,'open');r.send(JSON.stringify({resume:hello.key}));await once(r,'message');
 assert.equal(u.data().running,1);
 u.click('Desktop display');u.click('Phone & tablet');assert.equal(host.listening,false);
 assert.deepEqual(u.data(),{running:1,total:2,sampling:true});
 u.click('Desktop display');assert.deepEqual(u.data(),{running:0,total:2,sampling:false})
});
test('phone demonstration has no live subscription, second launcher can switch outputs',async t=>{
 const u=await fixture(t,'Start-Mobile-Demo');await wait(()=>u.host()?.ticket());
 assert.equal(u.host().state().tour,true);assert.equal(u.host().state().demo,true);assert.equal(u.data().total,0);
 u.windows()[0].close();assert.equal(u.host().listening,false);
 await u.second('Start-Desktop');assert.deepEqual(u.windows().map(w=>w.file),['index.html']);assert.equal(u.data().running,1);assert.ok(!u.item('Phone & tablet').checked);
 await u.second('Start-Mobile');await wait(()=>u.host()?.ticket());assert.equal(u.data().running,0);assert.equal(u.windows()[0].file,'pair.html');
 u.click('Phone & tablet');assert.ok(!u.host().listening);assert.equal(u.windows().length,0)
});
for(const n of ['Start-1.1-Demo','Start-Demo','Start-Demo-Screen','Start-Preview','Configure-Telemetry']){
 test('legacy launcher '+n,async t=>{
  const u=await fixture(t,n),w=u.windows()[0],demo=n.includes('Demo');
  assert.equal(w.file,demo?'demo.html':'index.html');assert.equal(u.data().running,demo?0:1);
  assert.equal(w.hash,n.includes('1.1')?'highlights':undefined);
  if(n==='Configure-Telemetry')assert.equal(u.windows().at(-1).file,'settings.html');
  assert.equal(u.host(),undefined)
 })
}

test('selected display uses OS fullscreen at 125% scaling, window and pairing stay normal',async t=>{
 const u=await fixture(t,'Start-Desktop');
 const [display]=u.windows();
 assert.deepEqual(display.bounds,aux.bounds);
 assert.equal(display.shownFullscreen,true);
 assert.equal(display.opts.focusable,false);assert.equal(display.opts.resizable,false);assert.equal(display.opts.frame,false);
 assert.equal(display.top,'pop-up-menu');assert.equal(display.clickthrough,true);
 u.item('Display location').submenu[1].click();await flush();
 const normal=u.windows()[0];
 assert.equal(normal.shownFullscreen,false);assert.equal(normal.opts.frame,false);
 assert.ok(normal.opts.webPreferences.additionalArguments.includes('--meridian-windowed'));
 assert.equal(normal.opts.fullscreenable,false);
 u.item('Display location').submenu[0].click();await flush();
 assert.equal(u.windows()[0].shownFullscreen,true);
 u.screens.getAllDisplays=()=>[primary];
 u.screens.emit('display-removed');
 await wait(()=>u.windows()[0]?.opts.webPreferences.additionalArguments.includes('--meridian-windowed'));
 assert.equal(u.windows()[0].shownFullscreen,false);
 await u.second('Start-Mobile');await wait(()=>u.host()?.ticket());
 assert.ok(!u.windows()[0].full)
});
test('Linux display | managed, resizable and mapped before fullscreen so the game keeps focus',async t=>{
 const u=await fixture(t,'Start-Desktop',performance,{platform:'linux'});
 const [display]=u.windows();
 assert.deepEqual(display.bounds,aux.bounds);assert.equal(display.full,true);
 assert.equal(display.opts.focusable,true);assert.equal(display.opts.resizable,true);
 assert.equal(display.shownFullscreen,false);assert.equal(display.shown,undefined);
 const entry=u.item('Display location').submenu[2];assert.match(entry.label,/^Display 2 \(right\) /);
 entry.click();await flush();
 assert.equal(u.windows()[0].full,true);assert.equal(u.item('Display location').submenu[2].checked,true);
 assert.equal(display.top,'pop-up-menu');assert.equal(display.clickthrough,true)
});
test('sensor guidance appears only while sampling and uses the current bridge state',async t=>{
 const u=await fixture(t,'Start-Live');
 u.sample({cpuSensorOk:false});assert.match(u.item('CPU readings').label,process.platform==='linux'?/CPU readings unavailable/:/Start-SensorBridge/);
 u.sample({cpuSensorOk:true,cpuPowerW:0});assert.match(u.item('CPU sensor').label,/Partial/);
 u.sample({cpuSensorOk:true,cpuPowerW:65,cpuTempC:41});assert.match(u.item('CPU sensor').label,/Connected/);
 u.ipcMain.emit('renderer-status',{sender:u.windows()[0].webContents},{id:'flight'});
 u.sample({cpuSensorOk:false});assert.equal(u.item('CPU '),undefined)
});


test('Recovery | an isolated crash gets a fresh retry budget and keeps one live subscription',async t=>{
 let ms=0;
 const u=await fixture(t,'Start-Live',{now:()=>ms});
 for(const stamp of [0,5000,70000]){
  ms=stamp;
  const [w]=u.windows();
  assert.ok(w);
  for(let i=0;i<2;i++)w.webContents.emit('render-process-gone',{}, {reason:'crashed',exitCode:1});
  await wait(()=>u.windows()[0]&&u.windows()[0]!==w);
  await flush();
  assert.equal(u.windows().length,1);
  assert.equal(u.data().running,1);
  assert.equal(u.data().total,1)
 }
});
test('Recovery | three rapid failures pause only desktop output and keep mobile available',async t=>{
 const u=await fixture(t,'Start-Live');
 u.click('Phone & tablet');await wait(()=>u.host()?.ticket());
 for(let i=1;i<=3;i++){
  const w=u.windows().find(x=>x.file==='index.html');
  w.webContents.emit('render-process-gone',{}, {reason:'oom',exitCode:2});
  await wait(()=>!u.windows().includes(w));await flush()
 }
 assert.equal(u.item('Desktop display').checked,false);
 assert.equal(u.host().listening,true);
 assert.equal(u.fail.length,1);
 assert.match(u.fail.shift()[1],/Desktop display/);
 u.click('Desktop display');await flush();
 assert.ok(u.windows().some(w=>w.file==='index.html'));
 assert.equal(u.data().running,1);
 u.click('Phone & tablet')
});
test('Recovery | disabling the display cancels a pending retry',async t=>{
 const u=await fixture(t,'Start-Live');
 u.windows()[0].webContents.emit('render-process-gone',{}, {reason:'crashed',exitCode:1});
 u.click('Desktop display');
 await new Promise(resolve=>setTimeout(resolve,900));
 assert.equal(u.windows().length,0);
 assert.equal(u.data().running,0)
});

const manual=['MERIDIAN.exe','--meridian-launcher'],login=[...manual,'--meridian-login'];
const configured={launcherSetup:1,desktop:true,mobile:false,target:'auto'};
const onlyPhone={...configured,desktop:false,mobile:true};
const disabled={...configured,desktop:false};
const summary=u=>u.windows().map(w=>w.file+(w.full?':aux':''));
for(const [label,saved,options,output] of [
 ['first run',undefined,{},[]],
 ['automatic secondary',configured,{},['index.html:aux']],
 ['window',{...configured,target:'window',desktopTheme:'light'},{},['index.html']],
 ['no matching secondary',configured,{single:true},['index.html']],
 ['all off',disabled,{},[]],
 ['unpaired mobile',onlyPhone,{},[]],
 ['trusted mobile',onlyPhone,{trust:'same'},[]],
 ['trusted dual',{...configured,mobile:true},{trust:'same'},['index.html:aux']],
 ['network missing',onlyPhone,{trust:'offline'},[]],
 ['port changed',onlyPhone,{trust:'moved'},[]],
 ['bind failure',onlyPhone,{trust:'failed'},[]]
]){
 for(const atLogin of [false,true])test('portable | '+label+' | '+(atLogin?'silent login':'manual'),async t=>{
   const u=await fixture(t,atLogin?login:manual,performance,{saved,...options});
   if(['same','moved'].includes(options.trust))await wait(()=>u.host()?.complete);
   await flush();
   assert.deepEqual(summary(u),atLogin?output:[...output,'setup.html']);
   assert.equal(u.data().running,Number(output.length>0));
   assert.equal(!!u.host()?.listening,options.trust==='same');
   assert.ok(!u.host()?.ticket());
   const before=u.data();
   await u.second(login);
   assert.deepEqual(summary(u),atLogin?output:[...output,'setup.html']);
   if(atLogin)await u.second(manual);
   const pane=u.windows().at(-1);
   assert.ok(pane.shown&&pane.focused&&pane.opts.x>=0&&pane.opts.x<primary.workArea.width);
   assert.equal((await u.panel(pane,'read')).first,!saved);
   pane.minimized=true;pane.focused=false;
   await u.second(manual);
   assert.ok(!pane.minimized&&pane.focused);
   assert.deepEqual(summary(u),[...output,'setup.html']);
   assert.deepEqual(u.data(),before);
   pane.close();
   assert.deepEqual(summary(u),output);
   assert.equal(u.quit(),!saved);assert.deepEqual(u.data(),before);
   assert.equal(!!u.host()?.listening,options.trust==='same')
 })
}
test('portable | reopen settings over a hidden dashboard without changing its state',async t=>{
 const u=await fixture(t,manual,performance,{saved:configured});
 const [screen,settings]=u.windows();
 settings.close();u.click('Hide to tray');
 await u.second(manual);assert.equal(u.windows()[0],screen);
 assert.deepEqual(summary(u),['index.html:aux','setup.html']);
 assert.equal(u.data().running,0)
});
test('portable | saving a mobile-only setup opens pairing, reopening settings keeps the session',async t=>{
 const u=await fixture(t,login,performance,{saved:onlyPhone});
 assert.deepEqual(summary(u),[]);await u.second(manual);
 const request={language:'en',theme:'dark',mode:'auto',desktop:false,mobile:true,target:'auto',steady:false};
 assert.equal(await u.panel(u.windows()[0],'save',request),'ok');
 await wait(()=>u.host()?.ticket());await flush();
 const host=u.host();assert.deepEqual(summary(u),['pair.html']);
 const socket=new WS(host.origin.replace('http:','ws:')+'/display',{origin:host.origin});
 t.after(()=>socket.terminate());
 await once(socket,'open');socket.send(JSON.stringify({pair:host.ticket().key}));await once(socket,'message');
 u.windows()[0].close();
 await u.second(manual);await u.second(manual);
 assert.deepEqual(summary(u),['setup.html']);
 assert.equal((await u.panel(u.windows()[0],'read')).paired,true);
 u.windows()[0].close();assert.equal(u.host(),host);assert.ok(host.active);
 assert.deepEqual(u.data(),{running:1,total:1,sampling:true});assert.equal(u.quit(),false);
 socket.close();await wait(()=>!host.active)
});
test('settings | open panel tracks mobile disconnect and resume without a second launch',async t=>{
 const u=await fixture(t,login,performance,{saved:onlyPhone});
 await u.second(manual);
 const request={language:'en',theme:'dark',mode:'auto',desktop:false,mobile:true,target:'auto',steady:false};
 assert.equal(await u.panel(u.windows()[0],'save',request),'ok');
 await wait(()=>u.host()?.ticket());
 const host=u.host();
 const connect=async auth=>{
  const ws=new WS(host.origin.replace('http:','ws:')+'/display',{origin:host.origin});
  t.after(()=>ws.terminate());
  await once(ws,'open');ws.send(JSON.stringify(auth));
  const [raw]=await once(ws,'message');const [op,hello]=JSON.parse(raw);
  assert.equal(op,'hello');return {ws,key:hello.key}
 };
 const first=await connect({pair:host.ticket().key});
 u.windows().find(w=>w.file==='pair.html')?.close();
 await u.second(manual);
 const w=u.windows().find(w=>w.file==='setup.html'),changes=[];
 assert.equal((await u.panel(w,'read')).paired,true);
 w.webContents.send=(topic,value)=>{if(topic==='meridian-paired')changes.push(value)};
 first.ws.close();await wait(()=>changes.length===1);
 assert.deepEqual(changes,[false]);
 const next=await connect({resume:first.key});await wait(()=>changes.length===2);
 assert.deepEqual(changes,[false,true]);
 assert.equal((await u.panel(w,'read')).paired,true);
 next.ws.close();await wait(()=>!host.active&&changes.length===3);assert.deepEqual(changes,[false,true,false])
});

const choices=['auto','sc','system','pin','pure'];

const req={language:'en',theme:'dark',desktop:true,mobile:true,target:'auto',steady:false};
const state=k=>({suite:k==='pin'?'auto':k==='pure'?'system':k,pin:['pure','pin'].includes(k)});
const fly=k=>['auto','sc'].includes(k),link=k=>fly(k)||k==='pin';
for(const a of choices)for(const b of choices)test('independent displays | '+a+' / '+b,async t=>{
 const u=await fixture(t,manual,performance,{saved:{launcherSetup:1,desktop:true,mobile:false,fullMode:'auto'}});
 const [w,p]=u.windows();const desktop=[],remote=[];
 w.webContents.send=(k,m)=>desktop.push([k,m]);
 const first=await u.panel(p,'read');assert.equal(first.independent,false);
 assert.equal(await u.panel(p,'save',{...req,mode:a,mobileMode:b,independent:true}),'ok');
 await wait(()=>u.host()?.ticket());
 const h=u.host(),ws=new WS(h.origin.replace('http:','ws:')+'/display',{origin:h.origin});
 t.after(()=>ws.terminate());
 await once(ws,'open');ws.on('message',v=>remote.push(JSON.parse(v)));ws.send(JSON.stringify({digits:h.ticket().digits}));
 await wait(()=>remote.length>0);
 const hello=remote[0][1],control=desktop.filter(x=>x[0]==='control').at(-1)[1];
 for(const [o,k] of [[hello,b],[control,a]])assert.deepEqual({suite:o.suite,pin:o.pin},state(k));
 assert.equal(u.data().running,Number(link(a)||link(b)));
 if(u.data().running){u.status('connected');u.feed({source:'live',timestamp:Date.now(),frameSeq:1,context:{game:'IN_GAME',epoch:1},telemetry:{fps:87,serverFps:12}})}
 u.sample({at:Date.now(),scForeground:true,cpuLoadPct:45});
 await wait(()=>remote.some(([k])=>k==='hardware'));
 for(const [out,k] of [[desktop,a],[remote,b]]){
  assert.equal(out.some(x=>x[0]==='telemetry'),fly(k));
  const data=out.find(x=>x[0]==='hardware')[1];
  assert.equal(data.serverFps??null,['pin','auto'].includes(k)?12:null);
  assert.equal(data.gameFps??null,['pin','auto'].includes(k)?87:null)
 }
 const saved=JSON.parse(fs.readFileSync(path.join(u.home,'MERIDIAN Flight Instruments','display.json')));
 assert.equal(saved.independent,true);assert.equal(saved.mobileMode,b);
 const next=await fixture(t,manual,performance,{saved});
 const view=await next.panel(next.windows().find(w=>w.file==='setup.html'),'read');
 assert.equal(view.mobileMode,b);assert.equal(view.mode,a);assert.equal(view.independent,true);
 // active is false during CLOSING, before the close handler recomputes demand.
 ws.close();await wait(()=>h.peer===null);assert.equal(u.data().running,Number(link(a)))
})
test('reject malformed settings',()=>{
 const accept=load('./launch-settings.cjs').accepted;
 for(const v of [{independent:1},{mobileMode:'bogus'},{mobileMode:null},{independent:'false'}])assert.equal(accept({...req,mode:'auto',...v},{rows:[]},'auto'),null)
})

test('Windows tray restarts an owned silent bridge, ignores double clicks and returns to connected',async t=>{
 const timers=[],procs=[];
 const sensors={check:()=>false,delay(fn){timers.push(fn);return {}},start(){
  const child=Object.assign(new EventEmitter(),{unref(){},requests:0,restart(){this.requests++}});
  procs.push(child);return child
 }};
 const u=await fixture(t,'Start-Live',performance,{sensors});
 u.sample({at:Date.now(),cpuSensorOk:true,cpuPowerW:null,cpuTempC:null});
 while(timers.length)timers.shift()();
 const item=u.item('CPU · No valid readings');assert.equal(item.enabled,true);
 item.click();item.click();assert.equal(procs[0].requests,1);
 assert.equal(u.item('CPU · Restarting').enabled,false);
 procs[0].emit('exit',7);while(timers.length)timers.shift()();
 assert.equal(procs.length,2);
 u.sample({at:Date.now(),cpuSensorOk:true,cpuPowerW:65,cpuTempC:41});
 assert.match(u.item('CPU sensor').label,/Connected/);
 assert.equal(u.item('CPU sensor').enabled,false)
});
test('phone-only live reconnect gets display progress on the same stream, never a synthetic start',async t=>{
 const u=await fixture(t,'Start-Mobile');await wait(()=>u.host()?.ticket());
 const host=u.host();
 async function open(auth){
  const ws=new WS(host.origin.replace('http:','ws:')+'/display',{origin:host.origin});
  t.after(()=>ws.terminate());await once(ws,'open');ws.send(JSON.stringify(auth));
  const [raw]=await once(ws,'message');return [ws,JSON.parse(raw)[1].key]
 }
 const [phone,key]=await open({pair:host.ticket().key});
 const feed=(state,remainingM)=>u.feed({source:'live',flags:{hasVehicle:true},context:{game:'IN_GAME',session:1,epoch:1},ship:{name:'400i'},quantum:{dest:'microTech',state,remainingM}});
 u.status('connected');feed('ALIGNING',10000);feed('TRAVELING',10000);
 phone.close();await wait(()=>!host.active);
 assert.equal(u.data().running,1);
 feed('TRAVELING',7000);
 const [again]=await open({resume:key});
 const message=once(again,'message');feed('TRAVELING',2500);
 const [op,model]=JSON.parse((await message)[0]);assert.equal(op,'telemetry');
 assert.equal(model.routeFraction,.75);assert.equal(model.quantum.remainingM,2500);
 assert.equal(u.data().total,1);
 again.close();await wait(()=>!host.active);feed('IDLE',null);
 await wait(()=>u.data().running===0)
});

// The loaded rate, tray and frame modules also read process.platform. Run this
// suite on a Linux host so the Electron shim and all transitive imports agree.
const linuxTest=(title,fn)=>test('Linux outputs | '+title,{
 skip:process.platform!=='linux'&&'needs native Linux modules',timeout:15000
},fn);
const live=(fps=80,serverFps=12)=>({
 source:'live',timestamp:Date.now(),frameSeq:1,context:{game:'IN_GAME',epoch:1},
 telemetry:{fps,serverFps,frameTime:1000/fps}
});
const sample=()=>({at:Date.now(),scForeground:false,focusSerial:4,cpuSensorOk:false});
const values=(messages,topic)=>messages.filter(([key])=>key===topic).map(([,value])=>value);
async function connectPhone(t,h,auth){
 const ws=new WS(h.origin.replace('http:','ws:')+'/display',{origin:h.origin});
 t.after(()=>ws.terminate());
 const messages=[];
 ws.on('message',raw=>messages.push(JSON.parse(raw)));
 await once(ws,'open');
 ws.send(JSON.stringify(auth));
 await wait(()=>messages.length);
 assert.equal(messages[0][0],'hello');
 return {ws,messages,hello:messages[0][1]}
}
async function linuxPair(t,a,b,transport){
 const {suite,pin}=state(a);
 const saved={...configured,fullMode:suite,fullPin:pin};
 const u=await fixture(t,['meridian','--meridian-launcher'],performance,{platform:'linux',saved,transport});
 const [w,p]=u.windows(),desktop=[];
 w.webContents.send=(...msg)=>desktop.push(msg);
 assert.equal((await u.panel(p,'read')).linux,true);
 assert.equal(await u.panel(p,'save',{...req,independent:true,mode:a,mobileMode:b}),'ok');
 await wait(()=>u.host()?.ticket());
 const h=u.host();
 assert.equal(u.data().total,Number(link(a)),'an invitation is not a viewer');
 const phone=await connectPhone(t,h,{pair:h.ticket().key});
 return {u,w,h,desktop,...phone}
}
function checkRates(s,fps=null,server=null){
 assert.equal(s.gameFps??null,fps);
 assert.equal(s.serverFps??null,server);
 assert.equal(s.frameMs??null,fps===null?null:1000/fps);
 assert.equal(s.serverLow,server!==null&&server<=15);
 assert.equal(s.lowFps??null,null);
 for(const key of ['sensorState','scForeground','focusSerial'])assert.ok(!(key in s),key)
}
for(const a of choices)for(const b of choices)linuxTest(a+' / '+b,async t=>{
 const {u,h,desktop,ws,messages,hello}=await linuxPair(t,a,b);
 const active=Number(link(a)||link(b));
 assert.deepEqual(u.data(),{running:active,total:active,sampling:true});
 assert.equal(u.full(),a!=='sc'||b!=='sc');
 const control=values(desktop,'control').at(-1);
 for(const [data,k] of [[control,a],[hello,b]])assert.deepEqual({suite:data.suite,pin:data.pin},state(k));
 if(active){u.status('connected');u.feed(live())}
 u.sample(sample());
 // The hardware message follows telemetry on the same ordered socket.
 await wait(()=>values(messages,'hardware').length);
 for(const [out,k] of [[desktop,a],[messages,b]]){
  assert.equal(values(out,'telemetry').length,Number(fly(k)),k);
  const s=values(out,'hardware').at(-1),rates=k==='auto'||k==='pin';
  checkRates(s,rates?80:null,rates?12:null);
  if(out===desktop)assert.equal(s.frameSource??null,rates?'SC':null)
 }
 if(u.full()){
  assert.doesNotMatch(u.item('Frame source').label,/ETW|RTSS/);
  const cpu=u.item('CPU readings');
  assert.equal(cpu.enabled,false);assert.doesNotMatch(cpu.label,/SensorBridge|\.cmd/i)
 }
 ws.close();await wait(()=>h.peer===null);
 assert.equal(u.data().running,Number(link(a)));
 assert.equal(u.full(),a!=='sc');
 u.click('Desktop display');
 assert.deepEqual(u.data(),{running:0,total:active,sampling:false})
});

linuxTest('last phone subscriber leaves and resumes without replaying cached FPS',async t=>{
 t.mock.timers.enable({apis:['Date'],now:Date.now()});
 const {u,h,ws,messages,hello,desktop}=await linuxPair(t,'system','pin');
 u.status('connected');u.feed(live());u.sample({...sample(),gpuLoadPct:73,cpuLoadPct:32});
 await wait(()=>values(messages,'hardware').length);
 checkRates(values(messages,'hardware').at(-1),80,12);
 ws.terminate();await wait(()=>h.peer===null);
 assert.deepEqual(u.data(),{running:0,total:1,sampling:true});
 const again=await connectPhone(t,h,{resume:hello.key});
 assert.deepEqual(u.data(),{running:1,total:2,sampling:true});
 assert.deepEqual([again.hello.suite,again.hello.pin],['auto',true]);
 u.sample(sample());
 u.status('connected');u.feed(live(100,20));u.sample(sample());
 await wait(()=>values(again.messages,'hardware').some(s=>s.gameFps===100));
 const frames=values(again.messages,'hardware');
 assert.equal(frames.length,3);
 assert.deepEqual([frames[0].gpuLoadPct,frames[0].cpuLoadPct],[73,32]);
 for(const s of frames.slice(0,-1))checkRates(s);
 checkRates(frames.at(-1),100,20);
 checkRates(values(desktop,'hardware').at(-1));
 assert.equal(values(again.messages,'telemetry').length,0)
});

linuxTest('freshness, menu and server warning transitions are isolated by route',async t=>{
 t.mock.timers.enable({apis:['Date'],now:Date.now()});
 const {u,desktop,messages}=await linuxPair(t,'pin','pure');
 u.status('connected');
 const cases=[
  [live(80,15),80,15],[live(100,17),100,17],[{...live(),timestamp:Date.now()-499},80,12],
  [{...live(),timestamp:Date.now()-500}],[{...live(),timestamp:Date.now()+60000}],
  [{...live(),context:{game:'IN_GAME',menuOpen:true}}],[{...live(),source:'demo'}],
  [live(),80,12]
 ];
 for(const [frame,fps,server] of cases){
  u.feed(frame);u.sample(sample());
  checkRates(values(desktop,'hardware').at(-1),fps,server)
 }
 await wait(()=>values(messages,'hardware').length===cases.length);
 for(const s of values(messages,'hardware'))checkRates(s);
 for(const out of [desktop,messages])assert.equal(values(out,'telemetry').length,0)
});

linuxTest('desktop flight remains subscribed across phone loss and a live mode switch',async t=>{
 const {u,w,h,ws,hello,desktop}=await linuxPair(t,'sc','pure');
 u.status('connected');
 u.ipcMain.emit('renderer-status',{sender:w.webContents},{id:'flight'});
 assert.equal(u.full(),true);
 ws.terminate();await wait(()=>h.peer===null);
 assert.deepEqual(u.data(),{running:1,total:1,sampling:false});
 const again=await connectPhone(t,h,{resume:hello.key});
 assert.equal(u.full(),true);
 u.feed(live());u.sample(sample());
 await wait(()=>values(again.messages,'hardware').length);
 checkRates(values(again.messages,'hardware').at(-1));
 assert.equal(values(again.messages,'telemetry').length,0);
 assert.equal(values(desktop,'telemetry').length,1);
 const choose=(side,prefix)=>u.item('Dashboard').submenu.find(x=>x.label===side)
  .submenu.find(x=>x.label.startsWith(prefix)).click();
 choose('Desktop','System · automatic');
 assert.equal(u.data().running,0);
 choose('Mobile','Performance +');
 assert.equal(u.data().running,1);
 u.status('connected');u.feed(live(100,18));u.sample(sample());
 await wait(()=>values(again.messages,'hardware').at(-1)?.gameFps===100);
 checkRates(values(again.messages,'hardware').at(-1),100,18);
 assert.equal(values(again.messages,'telemetry').length,0);
 assert.equal(u.data().total,2)
});

linuxTest('restoring a hidden desktop after link loss keeps hardware but drops SC readings',async t=>{
 t.mock.timers.enable({apis:['Date'],now:Date.now()});
 const {u,desktop}=await linuxPair(t,'pin','pure');
 u.status('connected');u.feed(live());u.sample({...sample(),gpuLoadPct:44});
 checkRates(values(desktop,'hardware').at(-1),80,12);
 u.click('Hide to tray');
 assert.equal(u.data().running,0);
 u.click('Show dashboard');
 const frames=values(desktop,'hardware');
 assert.equal(frames.length,2);
 assert.equal(frames[1].gpuLoadPct,44);
 checkRates(frames[1])
});

for(const [source,native] of [
 ['RTSS',{frameSource:'RTSS',gameFps:64,frameMs:15.625,lowFps:null}],
 ['DXGI',{frameSource:'DXGI / D3D9',gameFps:100,frameMs:10,lowFps:72}],
 ['SC fallback',{}]
])test('Windows outputs | drop stale SC counters on restore, preserve '+source+' input policy',async t=>{
 t.mock.timers.enable({apis:['Date'],now:Date.now()});
 const sensors={check:()=>true,start:()=>assert.fail('unexpected bridge launch')};
 const u=await fixture(t,manual,performance,{saved:configured,sensors});
 const [w,p]=u.windows(),out=[];
 assert.equal(await u.panel(p,'save',{...req,mode:'pin',independent:true,mobileMode:'pure'}),'ok');
 await wait(()=>u.host()?.ticket());
 await connectPhone(t,u.host(),{pair:u.host().ticket().key});
 w.webContents.send=(...msg)=>out.push(msg);
 u.status('connected');u.feed(live());
 const raw={...sample(),scForeground:true,gpuLoadPct:73,cpuLoadPct:32,...native};
 u.sample(raw);
 const first=values(out,'hardware').at(-1);
 assert.deepEqual([first.gameFps,first.serverFps,first.serverLow],[native.gameFps??80,12,true]);
 u.status('waiting_game');
 const before=values(out,'hardware').length;
 w.emit('minimize');w.emit('restore');
 const frames=values(out,'hardware');
 assert.equal(frames.length,before+1);
 const s=frames.at(-1);
 assert.deepEqual([s.serverFps,s.serverLow,s.gpuLoadPct,s.cpuLoadPct],[null,false,73,32]);
 for(const field of ['frameSource','gameFps','frameMs','lowFps'])assert.equal(s[field],native[field]??null,field);
 u.status('connected');u.feed(live(125,22));u.sample(raw);
 const next=values(out,'hardware').at(-1);
 assert.deepEqual([next.gameFps,next.serverFps,next.serverLow],[native.gameFps??125,22,false])
});

const {localGame,linuxSampler}=require('./helpers/linux-inputs.cjs');
linuxTest('gRPC stream end clears counters, reconnects once and accepts sequence 1 again',async t=>{
 const game=await localGame(t,root,load);
 const {u,desktop,messages}=await linuxPair(t,'pure','auto',game.transport);
 await wait(()=>game.calls.length===1,500);
 async function read(fps,server){
  game.write(fps,server);
  await wait(()=>values(messages,'telemetry').at(-1)?.telemetry.fps===fps);
  u.sample(sample());
  await wait(()=>values(messages,'hardware').at(-1)?.gameFps===fps);
  checkRates(values(messages,'hardware').at(-1),fps,server);
  checkRates(values(desktop,'hardware').at(-1));
  assert.equal(values(desktop,'telemetry').length,0)
 }
 await read(80,11);
 game.calls[0].end();
 await wait(()=>values(messages,'status').some(v=>v.kind==='waiting_game'));
 u.sample(sample());
 await wait(()=>values(messages,'hardware').length===2);
 checkRates(values(messages,'hardware').at(-1));
 await wait(()=>game.calls.length===2,600);
 await read(100,21);
 assert.equal(game.calls.length,2);
 assert.deepEqual(u.data(),{running:1,total:1,sampling:true});
 u.click('Phone & tablet');
 assert.equal(u.data().running,0);
 await wait(()=>game.calls[1].cancelled)
});

linuxTest('NVIDIA multi-GPU row reaches both outputs, expires and ignores late completion',async t=>{
 const {u,desktop,messages}=await linuxPair(t,'pin','system');
 u.status('connected');u.feed(live());
 const gpu=linuxSampler(t,root,u.sample);
 const csv='3, 15, 40, 32, 1024, 8192, 180, 915\n91, 164, 70, 60, 6000, 12288, 220, 2010';
 const first=gpu.pending.shift();
 assert.match(first.query,/clocks.current.graphics/);
 first.done(null,csv);
 await wait(()=>values(messages,'hardware').length===2);
 for(const out of [desktop,messages]){
  const s=values(out,'hardware').at(-1);
  assert.deepEqual([s.gpuLoadPct,s.gpuPowerW,s.gpuTempC,s.gpuMHz,s.gpuMemoryUsedMB,s.gpuMemoryTotalMB],
   [91,164,70,2010,6000,12288]);
  for(const f of ['cpuTempC','cpuPowerW','cpuFanRpm','sensorState'])assert.ok(s[f]==null)
 }
 checkRates(values(desktop,'hardware').at(-1),80,12);
 checkRates(values(messages,'hardware').at(-1));
 gpu.tick(5001);
 await wait(()=>values(messages,'hardware').length===3);
 for(const out of [desktop,messages]){
  const s=values(out,'hardware').at(-1);
  for(const k of ['gpuLoadPct','gpuMHz','gpuPowerW','gpuTempC','gpuMemoryUsedMB','gpuMemoryTotalMB'])assert.ok(s[k]==null,k)
 }
 gpu.stop();gpu.pending.shift().done(null,csv);
 assert.equal(values(desktop,'hardware').length,3)
});
linuxTest('NVIDIA fallback query, unavailable fields and no executable',t=>{
 const data=[],gpu=linuxSampler(t,root,s=>data.push(s));
 gpu.pending.shift().done(Error('unsupported clock'));
 gpu.tick(1000);
 const next=gpu.pending.shift();
 assert.doesNotMatch(next.query,/clocks.current.graphics/);
 next.done(null,'0, N/A, 36, Not Supported, 512, 8192, 180');
 const s=data.at(-1);
 assert.deepEqual([s.gpuLoadPct,s.gpuPowerW,s.gpuTempC,s.gpuMHz],[0,null,36,null]);
 const absent=linuxSampler(t,root,s=>data.push(s),false);
 absent.tick(1000);
 assert.equal(absent.pending.length,0);
 assert.equal(data.at(-1).gpuLoadPct,null)
});
