'use strict';
// Levski quantum exit, actual director and display projections. Synthetic telemetry only.
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const app=process.env.MERIDIAN_TEST_APP||path.resolve(__dirname,'../app');
const read=f=>fs.readFileSync(path.join(app,'src/renderer',f),'utf8');
const env=vm.createContext({document:{body:{dataset:{mode:'demo'},append(){}},createElement:()=>({getContext:()=>({})})},window:{},console,Path2D:class{}});
for(const [,src] of read('demo.html').matchAll(/script src="(.*?)"/g))if(!src.endsWith('/player.js'))vm.runInContext(read(src),env,{filename:src});
const {Motion,horizonCheck}=vm.runInContext('({Motion,horizonCheck})',env);
const {gauges}=require(path.join(app,'src/mobile-model.cjs'));
const {navigation}=require(path.join(app,'src/telemetry/navigation.cjs'));
const {withContext}=require(path.join(app,'src/telemetry/context.cjs'));
const {buildLiveModel}=require(path.join(app,'src/telemetry/live-service.cjs'));
const outside=['Nyx'],port=['Nyx','Delamar','Levski'];
const absent=()=>{};
function replay(mobile){
 const e=new Motion(),project=mobile?gauges():m=>m;
 let index=0,now=-50,prev;
 const states=[],sequence=[];
 function next(rows=outside,edit=absent,gap=50){
    now+=gap;const m=horizonCheck(950);m.frameSeq=++index;m.source='live';
    m.nav=navigation(rows);m.location={hierarchy:rows.slice()};edit(m);
    e.step(project(m),now);e.step(null,now);
    const s=e.sample(now).current,a=s.horizon;
    const view=a?.kind||s.extra.layer?.id||s.key;
    states.push({view,time:now,target:a?.target,sceneAt:a?.start});
    if(view!==prev){sequence.push(view);prev=view}
    return s
 }
 function cruise(count=50,rows=outside,fn=absent){let s;for(let i=0;i<count;i++)s=next(rows,fn);return s}
 function jump(edit=absent,rows=outside){
   let last;
   for(let j=80;j>0;j--){
     last=next(rows,m=>{
       const eta=j/20;
       m.quantum={state:'TRAVELING',dest:'Levski',etaSeconds:eta,remainingM:Math.round(110000*eta**2)};
       edit(m.quantum,j,m)
     })
   }
   assert.equal(last.key,'tunnel');return last
 }
 cruise();return {e,sequence,states,jump,next,cruise,time:()=>now}
}
const cutoff=(q,j)=>{if(j<6){q.dest=undefined;q.etaSeconds=null;q.remainingM=null}};
const missingRange=q=>q.remainingM=null;
test('QT destination: localization or stable record aliases never become an actor location',()=>{
 for(const destination of [{id:'Levski',displayName:'列夫斯基'},{id:'Nyx_Delamar_Levski'},{displayName:'Levski'}]){
   const raw={actor:{state:{location:{hierarchy:[{id:'Nyx'}]}}},vehicle:{state:{quantumTravel:{state:'QUANTUM_TRAVEL_STATE_TRAVELING',destination}}}};
   const m=withContext(buildLiveModel(raw,1),raw);
   for(const item of [m,gauges()(m)]){
     assert.equal(item.quantum.dest,'Levski');assert.equal(item.quantum.state,'TRAVELING');assert.equal(item.nav.site,undefined)
   }
 }
});
for(const mobile of [false,true]){
 const tag='Levski QT | '+(mobile?'mobile':'desktop')+' | ';
 test(tag+'300 ms loss of name and measurements, no local city, real ring kept through the exit',()=>{
   const r=replay(mobile),last=r.jump(cutoff);
   assert.equal(last.v.model.quantum.etaSeconds,.3);
   assert.equal(last.v.transit.etaAt,r.time()-250);
   assert.ok(r.e.router.page.quantum.etaSeconds==null);
   const s=r.next(),a=s.horizon;
   assert.equal(a?.kind,'arrival');assert.equal(a.target,'Levski');assert.equal(a.start,r.time());
   assert.equal(a.trip.exit,r.time());assert.equal(a.trip.v.model.frameSeq,last.v.model.frameSeq);
   r.cruise(132);assert.deepEqual(r.sequence.slice(-3),['tunnel','arrival','flight'])
 });
 test(tag+'two jumps each show ARRIVED, only the first port visit has a skyline',()=>{
    const r=replay(mobile);
    for(let n=0;n<2;n++){
      r.jump(cutoff);assert.equal(r.next(port).horizon?.kind,'arrival');r.cruise(195,port);r.cruise(24)
    }
    assert.equal(r.sequence.filter(s=>s==='arrival').length,2);
    assert.equal(r.sequence.filter(s=>s==='city').length,1)
 });
 test(tag+'a real new port arriving 250 ms late confirms a missing range without a flash or replay',()=>{
   const r=replay(mobile);r.jump(missingRange);
   const a=r.next().horizon;assert.equal(a.kind,'exit');
   r.cruise(4);const start=r.next(port);assert.equal(start.horizon?.kind,'exit');
   const z=r.cruise(2,port).horizon;
   assert.equal(z.kind,'arrival');assert.equal(z.target,'Levski');assert.equal(z.start,a.start);assert.equal(z.trip,a.trip);
   r.cruise(204,port);assert.deepEqual(r.sequence.slice(-5),['tunnel','exit','arrival','city','flight'])
 });
 test(tag+'missing ETA with a sustained actual city transition is corroborated separately',()=>{
   const r=replay(mobile);
   r.jump((q,j,m)=>{q.etaSeconds=null;if(j<=4)m.nav=navigation(port)});
   assert.equal(r.next(port).horizon?.kind,'arrival')
 });
 test(tag+'missing evidence, a single location packet, and an already present city never confirm a jump',()=>{
   for(const what of ['noSite','one','same','old','mismatch','late']){
     const r=replay(mobile);
     if(what==='same')r.cruise(160,port);
     r.jump((q,j)=>{if(what==='old'){if(j<16){q.etaSeconds=null;q.remainingM=null}}else missingRange(q)},what==='same'?port:outside);
     const s=r.next(what==='one'||what==='same'?port:outside);
     assert.notEqual(s.horizon?.kind,'arrival');
     r.cruise(what==='late'?16:80,what==='mismatch'?['Pyro']:what==='same'?port:outside);
     if(what==='late')r.cruise(35,port);
     assert.ok(!r.sequence.includes('arrival'),what)
   }
 });
 test(tag+'no false success from an early stop, a new target, a disjoint pair, changing ship or a broken link',()=>{
   for(const event of ['abort','change','skew','swap','stale','epoch','flat','midchange','otherSystem']){
     const r=replay(mobile);
     r.jump((q,j)=>{
       if(event==='abort'){q.etaSeconds+=8;q.remainingM+=1e6}
       if(event==='skew'&&j<7)q.etaSeconds=null;
       if(event==='flat'&&j<=8){q.etaSeconds=.3;q.remainingM=300;cutoff(q,j)}
       if(event==='midchange'&&j===1)q.dest='OM-4'
     });
     const s=r.next(event==='otherSystem'?['Pyro']:outside,m=>{
       if(event==='swap')m.ship={name:'Other'};
       if(event==='epoch')m.context.epoch=44;
       if(event==='change')m.quantum.dest='OM-4'
     },event==='stale'?600:50);
     assert.notEqual(s.horizon?.kind,'arrival',event);r.cruise(25);assert.ok(!r.sequence.includes('arrival'),event)
   }
 });
 test(tag+'an interrupted check cannot be upgraded after the warning clears',()=>{
   for(const event of ['missile','retarget','gear','jump']){
     const r=replay(mobile);r.jump(missingRange);assert.equal(r.next().horizon?.kind,'exit');
     const s=r.next(port,m=>{
       if(event==='missile')m.context.lamps.misl='MAJOR_FLASHING';
       if(event==='retarget')m.quantum.dest='OM-1';
       if(event==='gear'){m.flags.landed=true;m.context.gear='DEPLOYED'}
       if(event==='jump')m.quantum={dest:'Other',state:'TRAVELING'}
     });
     assert.notEqual(s.horizon?.kind,'arrival');r.cruise(45,port);assert.ok(!r.sequence.includes('arrival'),event)
   }
 });
 test(tag+'COOLDOWN does not precede the confirmed exit, no city is required',()=>{
   const r=replay(mobile);r.jump(cutoff);
   const cool=m=>m.quantum.state='COOLDOWN';
   const a=r.next(outside,cool);assert.equal(a.horizon?.kind,'arrival');assert.equal(a.extra.layer,null);
   r.cruise(105,outside,cool);assert.equal(r.sequence.filter(x=>x==='arrival').length,1);
   assert.ok(!r.sequence.includes('city'))
 });
 test(tag+'the bundled demo deliberately reproduces missing fields before the Levski exit',()=>{
   const e=new Motion(),project=mobile?gauges():m=>m;
   const sequence=[];
   for(let i=1680;i<1980;i++){
     const t=i*50,m=horizonCheck(i);if(i===1779){assert.equal(m.quantum.etaSeconds,null);assert.equal(m.quantum.remainingM,null)}
     e.step(project(m),t);const s=e.sample(t).current,view=s.horizon?.kind||s.key;
     if(view!==sequence.at(-1)?.[0])sequence.push([view,t])
   }
   assert.deepEqual(sequence.slice(-4),[['tunnel',85000],['arrival',89000],['city',92400],['flight',96000]])
 })
}

