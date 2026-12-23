'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'));
const load=require('node:module').createRequire(path.join(root,'package.json'));
const {createBoarding}=load('./src/boarding.cjs');
const {gauges}=load('./src/mobile-model.cjs');
const {BoardingReview,roster}=load('./src/boarding-review.cjs');
const styles=load('./src/renderer/v5/boarding-styles.js');
const read=f=>fs.readFileSync(path.join(root,'src/renderer',f),'utf8');
const env=vm.createContext({document:{body:{append(){},dataset:{mode:'demo'}},createElement:()=>({getContext:()=>({})})},window:{},Path2D:class{}});
for(const [,f] of read('demo.html').matchAll(/script src="(.*?)"/g)){
 if(f!=='v5/player.js')vm.runInContext(read(f),env,{filename:f})
}
const {Fleet,Motion,DisplayTheme,sampleFrame}=vm.runInContext('({Fleet,Motion,DisplayTheme,sampleFrame})',env);
const models=['600i Executive-Edition','F8C Lightning Executive Edition'];
const expected=['A','B','C1','C2','C3'];
const seated={flags:{hasVehicle:true,landed:true},context:{motion:'LANDED'},flight:{speedMps:0}};
const away={flags:{onFoot:true},context:{motion:'ON_FOOT'}};
const pilot={home:'pilot',alarms:[]},foot={home:'foot',alarms:[]};
test('Executive | exact model or variant class required, both catalogues agree',()=>{
 assert.deepEqual(roster.filter(styles.special).map(x=>x.model).sort(),models);
 for(const rec of roster){
  const ship=Fleet.lookup({manufacturer:rec.maker,name:rec.model});
  assert.deepEqual(styles.options(ship),models.includes(rec.model)?expected:['A','02'])
 }
 for(const name of ['600i','600i Touring','F8C','F8C Lightning','F8A Lightning','Executive','600i Executive Unknown']){
  assert.equal(styles.special(Fleet.lookup({name})),false)
 }
 for(const name of ['600i Exec','F8C Executive','F8C Lightning Exec','600i Explorer Executive Edition']){
  assert.equal(styles.special(Fleet.lookup({name})),true);
  assert.equal(styles.special(Fleet.lookup({name,manufacturer:'Drake'})),false)
 }
});
test('Executive | one draw per confirmed visit survives loading, seat bounce and delayed identity',()=>{
 let draws=0;
 const stamp=createBoarding(()=>[.19999,.2,.4,.6,.8,.99999][draws++]);
 const seen=[];
 for(let i=0;i<6;i++){
  const t=i*8000;
  assert.equal(stamp({...seated,context:{game:'LOADING'}},t).boarding,undefined);
  const first=stamp(seated,t+10).boarding;
  assert.equal(first.age,0);
  assert.equal(first.id,i+1);
  stamp(away,t+100);stamp(away,t+1599);
  const next=stamp({...seated,ship:{name:models[i%2]}},t+1600);
  assert.equal(next.boarding.id,first.id);
  assert.equal(next.boarding.edition,first.edition);
  assert.deepEqual(gauges()(next).boarding,next.boarding);
  assert.equal(draws,i+1);
  seen.push(first.edition);
  stamp(away,t+2100);stamp(away,t+3800)
 }
 assert.deepEqual(seen,[...expected,'C3'])
});
test('Executive | demo hold, V, replay and complete rounds use the correct per-ship pool',()=>{
 const review=new BoardingReview(()=>{},{random:()=>0,now:()=>0});
 try{
  for(const name of [...models,'600i','F8C Lightning']){
   const id=roster.findIndex(x=>x.model===name);
   review.command('pick',id);
   const pool=styles.options(roster[id]);
   for(const selection of pool){
    assert.equal(review.snapshot().style,selection);
    assert.equal(review.snapshot().held,true);
    review.command('replay');assert.equal(review.snapshot().style,selection);
    assert.equal(review.snapshot().held,false);
    review.command('hold');review.command('swap')
   }
   assert.equal(review.snapshot().style,pool[0])
  }
  for(let i=0;i<6;i++){
   review.command('pick',roster.findIndex(x=>x.model===models[0]));
   assert.equal(review.snapshot().style,expected[i%5]);
   review.nextRound()
  }
 }finally{review.close()}
});
for(const name of models)test('Executive | '+name+' draws the same scene and duration on both clients in both themes',()=>{
 const ship=Fleet.lookup({name});
 for(const [k,style] of expected.entries()){
  const stamp=createBoarding(()=>(k+.5)/5);
  const desktop=new Motion(),mobile=new Motion(),project=gauges();
  const frames=[];
  for(let i=0;i<100;i++){
   const m=sampleFrame(260);
   m.source='live';m.frameSeq=i;m.contract={tracked:false};
   m.ship={code:'Vehicle_'+ship.classId,name:i<12?'':'localized',manufacturer:ship.maker};
   const packet=stamp(m,i*50);
   desktop.step(packet,i*50);
   mobile.step(project(packet),i*50);
   if(i===27||i===52)DisplayTheme.set(i===27?'light':'dark');
   const d=desktop.overlay,b=mobile.overlay;
   assert.equal(d?.style,b?.style);
   if(!d)continue;
   assert.equal(d.style,style);assert.equal(d.ship.model,name);
   assert.equal(d.start,b.start);assert.equal(d.end,b.end);
   assert.equal(d.end-d.start,ship.maker==='Origin'?3241:2721);
   frames.push(d.start)
  }
  assert.ok(frames.length>46);assert.equal(new Set(frames).size,1);
  assert.equal(desktop.overlay,null);assert.equal(mobile.overlay,null)
 }
});
test('Executive | a real, quick reboarding gets a new welcome, stale and duplicate tickets stay silent',()=>{
 const engine=new Motion(),ship={name:models[0]};
 const visit=(id,age=350,edition='B')=>({...seated,ship,boarding:{id,age,style:'A',edition}});
 engine.boarding(visit(1),pilot,0);
 assert.equal(engine.overlay.style,'B');
 engine.boarding(away,foot,700);
 engine.boarding(away,foot,2400);
 engine.boarding(visit(2,400,'C2'),pilot,2800);
 assert.equal(engine.overlay.style,'C2');
 engine.clear();engine.boarding(visit(2),pilot,11100);assert.equal(engine.overlay,null);
 engine.clear();engine.boarding(visit(3,3000),pilot,19100);assert.equal(engine.overlay,null);
 engine.clear();engine.boarding(visit(4),{...pilot,alarms:['MISSILE']},28400);assert.equal(engine.overlay,null);
 engine.clear();engine.boarding({...visit(5),ship:{name:'600i'}},pilot,40000);
 assert.equal(engine.overlay.style,'A');
 engine.clear();engine.boarding({...visit(6),ship:{name:'F8C'},boarding:{id:6,age:0,style:'02',edition:'C3'}},pilot,50000);
 assert.equal(engine.overlay.style,'02')
});
test('Executive | a shield impact interrupts all five sequences on the same accepted packet',()=>{
 for(const name of models)for(const [k] of expected.entries())for(const mobile of [false,true]){
  const engine=new Motion(),stamp=createBoarding(()=>(k+.25)/5),project=mobile?gauges():x=>x;
  for(let i=0;i<=25;i++){
   const m=sampleFrame(260);
   m.source='live';m.frameSeq=i;m.contract={tracked:false};m.ship={name};
   if(i===25)m.defense.faces[0]-=52;
   engine.step(project(stamp(m,i*50)),i*50)
   if(i===24)assert.equal(engine.overlay?.style,expected[k])
  }
  assert.equal(engine.overlay,null)
 }
});

test('Gallery | held frames reuse the model across repaints and discard it on a new cue',()=>{
 const Reel=vm.runInContext('BoardingReel',env);
 const r=new Reel(),q={serial:1,maker:'Origin',model:models[0],style:'B',held:true,elapsed:1500};
 r.accept(q,0);
 const frame=r.drive(0);
 assert.equal(frame[0].current.overlay.ship.model,models[0]);
 for(let i=0;i<300;i++){
  DisplayTheme.set(i%2?'light':'dark');
  assert.equal(r.drive(20*i),frame);
 }
 r.accept({...q,serial:2,style:'C2'},6000);
 const replacement=r.drive(6000);
 assert.notEqual(replacement,frame);
 assert.equal(replacement[0].current.overlay.style,'C2');
 r.accept({...q,serial:3,held:false,elapsed:0},6100);
 assert.ok(r.drive(6200)[1]<r.drive(6600)[1]);
 DisplayTheme.set('dark')
});
