'use strict';
// Exercise the shipped clocks, including the digits selected for each palette.
// The canvas records rendering commands only. No browser or game is required.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const app=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'));
const {gauges}=require(path.join(app,'src/mobile-model.cjs'));
const read=f=>fs.readFileSync(path.join(app,'src/renderer',f),'utf8');
const scripts=[...read('demo.html').matchAll(/script src="(.*?)"/g)]
 .map(m=>m[1]).filter(f=>!f.endsWith('/player.js'));
const compiled=f=>new vm.Script(read(f),{filename:f});
const shared=scripts.map(compiled),phone=['screen-layout.js','v5/mobile-view.js'].map(compiled);
const align={state:'ALIGNING',dest:'Crusader',calibration:1,spool:1};
const travel=(etaSeconds,remainingM)=>({state:'TRAVELING',dest:'Crusader',etaSeconds,remainingM});
function replay(mobile){
 let digits='',snapshots=0;
 const noop=()=>{},gradient=()=>({addColorStop:noop});
 const ctx=new Proxy({globalAlpha:1,measureText:t=>({width:12*String(t).length}),
  getTransform:()=>({a:1,b:0,c:0,d:1,e:0,f:0}),drawImage(){snapshots++},
  createLinearGradient:gradient,createRadialGradient:gradient},{get:(o,k)=>o[k]??noop});
 const env=vm.createContext({window:{screen:{},addEventListener:noop},navigator:{},console,
  document:{body:{append:noop,dataset:{mode:'demo'}},createElement:()=>({style:{},getContext:()=>ctx}),
   getElementById:()=>null,addEventListener:noop},matchMedia:()=>({}),innerWidth:1300,innerHeight:600,
  devicePixelRatio:1,Path2D:class{},getComputedStyle:()=>({}),captureDigit:g=>{digits+=g}});
 for(const script of mobile?[...shared,...phone]:shared)script.runInContext(env);
 const api=vm.runInContext(`(()=>{
   const original=dig;
   dig=(g,x,y,h,...args)=>{if(h===84)captureDigit(g);original(g,x,y,h,...args)};
   return {Motion,horizonCheck,paint:(frame,ms,mobile,theme,reduced)=>{
     DisplayTheme.set(theme);quiet=reduced;
     if(mobile)MobileView.draw(frame,ms/1000,ms);
     else dialFace(frame.current,ms/1000)
   }}
 })()`,env);
 const motion=new api.Motion(),project=mobile?gauges():m=>m;
 let now=0,seq=0,frame;
 function send(q,code='ORIG_m80',n=1){
  for(let i=0;i<n;i++){
   const m=api.horizonCheck(950);
   m.source='live';m.context.epoch=1;m.frameSeq=++seq;m.ship.code=code;
   m.context.op='QUANTUM_NAVIGATION';m.flight.masterMode='NAV';
   m.quantum=q;
   now+=50;
   motion.step(project(m),now);motion.step(null,now);frame=motion.sample(now)
  }
  return frame.current
 }
 send({state:'IDLE'},undefined,20);
 return {send,get frame(){return frame},get now(){return now},
  paint(theme='dark',reduced=false){
   digits='';snapshots=0;api.paint(frame,now,mobile,theme,reduced);return {digits,snapshots}
  }}
}
for(const mobile of [false,true]){
 const tag=(mobile?'mobile':'desktop')+' | ';
 test(tag+'integer ETA ticks settle once, freshness still follows every packet',()=>{
   const r=replay(mobile);
   r.send(travel(8,1e6),undefined,25);
   assert.equal(r.paint().digits,'00:08');
   r.send(travel(7,9e5));const tick=r.now;
   assert.equal(r.paint('dark',true).digits,'00:07');
   r.send(travel(7,8e5),undefined,2);
   const intermediate=r.paint().digits;
   assert.ok(intermediate.includes('7')&&intermediate.includes('8'),'both digits during roll');
   const s=r.send(travel(7,7e5),undefined,2);
   assert.equal(s.v.transit.etaAt,r.now);
   assert.equal(r.now-tick,200);
   for(const theme of ['dark','light'])assert.equal(r.paint(theme).digits,'00:07');
   r.send(travel(6.6,6e5));
   assert.equal(r.paint().digits,'00:07');
   r.send(travel(1,300));r.send(travel(0,0));
   for(const theme of ['dark','light'])assert.equal(r.paint(theme).digits,'00:00');
   r.send(travel(0,0),undefined,8);
   assert.equal(r.paint().digits,'00:00');
   assert.equal(r.frame.current.v.transit.etaAt,r.now)
 });
 test(tag+'arrival and interruption stay with the ship that exited',()=>{
   for(const kind of ['arrival','interrupt']){
     const r=replay(mobile),arrive=kind==='arrival';
     for(let i=30;i>0;i--)r.send(travel(i/20+(arrive?0:5),i*i*150+(arrive?0:1e6)));
     const s=r.send({state:'COOLDOWN'});
     assert.equal(s.horizon?.kind,kind);
     const next=r.send({state:'IDLE'},'ORIG_400i');
     assert.equal(next.key,'flight');assert.ok(!next.horizon&&!next.v.notice);
     assert.ok(!r.frame.old);
     assert.ok(!r.send({state:'IDLE'},'ORIG_400i',18).horizon)
   }
 });
 test(tag+'brief missing alignment is bridged only for the same hull',()=>{
   const r=replay(mobile);
   assert.equal(r.send(align,undefined,20).key,'align');
   const same=r.send({});
   assert.equal(same.v.model.quantum.dest,'Crusader');
   if(mobile)r.paint();
   const changed=r.send({},'ORIG_400i');
   assert.equal(changed.key,'flight');assert.equal(changed.v.model.quantum.dest,undefined);
   assert.ok(!r.frame.old);
   if(mobile)assert.equal(r.paint().snapshots,0,'must not crossfade a previous ship');
   const next={...align,dest:'ArcCorp'};
   assert.equal(r.send(next,'ORIG_400i').key,'flight');
   const ready=r.send(next,'ORIG_400i',6);
   assert.equal(ready.key,'align');assert.equal(ready.v.model.quantum.dest,'ArcCorp')
 });
 test(tag+'direct swap at the travel exit never inserts a previous target',()=>{
   const r=replay(mobile);
   r.send(travel(2,1e6),undefined,12);r.send(travel(.1,500));
   const n=r.send({state:'COOLDOWN'},'ORIG_400i');
   assert.equal(n.key,'flight');assert.ok(!n.v.notice&&!n.horizon&&!r.frame.old)
 });
}
