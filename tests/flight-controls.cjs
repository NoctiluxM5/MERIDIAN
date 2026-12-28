'use strict';
// Exercise the desktop and paired mobile projections with fake telemetry only.
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const app=process.env.MERIDIAN_TEST_APP||path.resolve(__dirname,'../app');
const read=f=>fs.readFileSync(path.join(app,'src/renderer',f),'utf8');
const env=vm.createContext({document:{body:{dataset:{mode:'demo'},append(){}},createElement:()=>({getContext:()=>({})})},window:{},console,Path2D:class{}});
for(const [,src] of read('demo.html').matchAll(/script src="(.*?)"/g))if(!src.endsWith('/player.js'))vm.runInContext(read(src),env,{filename:src});
const {Motion,sampleFrame}=vm.runInContext('({Motion,sampleFrame})',env);
const {gauges}=require(path.join(app,'src/mobile-model.cjs'));
function rig(mobile,mode='LOW'){
 const e=new Motion(),project=mobile?gauges():m=>m;
 const state={gear:'RETRACTED',alt:mode==='DEEP'?undefined:mode==='LOW'?50:600,vs:0,head:mode==='ALT'?undefined:26,c:true};
 let i=0;
 function f(change={},n=1){
   Object.assign(state,change);let s;
   for(let j=0;j<n;j++){
     const m=sampleFrame(490);m.source='live';m.frameSeq=++i;
     m.flags.landed=false;
     Object.assign(m.context,{gear:state.gear,lamps:state.lamps||{},landingKnown:true});
     Object.assign(m.flight,{speedMps:60,altitude:state.msl,vsi:state.vs,atmosphere:undefined,heading:state.head,radarAltitude:state.alt});
     m.flight.ifcs.coupled=state.c;
     if(state.nav){m.flight.masterMode='NAV';m.quantum=state.nav}
     if(state.hits)m.defense.faces=state.hits.slice();
     e.step(project(m),i*50);s=e.sample(i*50).current;
   }return s
 }
 assert.equal(f({},100).adaptive.mode,mode);
 return f
}
for(const mobile of [false,true]){
 const prefix=mobile?'mobile • ':'desktop • ';
 test(prefix+'gear up floor at 10 m, 4 s lookahead and positive altitude only',()=>{
   for(const [alt,vs,risk] of [[9,0,true],[10,2,true],[10,undefined,true],[10.1,0,false],[15,-3,false],[20,-5,true],[60,-15,true],[78,-19,false],[120,-30,true],[121,-60,false],[0,-55,false],[undefined,-90,false],[-1,0,false]]){
     const f=rig(mobile);
     assert.equal(f({alt,vs},3).brief.risk,false);assert.equal(f().brief.risk,risk,'alt '+alt+' vs '+vs)
   }
 });
 test(prefix+'ground skim: no flashing between 10 and 15 m, no lingering animation with gear down',()=>{
   const f=rig(mobile);
   const entry=f({alt:8,vs:0},6).brief.entry;
   for(let i=0;i<96;i++){
     const a=f({alt:11+3*Math.sin(i),vs:.4*Math.cos(i)});assert.ok(a.brief.risk);assert.equal(a.brief.entry,entry)
   }
   assert.equal(f({alt:16},5).adaptive.risk,true);assert.equal(f().adaptive.risk,false);
   assert.ok(f({alt:9},4).adaptive.risk);assert.equal(f().brief.entry,entry);
   for(const gear of ['DEPLOYING','DEPLOYED','RETRACTING'])assert.equal(f({gear,alt:2,vs:-36},15).brief.risk,false);
   assert.equal(f({gear:'RETRACTED'},3).brief.risk,false);assert.equal(f().brief.risk,true);
   assert.equal(f({alt:undefined}).brief.risk,false)
 });
 test(prefix+'IFCS never owns a dial, rapid reversals are filtered and hazards interrupt the header',()=>{
   for(const mode of ['DEEP','LOW','PLANET','ALT']){
     const f=rig(mobile,mode);
     for(let n=0;n<31;n++){
       const z=f({c:n%2===0});assert.equal(z.extra.clutch,null);assert.equal(z.extra.coupled,true)
     }
     for(const to of [false,true]){
       for(let n=0;n<45;n++){
         const z=f({c:to});assert.equal(z.key,'flight');assert.equal(z.adaptive.mode,mode);
         assert.equal(z.extra.layer,null);assert.equal(z.extra.clutch?.to,n>=4&&n<35?to:undefined)
       }
     }
     assert.ok(f({c:false},7).extra.clutch);assert.ok(!f({alt:8,vs:1},4).extra.clutch)
   }
 });
 test(prefix+'sensor gaps, recurring false height and blinking proximity have bounded effects',()=>{
   const f=rig(mobile);let starts=new Set();
   for(let n=0;n<320;n++){
     const z=f({alt:n%54<45?undefined:42,lamps:n%8<3?{prox:'MAJOR_ON'}:{}});
     assert.notEqual(z.extra.layer?.id,'proximity');
     starts.add(z.v.proxBand.start);
     assert.equal(z.adaptive.mode,'LOW')
   }
   assert.equal(starts.size,1);
   f({alt:undefined,lamps:{}},91);
   for(let n=0;n<145;n++)assert.equal(f({alt:n%26<15?59:undefined}).adaptive.mode,'DEEP');
   assert.ok(f({alt:9},4).brief.risk);
 });
 test(prefix+'short calibration dropouts stay on the same page',()=>{
    const f=rig(mobile,'PLANET');
    const active={state:'ALIGNING',calibration:.6,spool:1};
    f({nav:active},11);
    for(let n=0;n<40;n++){
      const z=f({nav:n%8<4?{state:'IDLE',calibration:0}:active});
      assert.equal(z.key,'align')
    }
    assert.equal(f({nav:{state:'OFF',calibration:0}}).key,'flight')
 })
}

