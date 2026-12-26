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
async function fixture(t,name,clock=performance){
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'meridian-test-'));
 let menu=[],host,sampler,running=0,total=0,sampling=false;
 const windows=[],fail=[],app=Object.assign(new EventEmitter(),{
  getPath:()=>home,setName:noop,setAppUserModelId:noop,requestSingleInstanceLock:()=>true,
  whenReady:()=>Promise.resolve(),setPath:noop,exit:v=>fail.push(v),quit:noop
 });
 const ipcMain=Object.assign(new EventEmitter(),{handle:noop});
 class Window extends EventEmitter{
  constructor(opts){super();this.opts=opts;this.webContents=Object.assign(new EventEmitter(),{isDestroyed:()=>!!this.dead,send:noop,setWindowOpenHandler:noop});windows.push(this)}
  isDestroyed(){return !!this.dead}
  close(){this.destroy()}
  destroy(){this.dead=true;this.emit('closed')}
  setMenu(){} show(){} focus(){} setBounds(b){this.bounds=b}
  setFullScreen(v){assert.ok(this.bounds);assert.equal(this.opts.fullscreenable,true);this.full=v}
  setAlwaysOnTop(value,level){this.top=value&&level}
  setIgnoreMouseEvents(v){this.clickthrough=v}
  showInactive(){this.shownFullscreen=!!this.full}
  isMinimized(){return false} restore(){} hide(){} isVisible(){return true}
  loadFile(file,extra){
   assert.ok(fs.existsSync(file)&&fs.existsSync(this.opts.webPreferences.preload));this.file=path.basename(file);this.hash=extra?.hash;return Promise.resolve()
  }
 }
 class Tray extends EventEmitter{setToolTip(){}setContextMenu(v){menu=v}destroy(){}}
 const electron={app,BrowserWindow:Window,Tray,Menu:{buildFromTemplate:x=>x},ipcMain,
  nativeImage:{createFromPath:()=>({isEmpty:()=>false,resize:noop})},
  screen:Object.assign(new EventEmitter(),{getPrimaryDisplay:()=>primary,getAllDisplays:()=>[primary,aux]}),dialog:{showErrorBox:(...a)=>fail.push(a)}};
 const shim=id=>{
  if(id==='electron')return electron;
  if(id==='./hardware.cjs')return {HardwareSampler:class{constructor(cb){sampler=cb}start(){sampling=true}stop(){sampling=false}}};
  if(id==='./telemetry/live-service.cjs')return {LiveService:class{
    constructor(x){assert.equal(x.address,'127.0.0.1:2942')}
    start(){total++;running++;assert.equal(running,1)}
    stop(){running--;assert.equal(running,0)}
  }};
  if(id==='./mobile-host.cjs')return {networks:()=>[{name:'Loopback',address:'127.0.0.1',netmask:'255.0.0.0'}],
   MobileHost:class extends load(id).MobileHost{constructor(o){super(o);host=this}open(row){return super.open(row,0)}}};
  return load(id)
 };
 t.after(()=>{app.emit('before-quit');fs.rmSync(home,{recursive:true,force:true});assert.equal(sampling,false);assert.equal(running,0);assert.ok(!host?.listening);assert.deepEqual(fail,[])});
 new Function('require','process','__dirname','performance',fs.readFileSync(source,'utf8'))(shim,{argv:cmd(name)},path.dirname(source),clock);
 await flush();
 const windowsActive=()=>windows.filter(w=>!w.dead);
 const item=n=>menu.find(m=>m.label?.startsWith(n));
 return {home,ipcMain,fail,windows:windowsActive,sample:s=>sampler(s),screens:electron.screen,click:s=>{const entry=item(s);assert.ok(entry&&entry.enabled!==false,s);entry.click()},item,
  second:async name=>{app.emit('second-instance',{},cmd(name));await flush()},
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