for(const mobile of [false,true]){
 const tag='RC8 observed exit | '+(mobile?'mobile':'desktop')+' | ';
 test(tag+'missing distance with closing ETA and explicit cooldown confirms intended target',()=>{
   const r=replay(mobile);r.jump(missingRange);
   const a=r.next(outside,m=>m.quantum.state='COOLDOWN').horizon;
   assert.equal(a?.kind,'arrival');assert.equal(a.target,'Levski');
   r.cruise(35,outside,m=>m.quantum.state='COOLDOWN');
   assert.equal(r.sequence.filter(x=>x==='arrival').length,1)
 });
 test(tag+'IDLE then COOLDOWN can upgrade the same exit without restarting',()=>{
   const r=replay(mobile);r.jump(missingRange);
   const a=r.next().horizon;assert.equal(a?.kind,'exit');
   const b=r.next(outside,m=>m.quantum.state='COOLDOWN').horizon;
   assert.equal(b?.kind,'arrival');assert.equal(b.start,a.start);assert.equal(b.target,'Levski')
 });
 test(tag+'early stop and cooldown never pretend to arrive, but show the actual named route ending',()=>{
   const r=replay(mobile);r.jump(q=>{q.etaSeconds+=8;q.remainingM+=1e6});
   const a=r.next(outside,m=>m.quantum.state='COOLDOWN').horizon;
   assert.equal(a?.kind,'interrupt');assert.equal(a.target,'Levski');
   assert.equal(a.interruption.left,1000275);
   assert.equal(a.interruption.fraction,1-1000275/2760000);
   r.cruise(45,outside,m=>m.quantum.state='COOLDOWN');
   assert.ok(!r.sequence.includes('arrival'))
 });
}