for(const mobile of [false,true]){
 const prefix=mobile?'mobile • ':'desktop • ';
 test(prefix+'airborne calibration owns the approach, cancelled target returns to the deck',()=>{
   const f=rig(mobile);
   const low={alt:7,vs:-2,gear:'DEPLOYED'};
   assert.equal(f(low,45).key,'landing');
   const nav={state:'ALIGNING',dest:'Hurston',spool:1,calibration:.4};
   const a=f({nav},25);
   assert.equal(a.key,'align');assert.ok(!a.extra.layer);assert.ok(!a.brief.risk);
   assert.equal(f({nav:{state:'IDLE',calibration:0}},3).key,'align');
   const back=f({nav:{state:'OFF'}},15);
   assert.equal(back.key,'landing');assert.equal(back.extra.layer.id,'approach')
 });
 test(prefix+'spool on the ground, lift with gear out and align while hovering',()=>{
   const e=new Motion(),project=mobile?gauges():m=>m;
   for(let i=1;i<=150;i++){
     const m=sampleFrame(700);m.source='live';m.frameSeq=i;m.flags.landed=i<=70;
     Object.assign(m.context,{gear:'DEPLOYED',landingKnown:true,op:'QUANTUM_NAVIGATION'});
     Object.assign(m.flight,{radarAltitude:i<=70?0:5,vsi:0,speedMps:0,masterMode:'NAV'});
     m.quantum={state:'ALIGNING',dest:'Hurston',spool:1,calibration:.5};
     e.step(project(m),i*50);const s=e.sample(i*50).current;
     if(i===65)assert.equal(s.key,'park');
     if(i>90){assert.equal(s.key,'align');assert.ok(!s.extra.layer)}
   }
 })
}
test('PULL UP keeps the panel steady and repeats only the arrow motion after a long skim',()=>{
 const draw=vm.runInContext(`(()=>{
   const save=[patch,rect,type,ctx.save,ctx.restore,ctx.translate,ctx.beginPath,ctx.moveTo,ctx.lineTo,ctx.closePath,ctx.clip,quiet,noFlash];
   return (age,mini,reduce,steady)=>{
     const marks=[],noop=()=>{};
     try{
       quiet=reduce;noFlash=steady;
       ctx.save=ctx.restore=ctx.translate=ctx.beginPath=ctx.moveTo=ctx.lineTo=ctx.closePath=ctx.clip=noop;
       rect=(...a)=>marks.push(a);type=(...a)=>marks.push(a);
       patch=(p,c)=>marks.push([p[1][1].toFixed(5),c]);
       warningField(0,0,455,202,1,age,mini);
       return JSON.parse(JSON.stringify(marks))
     }finally{
       [patch,rect,type,ctx.save,ctx.restore,ctx.translate,ctx.beginPath,ctx.moveTo,ctx.lineTo,ctx.closePath,ctx.clip,quiet,noFlash]=save
     }
   }
 })()`,env);
 for(const mini of [false,true]){
   const peak=.348+100*.732,now=draw(peak,mini),later=draw(peak+.33,mini);
   assert.deepEqual(now.slice(0,2),later.slice(0,2));
   assert.notDeepEqual(now.slice(2),later.slice(2));
   assert.deepEqual(now,draw(peak+.732,mini));
   for(const [r,s] of [[true,false],[false,true]])
     assert.deepEqual(draw(peak,mini,r,s),draw(peak+.33,mini,r,s))
 }
});
