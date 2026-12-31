'use strict';
// Run against the generated Performance tree, never against the full checkout.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {EventEmitter,once}=require('node:events');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(process.argv[2]),main=path.join(root,'src/main.cjs');
const load=require('node:module').createRequire(main);
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const ui=p=>read('src/renderer/'+p);
const files=fs.readdirSync(path.join(root,'src'),{recursive:true}).map(p=>p.replaceAll('\\','/'));
const noop=()=>{};

test('Performance has only local dependencies and no flight providers or preload hooks',()=>{
 const pkg=load('../package.json');
 assert.equal(pkg.edition,'performance');
 assert.equal(pkg.productName,'MERIDIAN Performance');
 assert.deepEqual(Object.keys(pkg.dependencies).sort(),['qrcode-terminal','ws']);
 assert.deepEqual(fs.readdirSync(path.join(root,'node_modules')).sort(),['qrcode-terminal','ws']);
 assert.ok(!fs.existsSync(path.join(root,'data/sky')));
 for(const f of files){
  assert.doesNotMatch(f,/telemetry|boarding|fleet|flight|^settings-|^renderer\/settings\.|quantum|meridian_(nav|scm)/i);
  if(!/\.(c?js|html)$/.test(f))continue;
  const source=read('src/'+f);
  assert.doesNotMatch(source,/\bLiveService\b|@grpc|telemetry-auth|onTelemetry|server FPS|Star Citizen|星际公民|@flight/i);
  if(f.endsWith('.html'))continue;
  new vm.Script(source,{filename:f});
  for(const [,dep] of source.matchAll(/require\(['"](\.\.?\/[^'"]+)['"]\)/g)){
   assert.ok(fs.existsSync(path.resolve(root,'src',path.dirname(f),dep)),f+' requires '+dep)
  }
 }
 assert.doesNotMatch(read('tools/frames/FrameReader.cs'),/starcitizen|scPid/i)
});

test('Stale settings and legacy switches cannot select a game or change the shared profile',async()=>{
 for(const argv of [[],['--flight-only','--configure'],['--demo','--full-demo','--random-boarding'],['--system','--pin']]){
  let folder,id,menu;
  const electron={
   app:{setName:noop,setAppUserModelId:v=>id=v,setPath:(_,v)=>folder=v,getPath:()=>'/mock',
    requestSingleInstanceLock:()=>false,quit:noop},
   screen:{getPrimaryDisplay:()=>({id:1}),getAllDisplays:()=>[{id:1}]},Menu:{buildFromTemplate:items=>items}
  };
  const fakeFs={mkdirSync:noop,readFileSync:f=>{
   assert.equal(path.basename(f),'display.json');return '{"fullMode":"sc","launcherSetup":1}'
  }};
  const env=vm.createContext({__dirname:path.dirname(main),process:{argv},trayStub:{setToolTip:noop,setContextMenu:t=>menu=t},
   require:k=>k==='electron'?electron:k==='node:fs'?fakeFs:k==='./hardware.cjs'?{}:load(k)});
  const run=code=>vm.runInContext(code,env);
  run(read('src/main.cjs'));run('tray=trayStub;updateTray()');
  assert.equal(path.basename(folder),'MERIDIAN Performance');
  assert.equal(id,'Meridian.Performance.Desktop');
  assert.equal(run('suite'),'system');
  assert.equal(run('pin'),argv.includes('--pin'));
  assert.equal(run('study'),argv.includes('--demo')?'system':'');
  assert.doesNotMatch(JSON.stringify(menu),/Star Citizen|telemetry|boarding|flight|server FPS|passphrase/i);
  assert.equal(menu.find(i=>i.label==='Dashboard').submenu.length,2);
  run('panel={webContents:{},isDestroyed:()=>false};const event={sender:panel.webContents,senderFrame:{parent:null}}');
  assert.equal(await run("panelRequest(event,'telemetry')"),'denied');
  for(const k of ['auto','sc','pin'])assert.equal(await run("panelRequest(event,'save',{mode:'"+k+"'})"),'invalid')
 }
});