for(const mobile of [false,true]){
 const tag='RC8 continuity | '+(mobile?'mobile':'desktop')+' | ';
 test(tag+'cached aligning target survives all in-flight name loss',()=>{
   const r=replay(mobile);r.next(outside,m=>{m.quantum={state:'ALIGNING',dest:'Levski'}});
   r.jump(q=>{q.dest=undefined;q.remainingM=null});
   assert.equal(r.next(outside,m=>m.quantum.state='COOLDOWN').horizon?.target,'Levski')
 });
 test(tag+'a longer unknown-state gap followed by actual cooldown preserves target without fabricating success',()=>{
   const r=replay(mobile);r.jump(q=>{q.remainingM=null});
   for(let i=0;i<5;i++)r.next(outside,m=>{m.quantum={}});
   const a=r.next(outside,m=>m.quantum={state:'COOLDOWN'}).horizon;
   assert.ok(['arrival','exit'].includes(a?.kind));assert.equal(a.target,'Levski')
 });
 test(tag+'no measurements, different destination still produces neutral route exit',()=>{
   const r=replay(mobile);r.jump(q=>{q.dest='Area18';q.remainingM=null;q.etaSeconds=null});
   const a=r.next(outside,m=>m.quantum={state:'COOLDOWN'}).horizon;
   assert.equal(a?.kind,'exit');assert.equal(a.target,'Area18')
 });
}

