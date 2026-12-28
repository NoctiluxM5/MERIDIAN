'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');

// Same wire schema as linux-integration.cjs. Keep each stream open until
// the test ends it, to exercise LiveLink's normal retry path.
async function localGame(t,root,load){
 const grpc=load('@grpc/grpc-js'),loader=load('@grpc/proto-loader');
 const protoDir=path.join(root,'src/telemetry/proto');
 const def=loader.loadSync('sc/game/telemetry/v1/api.proto',{includeDirs:[protoDir],enums:String});
 const api=grpc.loadPackageDefinition(def).sc.game.telemetry.v1;
 const server=new grpc.Server(),calls=[],password=require('node:crypto').randomUUID();
 server.addService(api.GameTelemetryService.service,{telemetryStream(call){
  if(call.metadata.get('authorization')[0]!=='Bearer '+password){call.end();return}
  calls.push(call)
 }});
 const port=await new Promise((ok,fail)=>server.bindAsync('127.0.0.1:0',
  grpc.ServerCredentials.createInsecure(),(err,p)=>err?fail(err):ok(p)));
 t.after(()=>server.forceShutdown());
 return {calls,transport:{address:'127.0.0.1:'+port,password},write(fps,server){
  // The sequence intentionally restarts at one after a disconnect.
  calls.at(-1).write({header:{sequence:1},game:{state:'GAME_STATE_IN_GAME',
   debug:{fps,server:{fps:server},frameTimeMs:1000/fps}}})
 }}
}

// Load the real sampler and frame reader without patching global fs, PATH,
// timers or the module cache. No host GPU or Windows helper can be started.
function linuxSampler(t,root,onSample,installed=true){
 const exe='/fixture/nvidia-smi',pending=[],forbidden=[];
 let now=Date.now();
 const disk={
  constants:fs.constants,
  accessSync(file){if(!installed||file!==exe)throw Error('ENOENT')},
  statSync:()=>({isFile:()=>true}),
  existsSync(file){
   if(file!==exe)forbidden.push(file);
   return installed&&file===exe
  },
  readFileSync(file){forbidden.push(file);throw Error('unexpected sensor read')}
 };
 const child={
  spawn(file){forbidden.push(file);throw Error('unexpected helper')},
  execFile(file,args,opts,done){
   assert.equal(file,exe);
   assert.equal(args[1],'--format=csv,noheader,nounits');
   pending.push({query:args[0],done})
  }
 };
 const src=path.join(root,'src');
 function read(name){
  const mod={exports:{}};
  const run=new Function('require','process','__dirname','module','Date','setInterval','clearInterval',
   fs.readFileSync(path.join(src,name),'utf8'));
  run(id=>{
   if(id==='node:fs')return disk;
   if(id==='node:child_process')return child;
   if(id==='./frame-source.cjs')return read('frame-source.cjs');
   if(id==='node:os')return {cpus:()=>[],totalmem:()=>1024,freemem:()=>512};
   assert.equal(id,'node:path');return path
  },{platform:process.platform,arch:'x64',env:{PATH:'/fixture'}},src,mod,
   {now:()=>now},()=>({}),()=>{});
  return mod.exports
 }
 const {HardwareSampler}=read('hardware.cjs');
 const sampler=new HardwareSampler(onSample);
 t.after(()=>{sampler.stop();assert.deepEqual(forbidden,[])});
 sampler.start(true);
 assert.equal(sampler.frames.started,false);
 return {pending,tick(ms){now+=ms;sampler.tick()},stop:()=>sampler.stop()}
}
module.exports={localGame,linuxSampler};
