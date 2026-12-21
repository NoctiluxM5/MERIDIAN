'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const app=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'));
const {instrumentLayout}=require(path.join(app,'src/renderer/screen-layout.js'));
const {createScreenAwake}=require(path.join(app,'src/renderer/screen-awake.js'));
const tick=()=>new Promise(ok=>setImmediate(ok));
function nativeLock(){
 const lock=new EventTarget();
 Object.assign(lock,{released:false,count:0,release(){
  this.released=true;this.count++;this.dispatchEvent(new Event('release'));return Promise.resolve()
 }});
 return lock
}
function fixture(overrides={}){
 const f={plays:0,stops:0,saved:[],changes:[]};
 f.ctrl=createScreenAwake({preferred:true,gestureRequired:false,request:null,
  video:fail=>{f.fail=fail;return {start(){f.plays++},close(){f.stops++}}},
  save:v=>f.saved.push(v),change:v=>f.changes.push(v),...overrides});
 return f
}
test('automatic layout follows the viewport and never applies a physical sensor angle',()=>{
 for(const [w,h] of [[390,844],[844,390],[320,568],[568,320],[812,812],[755,834],[834,755],[800,1280],[1600,900],[390,950],[360,1170],[1280,372]]){
  const a=instrumentLayout(w,h);
  assert.equal(a.turn,0);assert.equal(a.portrait,w<h);assert.equal(a.tall,w/h<.82);
  const scale=Math.min(w/a.W,h/a.H);
  assert.ok(scale*a.W<=w+.01&&scale*a.H<=h+.01);
  assert.ok(Math.abs(a.W/a.H-a.ratio)<1e-6)
 }
});
test('manual turn only applies to a locked portrait viewport, never a hinge pane',()=>{
 for(const sign of [1,-1]){
  const rotated=instrumentLayout(390,844,sign);
  assert.equal(rotated.turn,sign);assert.equal(rotated.wd,844);assert.equal(rotated.ht,390);
  assert.equal(rotated.portrait,false);assert.equal(rotated.tall,false);
  assert.equal(instrumentLayout(844,390,sign).turn,0);
  assert.equal(instrumentLayout(360,760,sign,true).turn,0)
 }
 assert.equal(instrumentLayout(390,844,90).turn,0)
});
test('screen request is single-flight and a late grant cannot leak a lock',async()=>{
 let grant,calls=0;const lock=nativeLock();
 const f=fixture({request:()=>{calls++;return new Promise(ok=>{grant=ok})}}),c=f.ctrl;
 c.visible(true);c.visible(true);c.retry();assert.equal(c.state,'pending');
 c.set(false);assert.equal(c.state,'off');grant(lock);await tick();
 assert.equal(calls,1);assert.equal(lock.count,1);assert.equal(c.state,'off');assert.deepEqual(f.saved,[false])
});
test('native wake lock releases on pause and on user opt-out, resumes once',async()=>{
 const locks=[],f=fixture({request:()=>{const l=nativeLock();locks.push(l);return l}}),c=f.ctrl;
 c.visible(true);await tick();assert.equal(c.state,'system');
 c.visible(false);c.visible(false);assert.equal(locks[0].count,1);assert.equal(c.state,'paused');
 c.visible(true);await tick();c.set(false);assert.equal(locks[1].count,1);assert.equal(c.state,'off');
 c.visible(false);c.visible(true);await tick();assert.equal(locks.length,2);assert.equal(f.plays,0)
});
test('OS revocation waits for the user and rejects are reported without starting video',async()=>{
 const l=nativeLock();let n=0;const f=fixture({request:()=>++n===1?l:Promise.reject(new Error('policy'))}),c=f.ctrl;
 c.visible(true);await tick();await l.release();await tick();assert.equal(c.state,'interrupted');
 c.visible(true);assert.equal(n,1);c.retry();await tick();assert.equal(n,2);assert.equal(c.state,'interrupted');assert.equal(f.plays,0)
});
test('a stale out-of-order grant cannot unset a new foreground session',async()=>{
 let grant;const old=nativeLock(),current=nativeLock();
 const c=fixture({request:()=>grant?current:new Promise(ok=>{grant=ok})}).ctrl;
 c.visible(true);c.visible(false);c.visible(true);await tick();grant(old);await tick();
 assert.equal(old.count,1);assert.equal(current.count,0);assert.equal(c.state,'system');c.visible(false);assert.equal(current.count,1)
});
test('LAN compatibility is opt-in, closes on pause, restarts on resume, and respects failure',async()=>{
 const f=fixture({preferred:false}),c=f.ctrl;
 c.visible(true);assert.equal(c.state,'off');assert.equal(f.plays,0);c.set(true);await tick();
 assert.equal(c.state,'compatible');const old=f.fail;c.visible(false);assert.equal(f.stops,1);
 c.visible(true);await tick();old();assert.equal(c.state,'compatible');f.fail();assert.equal(c.state,'interrupted');
 c.retry();await tick();assert.equal(f.plays,3);c.set(false);assert.equal(f.stops,3);assert.deepEqual(f.saved,[true,false])
});
test('WebKit gesture path does not invoke media until a tap, including after resume',async()=>{
 const f=fixture({gestureRequired:true}),c=f.ctrl;
 c.visible(true);assert.equal(c.state,'tap');assert.equal(f.plays,0);
 c.retry();await tick();assert.equal(c.state,'compatible');c.visible(false);c.visible(true);assert.equal(c.state,'tap');
 assert.equal(f.plays,1);assert.equal(f.stops,1);c.set(false);assert.equal(c.state,'off')
});
test('a blocked play is cleaned up and never presented as a system lock',async()=>{
 let closes=0;const c=fixture({video:()=>({start:()=>Promise.reject(new Error('blocked')),close(){closes++}})}).ctrl;
 c.visible(true);await tick();assert.equal(closes,1);assert.equal(c.state,'interrupted');
 c.visible(false);assert.equal(closes,1)
});