for(const mobile of [false,true]){
 const tag='RC10 | '+(mobile?'mobile':'desktop')+' | ';
 const early=q=>{q.dest='OM-3';q.etaSeconds+=6;q.remainingM+=1000000};
 const exit=state=>m=>{m.quantum={state}};
 test(tag+'exit with time and range left carries the source tunnel, then restores current speed and heading once',()=>{
   for(const state of ['IDLE','COOLDOWN','OFF']){
     const r=replay(mobile),last=r.jump(early);
     const first=r.next(outside,exit(state)),a=first.horizon;
     assert.equal(a?.kind,'interrupt',state);assert.equal(a.target,'OM-3');
     assert.equal(a.trip.v.model.frameSeq,last.v.model.frameSeq);
     assert.equal(a.start,r.time());assert.equal(a.end-a.start,2390);
     const s=r.cruise(36,outside,m=>{exit(state)(m);m.flight.heading=17;m.flight.speedMps=233});
     assert.equal(s.key,'flight');assert.equal(s.horizon,a);assert.equal(s.v.model.flight.heading,17);
     assert.equal(s.v.model.flight.speedMps,233);assert.equal(s.horizon.interruption.left,1000275);
     r.cruise(52,outside,exit(state));
     assert.deepEqual(r.sequence.slice(-3),['tunnel','interrupt','flight'])
   }
 });
 test(tag+'never invent a target, distance or progress percentage from a countdown',()=>{
   const r=replay(mobile);
   r.jump(q=>{q.dest=undefined;q.remainingM=null;q.etaSeconds+=5});
   const a=r.next(outside,exit('IDLE')).horizon;
   assert.equal(a?.kind,'interrupt');assert.ok(!a.target);
   assert.equal(a.interruption.left,null);assert.equal(a.interruption.fraction,null);
   const b=replay(mobile);
   b.jump(q=>{q.etaSeconds=null;q.remainingM+=1e6});
   assert.equal(b.next(outside,exit('COOLDOWN')).horizon?.kind,'interrupt')
 });
 test(tag+'no false interruption on a missing drive, expired readings, conflicting near distance, retarget, or broken connection',()=>{
   for(const event of ['hole','unknown','stale','near','change','swap','epoch','link','system']){
     const r=replay(mobile);
     r.jump((q,j)=>{
       q.etaSeconds+=8;
       if(event!=='near')q.remainingM+=1e6;
       if(event==='stale'&&j<9){q.remainingM=null;q.etaSeconds=null}
     });
     const s=r.next(event==='system'?['Pyro']:outside,m=>{
       m.quantum={state:'COOLDOWN'};
       if(event==='unknown'||event==='hole')m.quantum={};
       if(event==='change')m.quantum.dest='OM-2';
       if(event==='swap')m.ship={name:'Other'};
       if(event==='epoch')m.context.epoch=205
     },event==='link'?600:50);
     assert.notEqual(s.horizon?.kind,'interrupt',event);
     if(event==='hole'){
       assert.equal(s.key,'tunnel');
       assert.equal(r.next(outside,m=>{m.quantum={state:'TRAVELING',dest:'Levski',remainingM:1e6,etaSeconds:8}}).key,'tunnel')
     }else if(event==='unknown')r.cruise(12,outside,m=>{m.quantum={}});
     assert.ok(!r.sequence.includes('interrupt'),event)
   }
 });
 test(tag+'missile, proximity strip, low hull or another jump preempts the split and never replays it',()=>{
   for(const event of ['missile','prox','hull','jump']){
     const r=replay(mobile);r.jump(early);assert.equal(r.next().horizon?.kind,'interrupt');
     r.cruise(6);
     const s=r.next(outside,m=>{
       if(event==='missile')m.context.lamps.misl='MAJOR_FLASHING';
       if(event==='prox')m.context.lamps.prox='MAJOR_ON';
       if(event==='hull')m.defense.hull=4;
       if(event==='jump')m.quantum={state:'TRAVELING',dest:'OM-4'}
     });
     assert.equal(s.horizon,undefined,event);
     if(event==='prox')assert.ok(s.v.proxBand);
     if(event==='missile')assert.ok(s.v.alarms.includes('MISSILE'));
     if(event==='jump')assert.equal(s.key,'tunnel');
     r.cruise(66);assert.equal(r.sequence.filter(v=>v==='interrupt').length,1,event)
   }
 });
 test(tag+'Horizon rehearsal ends with a second Levski leg cut short at 46 percent',()=>{
   const motion=new Motion(),project=mobile?gauges():m=>m,sequence=[];
   for(let i=1930;i<2160;i++){
     const t=i*50;motion.step(project(horizonCheck(i)),t);motion.step(null,t);
     const s=motion.sample(t).current,a=s.horizon,scene=a?.kind||s.extra.layer?.id||s.key;
     if(sequence.at(-1)?.[0]!==scene)sequence.push([scene,t]);
     if(i===2070){
       assert.equal(a?.target,'Levski');assert.equal(a.interruption.left,202608264);
       assert.equal(Math.floor(a.interruption.fraction*100),46)
     }
   }
   assert.deepEqual(sequence.slice(-3),[['tunnel',99000],['interrupt',103500],['flight',105900]])
 })
}

