'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'),'src');
const {EventStream}=require(path.join(root,'telemetry/event-stream.cjs'));
const {withContext}=require(path.join(root,'telemetry/context.cjs'));
const {buildLiveModel}=require(path.join(root,'telemetry/live-service.cjs'));
const {gauges}=require(path.join(root,'mobile-model.cjs'));

function loadMotion(){
 const ctx=vm.createContext({window:{},Path2D:class{},document:{body:{append(){},dataset:{mode:'demo'}},
   createElement:()=>({getContext:()=>({})})}});
 const read=file=>fs.readFileSync(path.join(root,'renderer',file),'utf8');
 for(const [,file] of read('demo.html').matchAll(/script src="(.*?)"/g)){
   if(file!=='v5/player.js')vm.runInContext(read(file),ctx,{filename:file})
 }
 return vm.runInContext('Motion',ctx)
}
const Motion=loadMotion();
function model(raw,t){
 return withContext(buildLiveModel(raw,t),raw)
}
function packet(seq,{shard='fixture-A',game='IN_GAME',life,role}={}){
 const raw={header:{sequence:String(seq)},game:{state:'GAME_STATE_'+game,debug:{shardId:shard}},
  actor:{state:{locomotion:'ACTOR_LOCOMOTION_STATE_'+(role?'SEATED':'ON_FOOT'),
     crewRole:'ACTOR_CREW_ROLE_'+(role||'UNSPECIFIED')},
    vitals:{health:{current:life?0:100,max:100},oxygen:{current:100,max:100},pressure:1}}};
 if(role)raw.vehicle={state:{name:'Test',type:'VEHICLE_TYPE_SPACESHIP',health:1}};
 if(life)raw.events={events:[{type:'GAME_EVENT_TYPE_ACTOR_'+life}]};
 return raw
}
function feed(stream,t,n,opts){
 const raw=packet(n,opts);
 return stream.push(model(raw,t),raw,t)
}
function rig(mobile){
 const engine=new Motion(),project=mobile?gauges():m=>m;
 const tick=(t,m)=>{
   if(m)engine.step(project(m),t);
   engine.step(null,t);
   return engine.sample(t).current
 };
 return {engine,tick}
}

