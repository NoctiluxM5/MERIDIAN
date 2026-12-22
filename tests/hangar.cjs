'use strict';
// Offline checks. All packets come from the bundled synthetic showcase.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const app=process.env.MERIDIAN_TEST_APP||path.resolve(__dirname,'../app');
const {gauges}=require(path.join(app,'src/mobile-model.cjs'));
const read=f=>fs.readFileSync(path.join(app,'src/renderer',f),'utf8');
const env=vm.createContext({document:{body:{append(){},dataset:{mode:'demo'}},createElement:()=>({getContext:()=>({})})},window:{},console,Path2D:class{}});
for(const [,src] of read('demo.html').matchAll(/script src="(.*?)"/g))if(!src.endsWith('/player.js'))vm.runInContext(read(src),env,{filename:src});
const {Motion,sampleFrame,flightCheck,mobileTour}=vm.runInContext('({Motion,sampleFrame,flightCheck,mobileTour})',env);
function rig(mobile=false,step=50){
 const e=new Motion(),project=mobile?gauges():m=>m;
 let i=0,t=-step;
 const d={land:true,gear:'DEPLOYED',agl:0,speed:0,vsi:0,known:true,name:'Sim',epoch:1};
 function tick(set={},count=1){
  Object.assign(d,set);
  let s;
  for(let n=0;n<count;n++){
    const m=sampleFrame(260);
    m.source='live';m.frameSeq=++i;t+=step;
    m.ship.name=d.name;m.flags.landed=d.land;
    Object.assign(m.context,{landingKnown:d.known,gear:d.gear,epoch:d.epoch,lamps:{prox:d.prox,misl:d.misl}});
    Object.assign(m.flight,{vsi:d.vsi,speedMps:d.speed,radarAltitude:d.agl,altitude:undefined,atmosphere:undefined});
    if(d.hits)m.defense.faces=d.hits.slice();
    e.step(project(m),t);e.step(null,t);s=e.sample(t).current
  }
  return s
 }
 tick({},Math.ceil(1200/step));
 return {e,tick,at:()=>t}
}
const airborne={land:false,agl:12,vsi:2,speed:4};
const dive={land:false,gear:'RETRACTED',agl:60,speed:30,vsi:-20};
const near='MAJOR_FLASHING';
for(const mobile of [false,true]){
 const prefix=mobile?'mobile • ':'desktop • ';
 test(prefix+'intrinsic warning, immediate inhibition (including exit fade), no stored arming credit',()=>{
   const {tick}=rig(mobile);
   assert.ok(tick(dive,4).brief.risk);
   let s=tick({vsi:-3},6);assert.ok(s.brief.risk);assert.equal(s.adaptive.risk,false);
   for(const gear of ['DEPLOYING','DEPLOYED',undefined,'RETRACTING','DEPLOYING','RETRACTING']){
     for(let n=0;n<12;n++){
       s=tick({gear,vsi:-25});
       assert.equal(s.brief.risk,false);assert.equal(s.adaptive.risk,false);
       assert.equal(s.brief.clear,-Infinity);assert.equal(s.brief.entry,-Infinity);
     }
   }
   assert.equal(tick({gear:'RETRACTED'},3).brief.risk,false);
   assert.ok(tick().brief.risk);
   assert.equal(tick({gear:'DEPLOYED'}).brief.risk,false)
 });
 test(prefix+'20 Hz demo playback, all gear-down landings clear, real dive with shields still present',()=>{
   for(const [feed,n] of [[sampleFrame,4400],[flightCheck,1200],[mobileTour,1280]]){
     const e=new Motion(),project=mobile?gauges():m=>m;
     let alerts=0,joined=0,land=0;
     for(let i=0;i<n;i++){
       const m=feed(i);e.step(m?project(m):null,i*50);e.step(null,i*50);
       const s=e.sample(i*50).current;
       if(s.extra.layer?.id==='land')land++;
       if(s.brief.risk){
         assert.equal(m.context.gear,'RETRACTED');assert.ok(i>=3363&&i<3479);
         if(s.extra.layer?.id==='quad'&&s.v.alarms.includes('MISSILE'))joined++;
         alerts++
       }
     }
     assert.ok(land>0);assert.equal(alerts,feed===sampleFrame?116:0);
     if(feed===sampleFrame)assert.ok(joined>0)
   }
 });
 test(prefix+'hover: repeated PROX edges, negative VSI spikes and missing height never change the instrument',()=>{
   const {tick}=rig(mobile);
   const s=tick({...airborne,prox:near}),start=s.v.proxBand.start;
   for(let n=1;n<=180;n++){
     const z=tick({vsi:n%12<4?-1.1:.4,agl:n>30&&n<140?undefined:10,prox:n%7<3?near:'NOMINAL',gear:n%17<2?undefined:'DEPLOYED'});
     assert.equal(z.extra.layer?.id,'lift');assert.equal(z.extra.layer.hold,true);
     assert.equal(z.v.proxBand.start,start);assert.equal(z.v.dial,'compass');
     if(n===118){assert.equal(z.adaptive.agl,null);assert.equal(z.extra.flight.surfaceAt(z.extra.flight.last),0)}
   }
   const release=tick({gear:'RETRACTING',prox:'NOMINAL',vsi:2});
   assert.equal(release.extra.layer?.id,'lift');assert.ok(!release.extra.layer.hold);
   assert.equal(tick({},10).v.proxBand,null);
   const out=tick({gear:'RETRACTED'},30);
   assert.equal(out.extra.layer,null);assert.equal(out.adaptive.mode,'LOW')
 });
 test(prefix+'landed flag missing is not an edge, sustained descent returns directly to approach, touchdown is immediate',()=>{
   const {tick,at}=rig(mobile);
   assert.equal(tick({land:false,known:false},3).key,'park');
   assert.equal(tick({...airborne,known:true,prox:near},90).extra.layer.id,'lift');
   assert.equal(tick({vsi:-1},16).extra.layer.id,'lift');
   const s=tick();assert.equal(s.extra.layer.id,'approach');assert.ok(at()-s.extra.layer.start>=1651);
   assert.equal(tick({agl:undefined,vsi:0},54).extra.layer?.id,'approach');
   assert.equal(tick({land:true,agl:0}).extra.layer.id,'land');
   assert.equal(tick({},60).key,'park')
 });
 test(prefix+'one PROX strip across gear, speed and severity changes with no full-screen page',()=>{
   const {tick}=rig(mobile);
   const first=tick({...airborne,gear:'RETRACTED',prox:near},3);
   const band=s=>{
     assert.equal(s.v.proxBand.start,first.v.proxBand.start);
     assert.notEqual(s.extra.layer?.id,'proximity');
     assert.ok(!s.v.alarms.includes('PROXIMITY'))
   };
   band(first);band(tick({gear:'DEPLOYING',speed:40}));
   for(let n=0;n<35;n++)band(tick({gear:'DEPLOYED',speed:n%3===0?56:44}));
   band(tick({speed:60},10));
   const up=tick({gear:'RETRACTED',speed:170,prox:'MINOR_ON'},12);
   band(up);assert.equal(up.v.proxBand.major,false);
   assert.equal(tick({prox:'NOMINAL'},10).v.proxBand,null)
 });
 test(prefix+'missiles and shield impacts still win, lift resumes without replay',()=>{
   const {tick}=rig(mobile);
   const s=tick({...airborne,prox:near},70);
   assert.equal(s.extra.layer.id,'lift');
   assert.equal(tick({misl:near},3).extra.layer.id,'missile');
   assert.equal(tick({misl:'NOMINAL'},60).extra.layer.id,'lift');
   const hit=tick({hits:[50,94,92,95]});assert.ok(['hit','quad'].includes(hit.extra.layer?.id));
 });
 test(prefix+'stale, epoch and ship changes discard old lamp and gear state',()=>{
   const {tick,e,at}=rig(mobile);
   tick({...airborne,prox:near});e.step(null,at()+500);
   const stale=e.sample(at()+500).current;assert.ok(stale.v.stale);assert.equal(stale.v.proxBand,null);
   const fresh=tick({...dive,gear:undefined,prox:null,epoch:2},20);
   assert.equal(fresh.v.proxBand,null);assert.equal(fresh.v.launchHold,false);assert.equal(fresh.brief.risk,true);
   assert.equal(tick({gear:'DEPLOYED',prox:near}).brief.risk,false);
   const next=tick({name:'Other',prox:null,gear:null},5);assert.equal(next.v.proxBand,null);assert.equal(next.brief.risk,true)
 })
}
test('variance in packet rate does not change the 800 ms return gate or 450 ms release',()=>{
 for(const ms of [25,40,50,100,125]){
  const {tick}=rig(false,ms);
  tick({...airborne,prox:near},100);
  const clear=tick({prox:null,vsi:-1});
  assert.ok(clear.v.proxBand);
  for(let elapsed=ms;elapsed<=900;elapsed+=ms){
    const s=tick();assert.equal(!!s.v.proxBand,elapsed<450);
    assert.equal(s.extra.layer.id,elapsed<800?'lift':'approach')
  }
 }
})