// Synthetic packets only. Exercise the live reducer *before* both projections.
const {EventStream}=require(path.join(app,'src/telemetry/event-stream.cjs'));
function liveLeg(mobile,baseline='NOMINAL'){
 const host=new EventStream(),motion=new Motion(),project=mobile?gauges():m=>m;
 let n=0,t=0;
 function tick(state,thr='NOMINAL',opts={}){
   t+=opts.dt??50;
   const quantumTravel={state:'QUANTUM_TRAVEL_STATE_'+state};
   if(state==='TRAVELING')Object.assign(quantumTravel,{
     destination:{displayName:opts.dest??'Levski'},etaSeconds:opts.eta,remainingDistanceM:opts.left
   });
   const annunciators={thr:'ANNUNCIATOR_STATE_'+thr,wpn:'ANNUNCIATOR_STATE_MINOR_ON'};
   if(opts.alarm)annunciators[opts.alarm]='ANNUNCIATOR_STATE_MAJOR_FLASHING';
   const raw={game:{state:'GAME_STATE_IN_GAME'},header:{sequence:++n},
     actor:{state:{crewRole:'ACTOR_CREW_ROLE_PILOT',locomotion:'ACTOR_LOCOMOTION_STATE_SEATED',
       location:{hierarchy:[{displayName:'Nyx'}]}}},
     vehicle:{state:{name:opts.ship||'Test ship',health:opts.hull??1,
       masterMode:{mode:'VEHICLE_MASTER_MODE_NAVIGATION'},flight:{state:{isLanded:false},instruments:{speed:0,heading:150}},
       power:{powerplants:true,engines:true,shieldGenerators:false},annunciators,quantumTravel}}};
   const packet=host.push(withContext(buildLiveModel(raw,t),raw),raw,t);
   const m=project(packet);
   assert.equal(m.context.lamps.thr,thr);
   if(opts.dt>=500)assert.notEqual(m.context.qtThrStandby,true);
   motion.step(m,t);motion.step(null,t);
   return motion.sample(t).current
 }
 for(let i=0;i<25;i++)tick('ALIGNING',baseline);
 return tick
}
for(const mobile of [false,true]){
 const tag='RC9 | '+(mobile?'mobile':'desktop')+' | ';
 test(tag+'a travel-only THR plus one second of residual THR cannot swallow the named arrival',()=>{
   for(const dest of ['Levski','OM-3']){
     const f=liveLeg(mobile);
     for(let i=0;i<220;i++){
       const q=f('TRAVELING',i<5?'NOMINAL':i<30?'MAJOR_FLASHING':'MAJOR_ON',
         {dest,eta:Math.ceil((220-i)/20),left:Math.round(360000000*((220-i)/220)**2)});
       assert.equal(q.key,'tunnel');assert.ok(!q.v.alarms.includes('THR'));
       assert.ok(q.v.alarms.includes('WPN'));assert.ok(!q.extra.ann?.major)
     }
     let scene;
     for(let i=0;i<52;i++){
       const s=f('COOLDOWN',i<23?'MAJOR_ON':'NOMINAL');
       scene??=s.horizon;
       assert.equal(scene?.kind,'arrival');assert.equal(scene.target,dest);
       assert.equal(s.horizon,scene);assert.ok(scene.trip);assert.ok(!s.v.alarms.includes('THR'));
       assert.equal(s.extra.layer,null)
     }
     for(let i=0;i<80;i++)assert.ok(!f('IDLE').horizon?.city)
   }
 });
 test(tag+'travel hides only THR, including late, recurrent and unclassified warnings',()=>{
   const major='MAJOR_ON';
   for(const event of ['prior','late','recur','worse','hull','power','hit','ship','link','entryUnknown']){
     const f=liveLeg(mobile,event==='prior'?major:event==='entryUnknown'?'UNSPECIFIED':'NOMINAL');
     if(event==='late')for(let i=0;i<18;i++)f('TRAVELING');
     if(event==='worse')f('TRAVELING','MINOR_ON');
     if(['hull','power','hit','ship','link','recur'].includes(event)){
       assert.ok(!f('TRAVELING',major).v.alarms.includes('THR'));
       if(event==='recur')f('TRAVELING')
     }
     const opts=({hull:{hull:.98},power:{alarm:'pwr'},hit:{alarm:'hit'},ship:{ship:'Another ship'},link:{dt:550}})[event];
     let s=f('TRAVELING',major,opts);
     if(event==='link'){
       // Reconnect returns to standby until the second fresh vehicle frame.
       assert.equal(s.v.home,'standby');s=f('TRAVELING',major)
     }
     assert.equal(s.v.home,'quantum');assert.ok(!s.v.alarms.includes('THR'),event);
     assert.ok(!s.extra.ann?.keys.includes('THR'),event);
     if(event==='power')assert.ok(s.v.alarms.includes('PWR'))
   }
 });
 test(tag+'fault persistence, recurrence, clear and missile preemption during arrival',()=>{
  for(const cause of ['recur','timeout','clear','misl','pwr']){
   const f=liveLeg(mobile);
   for(let i=1;i<=20;i++)f('TRAVELING','MAJOR_ON',{eta:(21-i)/20,left:(20-i)*10000});
   const first=f('COOLDOWN',cause==='recur'?'NOMINAL':'MAJOR_ON');
   assert.equal(first.horizon?.kind,'arrival');
   if(['misl','pwr'].includes(cause)){
    const a=f('COOLDOWN','MAJOR_ON',{alarm:cause});
    assert.ok(a.v.alarms.includes(cause==='misl'?'MISSILE':'PWR'));assert.equal(a.horizon,undefined);
    for(let i=0;i<55;i++)assert.equal(f('COOLDOWN').horizon,undefined);
    continue
   }
   let done=false;
   for(let i=0;i<70;i++){
     const a=f('COOLDOWN',cause==='clear'?'NOMINAL':'MAJOR_ON');
     if(a.horizon){
      assert.equal(a.horizon,first.horizon);assert.ok(!a.v.alarms.includes('THR'));assert.ok(!done)
     }else{
      assert.equal(a.key,'flight');assert.equal(a.v.alarms.includes('THR'),cause!=='clear');done=true
     }
   }
   assert.ok(done)
  }
 });
 test(tag+'late THR on arrival does not delay or cover the first frame',()=>{
   const r=replay(mobile);
   r.jump((q,j,m)=>{if(j<6)m.context.lamps.thr='MAJOR_ON'});
   const edit=m=>{m.context.lamps.thr='MAJOR_ON';m.quantum.state='COOLDOWN'};
   const first=r.next(outside,edit);
   assert.equal(first.horizon?.kind,'arrival');assert.ok(!first.extra.ann?.major);
   const s=r.cruise(40,outside,edit);
   assert.equal(s.horizon?.kind,'arrival');assert.equal(s.horizon.start,first.v.notice.start)
 });
 test(tag+'interrupted travel hides only residual THR until it clears',()=>{
  for(const carry of [true,false]){
   const r=replay(mobile),fault=m=>m.context.lamps.thr='MAJOR_ON';
   r.jump((q,j,m)=>{q.remainingM+=1e6;q.etaSeconds+=6;if(carry)fault(m)});
   const s=r.next(outside,fault);
   assert.equal(s.v.alarms.includes('THR'),!carry);
   if(carry){
    assert.equal(s.horizon?.kind,'interrupt');r.next();
    const n=r.next(outside,fault);assert.ok(n.v.alarms.includes('THR'));assert.equal(n.horizon,undefined)
   }
  }
 });
 test(tag+'ordinary calibration and flight always report THR, no fade into travel',()=>{
  const f=liveLeg(mobile);
  for(const state of ['IDLE','ALIGNING'])assert.ok(f(state,'MAJOR_ON').v.alarms.includes('THR'));
  const n=f('TRAVELING','MAJOR_ON');assert.ok(!n.v.alarms.includes('THR'));assert.ok(!n.extra.ann?.keys.includes('THR'))
 });
 test(tag+'unnamed exit fills a new stable location without replacing the animation',()=>{
  for(const rows of [['Nyx','Stanton Gateway'],['Nyx','Checkmate Station']]){
   const r=replay(mobile);r.cruise(10,port);r.jump(q=>delete q.dest,port);
   const first=r.next(outside);assert.equal(first.horizon?.kind,'arrival');
   const second=r.cruise(4,rows);
   assert.equal(second.horizon.target,rows.at(-1));assert.equal(second.horizon,first.horizon);
   assert.ok(!second.v.model.quantum.dest);
   assert.equal(r.sequence.filter(k=>k==='arrival').length,1)
  }
 });
 test(tag+'stale departure, transient place, system and changed system cannot label an unnamed arrival',()=>{
  for(const rows of [['Nyx','Start Station'],['Nyx System'],['Nyx','Unknown'],['Nyx'],['Pyro','Other Station']]){
   const r=replay(mobile),start=['Nyx','Start Station'];r.cruise(10,start);r.jump(q=>delete q.dest,start);
   r.next(['Nyx','One tick only']);const n=r.cruise(5,rows);
   assert.ok(!n.v.notice?.target,rows.join('/'))
  }
 });
 test(tag+'never replace the known destination or label an early exit',()=>{
  const rows=['Nyx','Stanton Gateway'];
  const a=replay(mobile);a.jump();assert.equal(a.cruise(5,rows).horizon.target,'Levski');
  const b=replay(mobile);b.jump(q=>{delete q.dest;q.remainingM+=1e6;q.etaSeconds+=6});
  const n=b.cruise(5,rows);assert.notEqual(n.horizon?.kind,'arrival');assert.ok(!n.horizon?.target)
 });
}