for(const login of [false,true])test('Performance | Windows permission and private phone readings · '+(login?'sign-in':'manual'),async()=>{
 const timers=[],children=[];
 let feed,menu,details,wire;
 const sensor={check:()=>false,delay:fn=>timers.push(fn),start(force,atLogin){
  const child=Object.assign(new EventEmitter(),{stdout:new EventEmitter(),unref:noop,force,atLogin,
   restart:()=>assert.fail('Cannot restart an unconfirmed helper')});
  children.push(child);return child
 }};
 const electron={
  app:{on:noop,getPath:()=>'/mock',setName:noop,setPath:noop,setAppUserModelId:noop,
   requestSingleInstanceLock:()=>true,whenReady:()=>Promise.resolve()},
  ipcMain:{on:noop,handle:noop},screen:{on:noop,getPrimaryDisplay:()=>({id:1}),getAllDisplays:()=>[]},
  nativeImage:{createFromPath:()=>({isEmpty:()=>true})},Menu:{buildFromTemplate:items=>items},
  Tray:class{on(){}setToolTip(){}setContextMenu(items){menu=items}},
  dialog:{showMessageBox:async box=>{details=box;return {response:0}},showErrorBox:assert.fail}
 };
 // Drive the generated sampler callback and the real phone projection without opening a port.
 const phone={active:true,idle:true,sample:load('./mobile-host.cjs').MobileHost.prototype.sample,
  send:(type,data)=>{assert.equal(type,'hardware');wire=data}};
 const mocks={electron,'node:fs':{mkdirSync:noop,existsSync:()=>false,appendFileSync:noop,readFileSync:()=>'{"desktop":false}'},
  './hardware.cjs':{HardwareSampler:class{constructor(cb){feed=cb}start(full){this.full=full}stop(){}}},
  './sensor-manager.cjs':{create:opts=>load('./sensor-manager.cjs').create({...opts,...sensor})}};
 const env=vm.createContext({__dirname:path.dirname(main),process:{argv:login?['--meridian-login']:[],platform:'win32'},phone,
  require:key=>mocks[key]||load(key)});
 await vm.runInContext(read('src/main.cjs'),env);
 vm.runInContext('bridge=phone;sync()',env);
 const item=s=>menu.find(row=>row.label?.startsWith(s)),cpu=()=>item('CPU '),diag=()=>item('SensorBridge diagnostics');
 const sample=values=>feed({at:Date.now(),cpuSensorOk:!!values,zone:'internet',signature:'unsigned',
  errorCode:123,diagnostics:{path:'private'},...values});
 if(login){
  assert.equal(children.length,0);timers.shift()();
  assert.equal(children[0].atLogin,true);
  children[0].stdout.emit('data','SENSOR/1 trust internet unknown\n');children[0].emit('close',11);
  while(timers.length)timers.shift()();
  sample();assert.deepEqual(wire,{rateRevision:1,sensorState:'review'});
  const start=cpu();assert.match(start.label,/Start SensorBridge/);start.click();start.click();
  assert.equal(children.length,2);assert.equal(children[1].atLogin,false);assert.equal(children[1].force,false);
  children[1].emit('close',10);sample();
  assert.deepEqual(wire,{rateRevision:1,sensorState:'integrity'});assert.match(cpu().label,/file check failed/);
  await diag().click();assert.match(details.detail,/No permission was requested/);
  return
 }
 assert.equal(children[0].atLogin,false);
 children[0].stdout.emit('data','SENSOR/1 trust internet unsigned\nSENSOR/1 requesting\n');
 while(timers.length)timers.shift()();
 sample();
 assert.match(cpu().label,/Check Windows prompt/);assert.equal(cpu().enabled,false);
 cpu().click();assert.equal(children.length,1);
 await diag().click();assert.match(details.detail,/Internet marker present/);assert.match(details.detail,/Unsigned/);
 assert.deepEqual(wire,{rateRevision:1,sensorState:'marked'});
 children[0].emit('close',4);
 const retry=cpu();assert.match(retry.label,/Permission declined.*Retry/);assert.equal(retry.enabled,true);
 retry.click();retry.click();assert.equal(children.length,2);
 children[1].stdout.emit('data','SENSOR/1 started\n');
 sample({cpuTempC:52});assert.match(cpu().label,/Partial readings/);
 assert.deepEqual(wire,{rateRevision:1,sensorState:'ready',cpuTempC:52});
 sample({cpuTempC:54,cpuPowerW:39});assert.match(cpu().label,/Connected/);
 assert.equal(cpu().enabled,false);assert.equal(diag(),undefined);
 assert.deepEqual(wire,{rateRevision:1,sensorState:'ready',cpuTempC:54,cpuPowerW:39})
});