test('B01 | duplicate or older uint64 cannot refresh a link or replay a one-shot event',()=>{
 const stream=new EventStream(),n=9007199254740993n;
 const first=feed(stream,0,n,{life:'DEAD'});
 for(const t of [50,499,500,515.957,1050,2500,9500]){
   for(const seq of [n,n-1n])assert.equal(feed(stream,t,seq,{life:'DEAD'}),null);
   assert.equal(stream.epoch,first.context.epoch);
   assert.equal(stream.last,0);
   assert.equal(stream.serial,1)
 }
 const next=feed(stream,9550,n+1n,{life:'RESPAWN'});
 assert.equal(next.context.session,first.context.session);
 assert.notEqual(next.context.epoch,first.context.epoch);
 assert.equal(next.life.phase,'RESPAWN');
 assert.equal(next.life.serial,2)
});
test('B01 | sequence reuse across a new connection, shard or loading boundary is valid',()=>{
 const stream=new EventStream();
 let s=feed(stream,0,8,{life:'DEAD'}).context.session;
 const check=m=>{
   assert.notEqual(m.context.session,s);s=m.context.session;
   assert.equal(m.life,undefined)
 };
 stream.reset();check(feed(stream,50,8));
 check(feed(stream,100,8,{shard:'fixture-B'}));
 feed(stream,150,9,{game:'LOADING'});
 check(feed(stream,200,1));
 check(feed(new EventStream(),250,1));
 const project=gauges();
 const mobile=project(feed(stream,300,2));
 assert.ok(Number.isSafeInteger(mobile.context.session));
 assert.doesNotMatch(JSON.stringify(mobile),/fixture-/);
 assert.equal(project({context:{session:'fixture-secret'}}).context.session,undefined)
});
for(const mobile of [false,true]){
 const tag='B01 | '+(mobile?'mobile':'desktop')+' | ';
 test(tag+'legacy duplicate across an epoch holds pulse through the next distinct frame',()=>{
   const {engine,tick}=rig(mobile);
   function legacy(t,n,epoch){
     const m=model(packet(n),t);
     m.context.epoch=epoch;
     return tick(t,m)
   }
   // Two distinct on-foot samples, each followed by a replay in the old recording format.
   legacy(0,1,1);legacy(516,1,2);
   assert.equal(engine.router.last,0);
   assert.equal(legacy(979,2,2).key,'pulse');
   const held=legacy(1495,2,3);
   assert.equal(held.key,'pulse');assert.equal(held.v.stale,true);
   assert.equal(engine.router.last,979);
   const fresh=legacy(1907,4,3);
   assert.equal(fresh.key,'pulse');assert.equal(fresh.v.stale,false);
   assert.equal(engine.router.last,1907)
 });
 test(tag+'replays expire normally, new sequences and real sessions recover',()=>{
   const {engine,tick}=rig(mobile),stream=new EventStream();
   let m;
   for(let i=0;i<=10;i++)tick(i*50,m=feed(stream,i*50,i));
   assert.equal(tick(1000,m).v.stale,true);
   const fresh=tick(1040,feed(stream,1040,11));
   assert.equal(fresh.key,'pulse');assert.equal(fresh.v.stale,false);
   const old=engine.router.page;
   assert.equal(tick(3540,old).key,'clock');
   assert.equal(engine.router.last,1040);
   stream.reset();
   tick(3590,feed(stream,3590,11));
   assert.equal(engine.router.last,3590);
   assert.equal(tick(3890,feed(stream,3890,12)).key,'pulse');
   const next=tick(4400,feed(stream,4400,12,{shard:'fixture-B',life:'DOWNED'}));
   assert.equal(next.v.stale,false);
   assert.equal(next.v.model.life.phase,'DOWNED');
   assert.equal(engine.router.last,4400)
 });
 test(tag+'a changed seat or a long epoch gap needs fresh confirmation',()=>{
   for(const [gap,role] of [[530,'GUNNER'],[1500,undefined]]){
     const {tick}=rig(mobile),stream=new EventStream();
     for(let i=0;i<=10;i++)tick(i*50,feed(stream,i*50,i));
     const t=500+gap;
     const first=tick(t,feed(stream,t,11,{role}));
     assert.equal(first.v.home,'standby');
     const second=tick(t+310,feed(stream,t+310,12,{role}));
     assert.equal(second.v.home,role?'gunner':'foot')
   }
 });
}
test('B06 | timed contracts use server UTC without changing receive time or exposing the clock',()=>{
 const project=gauges();
 for(const [utc,local,expired] of [['1499',1600,false],[1500,1400,true],['1501',1400,true]]){
   const raw=packet(1);raw.header.gameTimeUnixMs=utc;
   raw.actor.state.trackedContract={revision:1,details:{endsAtUnixMs:'1500'}};
   const m=model(raw,local),mobile=project(m);
   assert.equal(m.timestamp,local);assert.equal(m.contract.expired,expired);
   assert.equal(mobile.contract.expired,expired);assert.doesNotMatch(JSON.stringify(mobile),/gameTimeUnixMs|endsAtUnixMs/)
 }
});
test('B06 | untimed tasks and absent or invalid server UTC use the existing fallback',()=>{
 for(const stamp of [undefined,null,0,'0',-2,'bogus',NaN,Infinity,true,'9999999999999999999']){
   const raw=packet(1);raw.header.gameTimeUnixMs=stamp;
   raw.actor.state._contract={endsAtUnixMs:'1500'};
   assert.equal(model(raw,1400).contract.expired,false);
   assert.equal(model(raw,1600).contract.expired,true);
   delete raw.actor.state._contract.endsAtUnixMs;
   assert.equal(model(raw,1600).contract.expired,false)
 }
});
