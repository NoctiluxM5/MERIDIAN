'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path'),os=require('node:os'),fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const app=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'));
const load=name=>require(path.join(app,'src',name+'.cjs'));
const {createRates,frameStatus}=load('flight-rates');
const {storageReady}=load('telemetry-storage');
const {linuxLookup}=load('telemetry/profile-search');
const {gpuRow,resolveGpuPath}=load('hardware');
const {createAutoStart}=load('auto-start');
const model={source:'live',timestamp:1000,context:{game:'IN_GAME',epoch:4},telemetry:{fps:80,serverFps:11,frameTime:12.5}};
test('Linux performance | fresh SC counters reach both displays without a Windows probe',()=>{
 const rates=createRates('linux');
 const sample=rates.merge({scForeground:false},model,1001);
 assert.equal(sample.frameSource,'SC');
 assert.equal(sample.gameFps,80);assert.equal(sample.frameMs,12.5);
 assert.equal(sample.lowFps,null);assert.equal(sample.serverFps,11);assert.equal(sample.serverLow,true);
 assert.equal('scForeground' in sample,false);
 assert.equal(frameStatus(sample,false,'linux'),'SC telemetry');
 assert.equal(load('mobile-model').hardware(sample).serverFps,11);
 assert.ok(!frameStatus(null,false,'linux').includes('ETW'));
 const stale=rates.merge({},model,1500);
 assert.notEqual(stale.rateRevision,sample.rateRevision);
 assert.equal(stale.serverFps,null);assert.equal(stale.serverLow,false);
 assert.ok(stale.gameFps==null)
});
test('Linux performance | no stale, future, demo, menu or fabricated counters',()=>{
 for(const changed of [{source:'demo'},{timestamp:2000},{timestamp:0},{context:{game:'LOADING'}},
   {context:{game:'IN_GAME',menuOpen:true}},{telemetry:{fps:0,serverFps:NaN}}]){
  const x=createRates('linux').merge({gameFps:null},{...model,...changed},1100);
  assert.equal(x.gameFps,null);assert.equal(x.serverFps,null)
 }
 const one=createRates('linux').merge({},{...model,telemetry:{fps:68}},1100);
 assert.equal(one.gameFps,68);assert.equal(one.frameMs,null);assert.equal(one.serverFps,null)
});
test('Windows performance | retain foreground checks, native presents and multi-GPU rows',()=>{
 const r=createRates('win32');
 assert.equal(r.merge({scForeground:false},model,1100).serverFps,null);
 const x=r.merge({scForeground:true,frameSource:'RTSS',gameFps:64,frameMs:15.625},model,1120);
 assert.equal(x.gameFps,64);assert.equal(x.frameSource,'RTSS');assert.equal(x.serverFps,11);
 const g=gpuRow('10,22,33,45,900,2048,150,1000\n95,122,80,90,1200,4096,220,2100');
 assert.equal(g.clock,2100);assert.equal(g.memTotalMB,4096);
 assert.equal(resolveGpuPath('linux',{PATH:'.:./bin:bin:/absolute'},()=>true),'/absolute/nvidia-smi')
});
test('Linux storage | refuse missing, failing, plaintext and unknown providers',()=>{
 for(const name of ['basic_text','unknown','',undefined,'new_backend','kwallet','kwallet5','kwallet6','gnome_libsecret']){
  const provider={isEncryptionAvailable:()=>true,getSelectedStorageBackend:()=>name};
  assert.equal(storageReady(provider,'linux'),['kwallet','kwallet5','kwallet6','gnome_libsecret'].includes(name))
 }
 const base={isEncryptionAvailable:()=>true};
 assert.equal(storageReady(base,'linux'),false);
 assert.equal(storageReady({...base,getSelectedStorageBackend(){throw Error()}},'linux'),false);
 assert.equal(storageReady({isEncryptionAvailable:()=>false,getSelectedStorageBackend:()=>'kwallet6'},'linux'),false);
 assert.equal(storageReady(base,'win32'),true)
});
test('Startup | packaged Windows login remains reversible and Linux never changes login settings',()=>{
 let on=false,writes=0;
 const fake={isPackaged:true,getLoginItemSettings:()=>({openAtLogin:on}),setLoginItemSettings(value){
  writes++;on=value.openAtLogin;assert.deepEqual(value.args,['--meridian-launcher','--meridian-login'])
 }};
 const make=platform=>createAutoStart(fake,{platform,execPath:'C:\\Test\\MERIDIAN.exe'},'test');
 const linux=make('linux');assert.equal(linux.read(),'unavailable');assert.equal(linux.change(true),null);assert.equal(writes,0);
 const windows=make('win32');assert.equal(windows.read(),'off');
 const edit=windows.change(true);assert.equal(windows.read(),'on');assert.equal(edit.rollback(),true);assert.equal(windows.read(),'off')
});
test('Linux discovery | probe off-thread, reread changed file, expire cache and back off',async t=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'meridian-profiles-'));
 const roots=['LIVE','PTU'].map(n=>path.join(home,n));
 const paths=roots.map(r=>path.join(r,'USER','client','1','Profiles','default','attributes.xml'));
 let now=100;
 const lookup=linuxLookup(roots,()=>now);
 t.after(()=>{lookup.close();fs.rmSync(home,{recursive:true,force:true})});
 function put(i,value,age){
  fs.mkdirSync(path.dirname(paths[i]),{recursive:true});
  fs.writeFileSync(paths[i],'<Attr name="GameTelemetryPassphrase" value="'+value+'"/>');
  fs.utimesSync(paths[i],age,age)
 }
 assert.equal(await lookup.read(),null);
 assert.deepEqual(Array.from({length:6},()=>lookup.retryDelay()),[3500,7000,14000,28000,30000,30000]);
 put(0,'synthetic-a',1);assert.equal((await lookup.read()).channel,'LIVE');
 assert.equal(lookup.retryDelay(),3500);
 put(0,'synthetic-b',2);put(1,'synthetic-c',3);
 assert.equal((await lookup.read()).pass,'synthetic-b');
 now+=30001;assert.equal((await lookup.read()).channel,'PTU');
 fs.unlinkSync(paths[1]);assert.equal((await lookup.read()).channel,'LIVE');
 put(1,'synthetic-d',4);lookup.invalidate();assert.equal((await lookup.read()).channel,'PTU');
 lookup.invalidate();const inFlight=lookup.read();lookup.close();assert.equal(await inFlight,null);
 assert.equal(await lookup.read(),null)
});
test('Linux launcher | first run opens setup and explicit launches preserve their flags',t=>{
 if(process.platform!=='linux'||process.env.MERIDIAN_TEST_APP)return t.skip('Linux source only');
 const script=path.resolve(__dirname,'../launch/linux/meridian.sh');
 fs.accessSync(script,fs.constants.X_OK);
 execFileSync('bash',['-n',script]);
 const run=args=>execFileSync(script,args,{encoding:'utf8',env:{PATH:'/bin:/usr/bin',MERIDIAN_ELECTRON:'/bin/echo'}}).trim();
 assert.equal(run([]),app+' --meridian-launcher');
 for(const args of [['--live'],['--demo','--full-demo','--windowed'],['--mobile-only'],['--configure']]){
  assert.equal(run(args),app+' '+args.join(' '))
 }
});
test('Live transport | local synthetic gRPC stream maps actual client and server counters', {timeout:15000},async t=>{
 const fromApp=require('node:module').createRequire(path.join(app,'package.json'));
 const grpc=fromApp('@grpc/grpc-js'),loader=fromApp('@grpc/proto-loader');
 const protoDir=path.join(app,'src/telemetry/proto');
 const definition=loader.loadSync('sc/game/telemetry/v1/api.proto',{includeDirs:[protoDir],enums:String});
 const api=grpc.loadPackageDefinition(definition).sc.game.telemetry.v1;
 const server=new grpc.Server();
 const password=require('node:crypto').randomUUID();
 server.addService(api.GameTelemetryService.service,{telemetryStream(call){
  if(call.metadata.get('authorization')[0]!=='Bearer '+password){call.end();return}
  call.write({header:{sequence:1},game:{state:'GAME_STATE_IN_GAME',debug:{fps:80,server:{fps:11},frameTimeMs:12.5}}})
 }});
 const port=await new Promise((ok,fail)=>server.bindAsync('127.0.0.1:0',grpc.ServerCredentials.createInsecure(),(err,p)=>err?fail(err):ok(p)));
 let client;
 t.after(()=>{client?.stop();server.forceShutdown()});
 const {LiveService}=load('telemetry/live-service');
 const frame=await new Promise((ok,fail)=>{
   client=new LiveService({address:'127.0.0.1:'+port,password,protoDir,onFrame:ok,
    onStatus:s=>{if(!['connecting','connected'].includes(s.kind))fail(Error(s.kind))}});
   client.start()
 });
 const result=createRates('linux').merge({},frame,frame.timestamp);
 assert.equal(result.gameFps,80);assert.equal(result.frameMs,12.5);
 assert.equal(result.serverFps,11);assert.equal(result.serverLow,true)
});
