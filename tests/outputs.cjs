'use strict';
// Mock the Electron UI on Linux and Windows. Never open a hardware sensor or game account.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{createRequire}=require('node:module');
const {EventEmitter,once}=require('node:events');
const root=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'));
const dir=process.env.MERIDIAN_TEST_APP?path.resolve(root,'../../../Tools'):path.resolve(root,'../launch');
const source=path.resolve(root,'src/main.cjs'),load=createRequire(source),WS=load('ws');
const noop=()=>{},flush=()=>new Promise(done=>setImmediate(done));
const primary={id:1,bounds:{width:1920,height:1080,x:0,y:0},workArea:{width:1920,height:1080,x:0,y:0}};
const aux={id:2,bounds:{width:768,height:512,x:1920,y:0},scaleFactor:1.25};
const cmd=name=>['MERIDIAN.exe',...fs.readFileSync(path.join(dir,name+'.cmd'),'utf8').match(/start "" .*?"%APP%" (.*)/)[1].trim().split(' ')];
async function wait(check){
 for(let i=0;i<150;i++){if(check())return;await new Promise(ok=>setTimeout(ok,10))}
 assert.ok(check(),'timeout waiting for local event')
}
async function fixture(t,name,clock=performance,{saved,single,trust,sensors}={}){
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'meridian-test-'));
 if(saved){
  const profile=path.join(home,'MERIDIAN Flight Instruments');
  fs.mkdirSync(profile);fs.writeFileSync(path.join(profile,'display.json'),JSON.stringify(saved))
 }
 let callbacks;let stopped=false,port=0;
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
  if(sensors&&id==='./flight-rates.cjs')return {createRates:()=>load(id).createRates('win32')};
  if(sensors&&id==='./sensor-manager.cjs')return {create:o=>load(id).create({...o,...sensors})};
  if(trust&&id==='./remembered-display.cjs')return {RememberedDisplay:class{
   get saved(){return {address:'127.0.0.1',adapter:trust==='offline'?'Offline':'Loopback',until:Date.now()+60000,
     get port(){return trust==='moved'?1:port}}}
  }};
  if(id==='./hardware.cjs')return {HardwareSampler:class{constructor(cb){sampler=cb}start(full){this.full=full;sampling=true}stop(){this.full=false;sampling=false}}};
  if(id==='./telemetry/live-service.cjs')return {LiveService:class{
    constructor(x){callbacks=x;assert.equal(x.address,'127.0.0.1:2942')}
    start(){total++;running++;assert.equal(running,1)}
    stop(){running--;assert.equal(running,0)}
  }};
  if(id==='./mobile-host.cjs')return {networks:()=>[{name:'Loopback',address:'127.0.0.1',netmask:'255.0.0.0'}],
   MobileHost:class extends load(id).MobileHost{constructor(o){super(o);host=this}async open(row){
    if(trust==='failed')throw Error('simulated');
    const ok=await super.open(row,0);port=this.port;this.complete=true;return ok
   }}};
  return load(id)
 };
 t.after(()=>{app.emit('before-quit');fs.rmSync(home,{recursive:true,force:true});assert.equal(sampling,false);assert.equal(running,0);assert.ok(!host?.listening);assert.deepEqual(fail,[])});
 new Function('require','process','__dirname','performance',fs.readFileSync(source,'utf8'))(shim,{argv:argv(name),platform:sensors?"win32":undefined},path.dirname(source),clock);
 await flush();
 const windowsActive=()=>windows.filter(w=>!w.dead);
 const item=n=>menu.find(m=>m.label?.startsWith(n));
 return {feed:v=>{callbacks.onFrame(v)},status:v=>callbacks.onStatus({kind:v}),home,ipcMain,fail,windows:windowsActive,sample:s=>sampler(s),screens:electron.screen,click:s=>{const entry=item(s);assert.ok(entry&&entry.enabled!==false,s);entry.click()},item,
  second:async name=>{app.emit('second-instance',{},argv(name));await flush()},
  quit:()=>stopped,panel:(w,...args)=>handlers.get('meridian-setup')({sender:w.webContents,senderFrame:{parent:null}},...args),
  data:()=>({running,sampling,total}),host:()=>host}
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
 assert.equal(display.opts.focusable,false);assert.equal(display.opts.frame,false);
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
test('sensor guidance appears only while sampling and uses the current bridge state',async t=>{
 const u=await fixture(t,'Start-Live');
 u.sample({cpuSensorOk:false});assert.match(u.item('CPU readings').label,/Start-SensorBridge/);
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
  const child=Object.assign(new EventEmitter(),{stdout:new (require('node:stream').PassThrough)(),unref(){},requests:0,restart(){this.requests++}});
  procs.push(child);return child
 }};
 const u=await fixture(t,'Start-Live',performance,{sensors});
 u.sample({at:Date.now(),cpuSensorOk:true,cpuPowerW:null,cpuTempC:null});
 procs[0].stdout.write('SENSOR/1 started\n');
 while(timers.length)timers.shift()();
 const item=u.item('CPU · Helper running, no valid readings');assert.equal(item.enabled,true);
 item.click();item.click();assert.equal(procs[0].requests,1);
 assert.equal(u.item('CPU · Restarting').enabled,false);
 procs[0].emit('close',7);while(timers.length)timers.shift()();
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

