'use strict';
const {PassThrough}=require('node:stream');
const {test}=require('node:test'),assert=require('node:assert/strict');
const {EventEmitter}=require('node:events'),path=require('node:path');
const mgr=require(path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'),'src/sensor-manager.cjs'));
function setup(opts={}){
 let t=100000,ok=false;
 const tasks=[],children=[],states=[];
 const s=mgr.create({now:()=>t,check:()=>ok,changed(){},log(v){states.push(v)},
  start(force){
   const proc=Object.assign(new EventEmitter(),{stdout:new PassThrough(),force,count:0,unref(){},restart(){this.count++},clear(){}});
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
 const {s,children,tick,report}=setup();s.ensure();children[0].stdout.write('SENSOR/1 started\n');tick(26000);
 assert.equal(s.state,'nodata');assert.ok(s.canRetry);s.retry();s.retry();s.ensure();
 assert.equal(children[0].count,1);assert.equal(children.length,1);
 children[0].emit('close',7);s.ensure();tick(649);assert.equal(children.length,1);
 tick(1);assert.equal(children.length,2);assert.equal(children[1].force,true);
 children[0].emit('error',Error());assert.equal(s.state,'pending');
 report(true);tick(30000);assert.equal(s.state,'ready');assert.equal(children.length,2)
});
test('an unresponsive helper is never duplicated or force-killed',()=>{
 const {s,children,tick}=setup();s.ensure();children[0].stdout.write('SENSOR/1 started\n');tick(26000);s.retry();tick(14000);
 assert.equal(s.state,'timeout');s.ensure();assert.equal(children.length,1);
 children[0].emit('close',7);tick(10000);assert.equal(children.length,1)
});
test('late fresh data cancels passive recovery without restarting',()=>{
 const {s,tick,report,children}=setup();s.ensure();report(true);report(false);tick(1650);
 report(true);tick(10000);assert.equal(s.state,'ready');assert.equal(children.length,1)
});
for(const [code,name] of [[4,'denied'],[8,'busy'],[3,'missing'],[1,'failed']])test('no automatic re-prompt on '+name,()=>{
 const {s,tick,children}=setup();s.ensure();children[0].emit('close',code);tick(60000);
 s.ensure();assert.equal(s.state,name);assert.equal(children.length,1);
 s.retry();assert.equal(children.length,code===3?1:2)
});
test('partial readings permit manual repair, full readings turn the action off',()=>{
 const {s,children}=setup();s.ensure();children[0].stdout.write('SENSOR/1 started\n');s.observe(true,100001,true);assert.equal(s.canRetry,true);
 s.observe(true,100002,false);assert.equal(s.canRetry,false)
});
test('R2 | damaged sensor package requires a new check before manual recovery',()=>{
 const {s,children,tick,report}=setup();s.ensure();children[0].emit('close',10);
 assert.equal(s.state,'integrity');assert.ok(s.canRetry);
 assert.match(s.message('en'),/file check/);assert.match(s.message('zh-CN'),/校验/);
 report(true);s.ensure();tick(60000);
 assert.equal(s.state,'integrity');assert.equal(children.length,1);
 report(false);s.retry();s.retry();assert.equal(children.length,2);
 stage(children[1],'requesting','started');report(true);
 assert.equal(s.state,'ready');assert.equal(s.canRetry,false)
});

function stage(proc,...lines){
 proc.stdout.write(lines.map(s=>'SENSOR/1 '+s+'\r\n').join(''))
}
for(const [origin,state] of [['internet','marked'],['local','consent'],['unknown','consent']]){
 test('Issue #4 | '+origin+' request can answer late without a restart flag or another prompt',()=>{
  const {s,tick,children,report,states}=setup();s.ensure();
  const p=children[0];stage(p,'preflight','trust '+origin+' unknown','requesting');
  tick(7999);assert.equal(s.state,'pending');
  tick(1);assert.equal(s.state,state);
  stage(p,'trust '+origin+' unsigned');
  assert.deepEqual(s.diagnostics,{zone:origin,signature:'unsigned',errorCode:null,owned:false});
  for(let i=0;i<4;i++){s.retry();s.ensure();tick(15000)}
  assert.equal(s.canRetry,false);assert.equal(p.count,0);assert.equal(children.length,1);
  assert.equal(s.state,state);assert.ok(s.message('zh-CN')&&s.message('en'));
  assert.ok(!states.some(x=>/retry|stale|restarting/.test(x)));
  stage(p,'started');tick(19999);
  assert.equal(s.state,'starting');assert.equal(s.canRetry,false);
  tick(1);assert.equal(s.state,'nodata');assert.equal(s.canRetry,true);
  report(true);assert.equal(s.state,'ready');assert.equal(s.canRetry,false);
  assert.equal(states.filter(x=>x.includes('first-reading')).length,1);
  assert.equal(children.length,1)
 })
}
test('Issue #4 | missing handoff cannot be mistaken for a running bridge',()=>{
 const {s,children,tick}=setup();s.ensure();tick(12000);
 assert.equal(s.state,'launchTimeout');s.retry();assert.equal(children[0].count,0);
 stage(children[0],'requesting');tick(8000);assert.equal(s.state,'consent');
 stage(children[0],'trust internet unsigned');assert.equal(s.state,'marked');
 stage(children[0],'started');tick(400);s.observe(true);assert.equal(s.state,'ready')
});
test('Issue #4 | accept only bounded protocol lines and redact unexpected output',()=>{
 const {s,children,states,tick}=setup();s.ensure();const p=children[0];
 p.stdout.write('private-profile\nSENSOR/1 trust internet private-profile\nSENSOR/1 error 1223 raw-info\n');
 p.stdout.write('a'.repeat(4096));p.stdout.write('SENSOR/1 started\n');
 p.stdout.write('SEN');p.stdout.write('SOR/1 trust inter');p.stdout.write('net unknown\r');p.stdout.write('\nSENSOR/1 requesting\n');
 tick(8100);assert.equal(s.state,'marked');assert.equal(s.diagnostics.owned,false);
 assert.equal(s.diagnostics.errorCode,null);assert.doesNotMatch(states.join(' '),/private-profile|raw-info/);
 stage(p,'error 1260');p.emit('close',9);
 assert.equal(s.state,'blocked');assert.equal(s.diagnostics.errorCode,1260);
 s.ensure();tick(30000);assert.equal(children.length,1);
 s.retry();assert.equal(children.length,2);assert.equal(s.diagnostics.errorCode,null);
 stage(p,'started');assert.equal(s.diagnostics.owned,false)
});
test('Issue #4 | approved launch with partial report has no false timeout or duplicate process',()=>{
 const {s,tick,children}=setup();s.ensure();const p=children[0];
 stage(p,'requesting');s.observe(true,100001,true);assert.equal(s.canRetry,false);
 stage(p,'started');assert.equal(s.state,'ready');assert.equal(s.canRetry,true);
 tick(30000);s.observe(true,130000,false);assert.equal(s.canRetry,false);
 s.observe(false);tick(700);s.observe(true);s.observe(false);tick(901);
 assert.equal(s.state,'retry1');tick(710);assert.equal(s.state,'retry2');
 s.observe(true);tick(4000);assert.equal(s.state,'ready');assert.equal(children.length,1)
});
test('Issue #4 | other folder exits voluntarily; do not close it or ignore a shared report',()=>{
 const {s,children,tick,report}=setup();s.ensure();const p=children[0];
 stage(p,'preflight');p.emit('close',8);tick(40000);s.ensure();
 assert.equal(s.state,'busy');assert.equal(p.count,0);assert.equal(children.length,1);
 report(true);assert.equal(s.state,'shared');s.retry();assert.equal(children.length,1)
});
test('Issue #4 | stopping all outputs during a confirmed restart cancels the new launch',()=>{
 let enabled=true;
 const {s,children,tick}=setup({needed:()=>enabled});s.ensure();
 stage(children[0],'started');tick(20000);s.retry();children[0].emit('close',7);
 enabled=false;tick(1000);assert.equal(children.length,1);assert.equal(s.state,'');
 enabled=true;s.ensure();assert.equal(children.length,2)
});
test('Issue #4 | cancelled permission and failed supervisor never turn into an automatic retry',()=>{
 const {s,children,tick}=setup();s.ensure();stage(children[0],'requesting','error 1223');
 children[0].emit('close',4);assert.equal(s.state,'denied');assert.equal(s.diagnostics.errorCode,1223);
 tick(120000);s.ensure();assert.equal(children.length,1);
 s.retry();const p=children.at(-1);p.emit('error',Error('private error detail'));p.emit('close',8);
 assert.equal(s.state,'failed');assert.equal(children.length,2)
});