test('Local samples retain foreground FPS and discard process and server fields',()=>{
 const meter=load('./rates.cjs').createRates(),{hardware,gauges}=load('./mobile-model.cjs');
 assert.equal(gauges,undefined);
 const sample={frameSource:'ETW',gameFps:83,frameMs:12,focusSerial:4,cpuLoadPct:37,serverFps:9,serverLow:true,scForeground:true};
 const a=meter.merge(sample);
 assert.equal(a.gameFps,83);assert.equal(a.rateRevision,meter.merge(sample).rateRevision);
 assert.notEqual(a.rateRevision,meter.merge({...sample,focusSerial:5}).rateRevision);
 for(const msg of [a,hardware(sample)]){
  assert.equal(msg.gameFps,83);
  for(const key of ['serverFps','serverLow','focusSerial','scForeground'])assert.ok(!(key in msg))
 }
});

test('Setup draws every clock and performance chapter in both themes',()=>{
 const canvasContext=new Proxy({measureText:v=>({width:String(v).length*12}),createLinearGradient:()=>({addColorStop:noop})},
  {get:(obj,key)=>obj[key]??noop});
 const canvas={parentNode:true,width:960,height:640,getContext:()=>canvasContext};
 const document={getElementById:()=>canvas,createElement:()=>canvas,body:{dataset:{mode:'demo'}}};
 const ctx=vm.createContext({document,window:{},Path2D:class{},performance,console});
 const run=s=>vm.runInContext(s,ctx);
 assert.doesNotMatch(ui('setup.html'),/id="(?:telemetry|split|mobileMode)"/);
 for(const [,f] of ui('setup.html').matchAll(/<script src="([^"]+)"/g)){
  if(f!=='setup.js')vm.runInContext(ui(f),ctx,{filename:f})
 }
 assert.equal(run('Object.keys(SetupPreview.clips).join()'),'system,pure');
 for(const theme of ['light','dark']){
  run("DisplayTheme.set('"+theme+"')");
  for(const mode of ['system','pure']){
   const frames=run("SetupPreview.clips."+mode+".points.map(p=>SetupPreview.paint('"+mode+"',p.at))");
   assert.equal(frames.includes('stand'),mode==='system');
   for(const key of ['game','cpu','gpu','ram','both'])assert.ok(frames.includes(key),key)
  }
 }
});

for(const demo of [false,true])test('Loopback pairing, script allowlist and session restore · '+(demo?'DEMO':'LIVE'),{timeout:12000},async t=>{
 const {MobileHost}=load('./mobile-host.cjs'),WebSocket=load('ws');
 const host=new MobileHost({state:()=>({demo,suite:'system',pin:true,study:demo?'system':''})});
 t.after(()=>host.stop());
 await host.open({address:'127.0.0.1',netmask:'255.0.0.0'},0);
 assert.equal(typeof host.frame,'undefined');
 const ticket=host.invite();
 async function connect(auth){
  const socket=new WebSocket(host.origin.replace('http:','ws:')+'/display',{origin:host.origin});
  await once(socket,'open');
  const next=once(socket,'message');socket.send(JSON.stringify(auth));
  const [kind,payload]=JSON.parse((await next)[0]);
  assert.equal(kind,'hello');
  assert.equal(payload.suite,'system');
  assert.equal(payload.code.at(-1),'v5/mobile-player.js');
  assert.equal(payload.code.includes('v5/feed.js'),demo);
  for(const script of payload.code)assert.ok(files.includes('renderer/'+script));
  return {socket,payload}
 }
 const {socket,payload}=await connect(demo?{pair:ticket.key}:{digits:ticket.digits});
 for(const file of ['flight-display','boarding','fleet','director']){
  const r=await fetch(host.origin+'/v5/'+file+'.js');
  assert.equal(r.status,404);await r.text()
 }
 const closed=once(socket,'close');socket.close();await closed;
 const next=await connect({resume:payload.key});
 next.socket.terminate()
});