test('Windows tray | pending download shows diagnostics without a bogus restart action',async t=>{
 const timers=[],procs=[];
 const sensors={check:()=>false,delay(fn){timers.push(fn);return {}},start(){
  const child=Object.assign(new EventEmitter(),{stdout:new (require('node:stream').PassThrough)(),unref(){},restart(){assert.fail('unconfirmed helper')}});
  procs.push(child);return child
 }};
 const u=await fixture(t,'Start-Live',performance,{sensors});
 u.sample({at:Date.now(),cpuSensorOk:false});
 const p=procs[0];p.stdout.write('SENSOR/1 trust internet unsigned\nSENSOR/1 requesting\n');
 while(timers.length)timers.shift()();
 const item=u.item('CPU · Check Windows prompt');assert.equal(item.enabled,false);
 assert.doesNotMatch(item.label,/Restart/);assert.ok(u.item('SensorBridge diagnostics'));
 p.stdout.write('SENSOR/1 started\n');
 u.sample({at:Date.now(),cpuSensorOk:true,cpuTempC:52,cpuPowerW:39});
 while(timers.length)timers.shift()();
 assert.match(u.item('CPU sensor').label,/Connected/);assert.equal(u.item('SensorBridge diagnostics'),undefined);
 assert.equal(procs.length,1)
});

for(const n of ['Start-Full-Demo','Start-System-Demo','Start-Demo','Start-Fleet-Demo','Start-Horizon-Demo',
 'Start-Random-Boarding','Start-1.1-Demo','Start-Demo-Screen','Start-Horizon-Screen','Start-Random-Boarding-Screen']){
 test('Offline desktop shortcut | '+n+' ignores saved phone output',async t=>{
  const saved={launcherSetup:1,desktop:false,mobile:true,fullMode:'system',target:'window'};
  const u=await fixture(t,n,performance,{saved,trust:'online',sensors:{start(){assert.fail('unexpected sensor request')}}});
  assert.equal(u.host(),undefined);
  assert.equal(u.data().total,0);
  assert.deepEqual(u.windows().map(w=>w.file),['demo.html']);
  const profile=path.join(u.home,'MERIDIAN Flight Instruments','display.json');
  assert.deepEqual(JSON.parse(fs.readFileSync(profile)),saved)
 })
}

test('Windows tray | sign-in review stays actionable until the user starts the helper',async t=>{
 const timers=[],procs=[];
 const sensors={check:()=>false,delay(fn){timers.push(fn);return {}},start(force,atLogin){
  const child=Object.assign(new EventEmitter(),{stdout:new (require('node:stream').PassThrough)(),unref(){},force,atLogin});
  procs.push(child);return child
 }};
 const u=await fixture(t,login,performance,{saved:configured,sensors});
 u.sample({at:Date.now(),cpuSensorOk:false});
 assert.equal(procs.length,0);
 timers.shift()();
 assert.equal(procs[0].atLogin,true);assert.equal(procs[0].force,false);
 procs[0].stdout.write('SENSOR/1 trust internet unknown\n');procs[0].emit('close',11);
 while(timers.length)timers.shift()();
 u.sample({at:Date.now(),cpuSensorOk:false});
 const item=u.item('CPU · Verify file origin');
 assert.match(item.label,/Start SensorBridge/);assert.ok(item.enabled);
 assert.equal(procs.length,1);item.click();item.click();
 assert.equal(procs.length,2);assert.equal(procs[1].atLogin,false);assert.equal(procs[1].force,false);
 procs[1].stdout.write('SENSOR/1 requesting\n');procs[1].emit('close',4);
 while(timers.length)timers.shift()();
 assert.ok(u.item('CPU · Permission declined').enabled);assert.equal(procs.length,2)
});
