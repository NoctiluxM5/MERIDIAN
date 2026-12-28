'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {EventEmitter}=require('node:events'),path=require('node:path');
const mgr=require(path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'),'src/sensor-manager.cjs'));
function setup(opts={}){
 let t=100000,ok=false;
 const tasks=[],children=[],states=[];
 const s=mgr.create({now:()=>t,check:()=>ok,changed(){},log(v){states.push(v)},
  start(force){
   const proc=Object.assign(new EventEmitter(),{force,count:0,unref(){},restart(){this.count++},clear(){}});
   children.push(proc);return proc
  },
  delay(fn,n){tasks.push({at:t+n,fn});return {}},...opts});
 function tick(n){
  const target=t+n;
  while(tasks.sort((a,b)=>a.at-b.at)[0]?.at<=target){const a=tasks.shift();t=a.at;a.fn()}
  t=target
 }
 return {s,children,states,tick,report(v){ok=v;s.observe(v)}}
}
test('only usable fresh temperature or power counts, a fan alone is insufficient',()=>{
 const f={at:4000,ok:true,cpuTempC:null,cpuPowerW:null,cpuFanRpm:900};
 for(const v of [0,null,-1,NaN,Infinity,'80'])assert.equal(mgr.usable({...f,cpuPowerW:v},4100),false);
 for(const v of [{cpuTempC:55},{cpuPowerW:80}]){
  assert.ok(mgr.usable({...f,...v},4100));
  assert.ok(!mgr.usable({...f,...v},10000));
  assert.ok(!mgr.usable({...f,...v},4100,4050))
 }
});
test('login defers the initial request, an early click cancels deferred duplicate',()=>{
 for(const early of [false,true]){
  const {s,tick,children}=setup({login:true});s.ensure();tick(11000);s.ensure();
  assert.equal(children.length,0);
  if(early)s.retry();tick(1100);assert.equal(children.length,1)
 }
});
test('output disabled while waiting never requests elevation',()=>{
 const {s,tick,children}=setup({login:true,needed:()=>false});
 s.ensure();tick(13000);assert.equal(children.length,0)
});
test('live but silent bridge can restart only once and must confirm exit',()=>{
 const {s,children,tick,report}=setup();s.ensure();tick(26000);
 assert.equal(s.state,'stale');assert.ok(s.canRetry);s.retry();s.retry();s.ensure();
 assert.equal(children[0].count,1);assert.equal(children.length,1);
 children[0].emit('exit',7);s.ensure();tick(649);assert.equal(children.length,1);
 tick(1);assert.equal(children.length,2);assert.equal(children[1].force,true);
 children[0].emit('error',Error());assert.equal(s.state,'pending');
 report(true);tick(30000);assert.equal(s.state,'ready');assert.equal(children.length,2)
});
test('an unresponsive helper is never duplicated or force-killed',()=>{
 const {s,children,tick}=setup();s.ensure();tick(26000);s.retry();tick(14000);
 assert.equal(s.state,'timeout');s.ensure();assert.equal(children.length,1);
 children[0].emit('exit',7);tick(10000);assert.equal(children.length,1)
});
test('late fresh data cancels passive recovery without restarting',()=>{
 const {s,tick,report,children}=setup();s.ensure();report(true);report(false);tick(1650);
 report(true);tick(10000);assert.equal(s.state,'ready');assert.equal(children.length,1)
});
for(const [code,name] of [[4,'denied'],[8,'busy'],[3,'missing'],[1,'failed']])test('no automatic re-prompt on '+name,()=>{
 const {s,tick,children}=setup();s.ensure();children[0].emit('exit',code);tick(60000);
 s.ensure();assert.equal(s.state,name);assert.equal(children.length,1);
 s.retry();assert.equal(children.length,code===3?1:2)
});
test('partial readings permit manual repair, full readings turn the action off',()=>{
 const {s}=setup();s.ensure();s.observe(true,100001,true);assert.equal(s.canRetry,true);
 s.observe(true,100002,false);assert.equal(s.canRetry,false)
});
