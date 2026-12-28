'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
const root=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'),'src');
const load=f=>require(path.join(root,f));
const {ServerRate,ContractTrack,Briefing,taskKey}=load('renderer/v5/briefing.js');
const {EventStream}=load('telemetry/event-stream.cjs');
const {buildLiveModel}=load('telemetry/live-service.cjs');
const {withContext}=load('telemetry/context.cjs');
const {gauges}=load('mobile-model.cjs');
function studio(){
 const ctx=vm.createContext({window:{},Path2D:class{},document:{body:{append(){},dataset:{mode:'demo'}},
    createElement:()=>({getContext:()=>({})})}});
 const read=p=>fs.readFileSync(path.join(root,'renderer',p),'utf8');
 for(const [,p] of read('demo.html').matchAll(/script src="(.*?)"/g)){
    if(p!=='v5/player.js')vm.runInContext(read(p),ctx,{filename:p})
 }
 return vm.runInContext('({Motion,sampleFrame,DURATION,FlightAlertText,FlightUI})',ctx)
}
const api=studio();
function tick(e,i,fn=()=>{}){
 const m=api.sampleFrame(700);m.frameSeq=i;m.source='live';m.contract={tracked:false};
 fn(m);e.step(m,i*50);return e.sample(i*50).current
}
test('only the server sample opens at exactly 15, zero and missing readings clear immediately',()=>{
 const state=new ServerRate();
 for(const n of [15.001,18,50]){state.step(n,0);assert.equal(state.display(0,false),null)}
 for(const n of [15,14.99,.01]){
   state.step(n,500);assert.equal(state.display(500,false).cur,n)
 }
 for(const n of [null,undefined,NaN,Infinity,-1,0]){
  state.step(15,700);state.step(n,750);assert.equal(state.display(750,false),null)
 }
});
test('server recovery uses the 17 FPS exit or 2 uninterrupted seconds above 15',()=>{
 const c=new ServerRate();c.step(15,0);c.step(16,100);c.step(15,2050);c.step(15.1,2100);
 c.step(16.99,4099);assert.equal(c.active,true);c.step(15.01,4100);assert.equal(c.active,false);
 assert.equal(c.display(4460,false),null);
 c.step(15,5000);c.step(17,5050);assert.equal(c.active,false);
});
test('long dip, muted interval and recovery do not restart the intro',()=>{
 const c=new ServerRate();c.step(15,0);
 for(let i=1;i<=3000;i++)c.step(13+i%3,i*1000);
 assert.equal(c.born,0);assert.equal(c.display(3000000,true),null);
 assert.ok(c.display(3001000,false).born<=3001000-2700);
 c.step(18,3002000);assert.equal(c.display(3003000,false),null)
});
test('server alert never uses client FPS and clears on stale frames, server migration and priority changes',()=>{
 const e=new api.Motion();
 for(let i=0;i<=31;i++)assert.equal(tick(e,i,m=>m.telemetry.fps=4).brief.fps??null,null);
 const low=m=>m.telemetry.serverFps=15;
 assert.equal(tick(e,32,low).brief.fps.cur,15);
 assert.equal(tick(e,33,m=>{low(m);m.context.lamps.misl='MAJOR_ON'}).brief.fps,null);
 e.step(null,2150);assert.equal(e.sample(2150).current.brief.fps,undefined);
 const a=new api.Motion();
 for(let i=0;i<=32;i++)tick(a,i,m=>{low(m);m.context.epoch=1});
 assert.equal(a.sample(1600).current.brief.fps.cur,15);
 assert.equal(tick(a,33,m=>{m.context.epoch=2}).brief.fps,undefined)
});
test('no terrain banner from absent clocks, stale samples or landing state of unknown validity',()=>{
 const e=new api.Motion();
 for(let i=0;i<44;i++){
  const s=tick(e,i,m=>{m.context.landingKnown=false;m.flight.radarAltitude=30;m.flight.vsi=-40});
  if(s.adaptive)assert.equal(api.FlightUI.pilotState(s,i*.05).alert.u,0)
 }
});
test('compact warning labels share a single baseline, weight and tracking',()=>{
 const style=api.FlightAlertText.compact;
 assert.deepEqual([style.size,style.track,style.top,style.height,style.baseline,style.weight,style.face],[60,1.54,26,75,84.5,600,'B']);
 assert.ok(Object.isFrozen(style))
});
const none={tracked:false},late={pending:true,tracked:true},a={id:'',title:'Freight',tracked:true,objective:'Deliver 1/5 boxes to Area18',completed:0,total:2,revision:2};
const next={...a,completed:1,objective:'Return to Area18',revision:3},done={...a,completed:2,objective:'',revision:4};
test('id-less track waits for details and quantity-only changes update the existing cue',()=>{
 const x=new ContractTrack();x.step(none,0);x.step(late,50);assert.equal(x.cue,null);x.step(a,100);
 assert.equal(x.cue.kind,'track');x.step({...a,objective:'Deliver 4/5 boxes to Area18'},550);
 assert.equal(x.cue.start,.1);assert.match(x.cue.data.objective,/4\/5/);
 assert.notEqual(taskKey('Travel to L1'),taskKey('Travel to L2'));
 x.step(late,650);x.step(next,700);assert.equal(x.cue.kind,'advance');assert.equal(x.cue.from.completed,0)
});
test('completion waits for stable positive counters and a cleared objective on the same contract',()=>{
 const x=new ContractTrack();x.step(next,0);x.step(done,100);x.step(done,349);assert.equal(x.cue,null);
 x.step(done,350);assert.equal(x.cue.kind,'finish');x.step(done,6000);assert.equal(x.cue,null)
});
test('cancellation, replacement, expiry, decreasing totals, pending revisions and reconnect cannot confirm completion',()=>{
 for(const c of [none,{...done,id:'replacement'},late,{...done,expired:true},{...done,total:1,completed:1},
   {...done,completed:0,total:0},{...done,completed:undefined},{...done,objective:'Still active'}]){
   const x=new ContractTrack();x.step(a,0);x.step(c,100);x.step(c,500);assert.notEqual(x.cue?.kind,'finish')
 }
 const x=new ContractTrack();x.step(next,0);x.step(done,20);x.step(none,50);x.step(done,500);assert.equal(x.cue,null);
 x.reset();x.step(late,1000);x.step(done,1100);assert.equal(x.cue,null);
 x.step(none,1150);x.step(a,1200);assert.equal(x.cue.kind,'track')
});
test('ordinary spawn and zero health never imply death, discrete events persist through coalescing',()=>{
 const s=new EventStream();
 const push=(n,events,place,shard='same',hp=0)=>s.push({frameSeq:String(n),context:{game:'IN_GAME',motion:'ON_FOOT'},vitals:{health:hp}},
  {game:{debug:{shardId:shard}},events:{events:events.map(k=>({type:'GAME_EVENT_TYPE_ACTOR_'+k}))},
   actor:{state:{location:{hierarchy:[{displayName:place}]}}}},n*50);
 assert.equal(push(1,['SPAWN'],'A').life,undefined);
 const d=push(2,['DOWNED'],'A').life;
 assert.equal(push(2,['DEAD'],'B'),null);assert.equal(push(3,[],'A').life.serial,d.serial);
 const dead=push(4,['DEAD'],'B').life;assert.equal(dead.place,'A');
 assert.equal(push(5,['DEAD'],'B').life.serial,dead.serial);
 assert.equal(push(6,['RESPAWN','SPAWN'],'B').life.place,'B');
 assert.equal(push(7,[],'C','other').life,undefined);
 assert.equal(push(8,['DEAD','RESPAWN'],'C','other').life.phase,'RESPAWN');
 assert.equal(push(30,[],'A').life,undefined)
});
test('recovery requires observed zero then sustained positive health on foot',()=>{
 const e=new EventStream();
 for(let i=0;i<=19;i++){
  const m=e.push({frameSeq:i,context:{game:'IN_GAME',motion:'ON_FOOT'},vitals:{health:i<4?0:76}},
    {events:{events:i?[]:[{type:'GAME_EVENT_TYPE_ACTOR_DOWNED'}]}},50*i);
  assert.equal(m.life?.phase,i===19?undefined:'DOWNED')
 }
});
test('the projection preserves displayed weapon, setting, event and task fields without sending raw identifiers',()=>{
 const raw={header:{sequence:'9007199254740994'},game:{state:'GAME_STATE_IN_GAME',debug:{shardId:'private-server',fps:120,server:{fps:15}}},
  actor:{state:{trackedContract:{revision:2},_contract:{title:'Freight',contractId:'private-job',objectivesTotal:2,objectivesCompleted:0,
    currentObjective:{text:'x'.repeat(300)},endsAtUnixMs:'1500'}}},
  weapons:{settings:{useSinglePips:true,useLagPips:true,staggeredFire:true},weapons:[{name:'Weapon A',containedInPreset:true}]},
  turret:{lightAmplification:true},events:{events:[{type:'GAME_EVENT_TYPE_ACTOR_DOWNED'}]}};
 const m=new EventStream().push(withContext(buildLiveModel(raw,1400),raw),raw,1400);
 const phone=gauges()(m);
 assert.doesNotMatch(JSON.stringify(phone),/private-/);assert.equal(phone.life.phase,'DOWNED');
 assert.equal(phone.telemetry.serverFps,15);assert.equal(phone.contract.objective.length,300);
 assert.equal(phone.contract.expired,false);assert.equal(phone.contract.title,'Freight');
 assert.equal(phone.weapons.list[0].name,'Weapon A');
 for(const field of ['lag','single','night','staggered'])assert.equal(phone.weapons[field],true);
 assert.equal(withContext(buildLiveModel(raw,1600),raw).contract.expired,true)
});
test('full desktop and mobile journeys agree on every packet including gunner, simultaneous alerts and life events',()=>{
 const a=new api.Motion(),b=new api.Motion(),project=gauges(),seen=new Set();
 function key(e,t){
   const s=e.sample(t).current,{brief:x,adaptive:y}=s;
   return [s.v.home,s.key,s.extra.layer?.id,x.life?.phase,x.contract?.kind,x.gun?.signature,x.fps?.cur,y?.mode,
     y?.acceleration,y?.g,y?.bearing,y?.agl,y?.risk,y?.quiet,x.fc?.threat?.id]
 }
 for(let i=0;i<api.DURATION*20;i++){
  const t=i*50,m=api.sampleFrame(i);if(m)m.source='live';
  a.step(m,t);b.step(m&&project(m),t);
  const k=key(a,t);assert.deepEqual(key(b,t),k,'Frame '+i);
  const s=a.sample(t).current;
  if(s.brief.gun)seen.add('gun');
  if(s.brief.risk&&s.extra.flight?.threat&&s.extra.layer?.id==='quad'&&s.boost?.held)seen.add('four');
  if(s.brief.fps?.cur===15)seen.add('low');
  seen.add(s.brief.contract?.kind);seen.add(s.brief.life?.phase)
 }
 for(const k of ['low','four','track','advance','finish','gun','DOWNED','DEAD','RESPAWN'])assert.ok(seen.has(k),k)
});
for(const mobile of [false,true]){
 const name=mobile?'mobile':'desktop';
 test(name+' | foot divider stays live under personal warnings and replays once after exit',()=>{
   const e=new api.Motion(),project=mobile?gauges():m=>m;
   let intro;
   for(let i=1;i<=300;i++){
     const m=api.sampleFrame(i<75?700:200);
     m.source='live';m.frameSeq=i;m.contract={tracked:false};m.telemetry.serverFps=i<280?12:17;
     if(i>=100)Object.assign(m.vitals,i<130?{thirst:12}:i<160?{oxygen:80}:{breathable:false});
     e.step(project(m),i*50);const s=e.sample(i*50).current;
     if(i===95){intro=s.brief.fps.born;assert.ok(intro>=3750)}
     if(i>=110&&i<280){
       assert.equal(s.key,'pulse');assert.ok(s.v.arrivalBlocked);
       if(s.overlay?.kind==='pressure'&&i<270){assert.equal(s.brief.fps,null);continue}
       assert.equal(s.brief.fps.cur,12);assert.equal(s.brief.fps.born,intro)
     }
     if(i===300)assert.equal(s.brief.fps,null)
   }
 });
 test(name+' | two approach boost taps preserve the same deck through release and recharge',()=>{
  const e=new api.Motion(),project=mobile?gauges():m=>m;
  let start;
  for(let i=1;i<=180;i++){
    const m=api.sampleFrame(Math.min(2359,2140+i)),on=i>=80&&i<92||i>=120&&i<134;
    m.frameSeq=i;m.source='live';m.contract={tracked:false};m.flags.landed=i>=164;
    m.context.gear='DEPLOYED';m.context.landingKnown=true;
    Object.assign(m.flight,{speedMps:on?49:27,radarAltitude:Math.max(0,41-i/4),vsi:i>=164?0:-5,boost:{engaged:on,output:+on,reserves:on?.76:1,critical:false}});
    m.resources.boost=on?76:100;
    e.step(project(m),i*50);const s=e.sample(i*50).current;
    if(i===75)start=s.extra.layer.start;
    if(i>=76&&i<164){assert.equal(s.extra.layer.id,'approach');assert.equal(s.extra.layer.start,start)}
    if(i>=164)assert.equal(s.extra.layer.id,'land')
  }
 })
}
