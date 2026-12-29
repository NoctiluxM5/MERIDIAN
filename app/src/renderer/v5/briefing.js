'use strict';
// Timestamps are local monotonic milliseconds. No timers run between packets.
class ServerRate {
 constructor(){this.reset()}
 reset(){this.active=false;this.born=this.exit=-Infinity;this.under=null;this.cur=null;this.blocked=false}
 step(value,now){
  if(!Number.isFinite(value)||value<=0){this.reset();return}
  if(value<=15){
   if(!this.active){this.born=now;this.active=true;this.exit=-Infinity}
   this.under=null
  }else if(this.active){
   this.under??=now;
   if(value>=17||now-this.under>=2000){
    this.active=false;this.exit=this.blocked?-Infinity:now;this.under=null
   }
  }
  if(this.active)this.cur=value;
 }
 display(now,busy){
  if(busy){
   this.blocked=true;this.exit=-Infinity;
   if(this.active)this.born=Math.min(now-2700,this.born);
   return null
  }
  this.blocked=false;
  if(!this.active&&now-this.exit>=360)return null;
  return {born:this.born,exit:this.exit,active:this.active,cur:this.cur}
 }
}
const wording=str=>String(str||'').trim().replace(/\s+/g,' ');
const taskKey=str=>wording(str).toLowerCase().replace(/\b\d+(?:\s*(?:\/|of)\s*\d+|\s*(?:scu|kg|km|m|%|boxes|crates|units)\b)|\d+(?=\s*[个份箱])/gi,'#')
 .replace(/\b(collect|deliver|load|unload|destroy|recover|kill)\s+\d+\b/g,'$1 #');
class ContractTrack {
 constructor(){this.reset()}
 reset(){this.known=false;this.prev=null;this.cue=null;this.finish=null}
 start(kind,c,now){
  this.cue={kind,data:c,from:this.prev,start:now/1000,end:(now+(kind==='finish'?3100:3970))/1000};
 }
 step(c,now){
  if(this.cue&&now>=this.cue.end*1000)this.cue=null;
  if(c?.pending){this.finish=null;this.cue=null;return}
  if(!c||c.expired||c.tracked===false||!(c.tracked||c.id)){
   this.reset();this.known=true;return
  }
  const title=wording(c.title),objective=wording(c.objective);
  if(!title&&!objective&&!(c.total>0&&c.completed===c.total))return;
  const key=c.id||title||this.prev?.key||'tracked';
  const next={...c,title,objective,key};
  const p=this.prev;
  if(!this.known){
    this.known=true;this.prev=next;return
  }
  const swap=!p||key!==p.key;
  const count=Number.isInteger(c.completed)&&c.completed>=0;
  const more=!swap&&count&&Number.isInteger(p.completed)&&c.completed>p.completed;
  const full=count&&c.completed===c.total&&c.total>0;
  if(this.cue?.kind==='finish'&&(!full||objective))this.cue=null;
  if(swap||!full||objective||p?.total!==c.total||this.finish&&this.finish.rev!==c.revision)this.finish=null;
  if(swap){
   this.cue=null;
   if(!full&&(title||objective))this.start('track',next,now)
  }else if(more&&full&&!objective&&p.total>0&&p.total<=c.total){
   this.finish={at:now,rev:c.revision};this.cue=null
  }else if(this.finish&&now-this.finish.at>=250){
   this.finish=null;this.start('finish',next,now)
  }else if(!full&&objective&&(more||taskKey(p.objective)!==taskKey(objective))){
   this.start('advance',next,now)
  }else if(this.cue)this.cue.data=next;
  this.prev=next
 }
}
// Only accepted packets update gauge history. Painting the same sample at
// another refresh rate must never advance a target or confirm a full tank.
class RefillTrack {
 constructor(){this.levels=new Map();this.identity=null;this.active=null;this.queue=[]}
 static pendingMs=20000;
 // Start the roll once the renderer has a free slot. Sampling alone is not a paint.
 static present(c,now){
  if(c.painted)return;
  c.painted=true;c.at=now;c.start=now+215;c.origin=c.from;c.follow=false;
  c.duration=Math.min(2700,280+28*(c.to-c.from));
  c.end=c.start+c.duration+1430
 }
 static identity(m){
  if(m.flags?.onFoot)return 'foot';
  const ship=m.flags?.hasVehicle&&(m.ship?.code||m.ship?.name);
  return ship?'ship:'+ship:null
 }
 static shown(value){return value>=99.9?100:Math.min(99,Math.round(value))}
 static value(c,now){
  if(now<=c.start)return c.origin;
  if(now>=c.start+c.duration)return c.to;
  // Integrate a trapezoidal velocity curve. Re-target from the currently
  // visible fraction, skipping the run-up during continuous updates.
  const p=(now-c.start)/c.duration,a=c.follow?0:.15,b=.66;
  const area=(1+b-a)/2;
  const u=p<a?p*p/(2*a):p<b?p-a/2:area-(1-p)**2/(2*(1-b));
  return c.origin+(c.to-c.origin)*u/area
 }
 aim(c,to,now){
  c.origin=c.start==null?c.from:RefillTrack.value(c,now);
  c.follow=c.start!=null&&now-c.start<240&&now>c.at+215;
  c.start=Math.max(c.at+215,now);
  const delta=to-c.origin;
  c.duration=c.follow?Math.max(200,Math.min(1850,26*delta)):Math.min(2700,280+28*delta);
  c.to=to;c.end=Math.max(now+1750,c.start+c.duration+1430)
 }
 remove(key){
  if(this.active?.label===key)this.active=null;
  const i=this.queue.findIndex(c=>c.label===key);
  if(i>=0)this.queue.splice(i,1);
  this.levels.delete(key)
 }
 level(key,value,now){
  if(!Number.isFinite(value)||value<0||value>100){this.remove(key);return}
  const g=this.levels.get(key);
  const active=this.active?.label===key?this.active:null;
  const cue=active||this.queue.find(c=>c.label===key);
  // A real drop invalidates both the visible result and a pending one.
  // Require a second packet at the lower level before counting a rebound.
  if(!g||value<=g.peak-.5||cue?.full&&value<99.9){
   this.remove(key);
   this.levels.set(key,{base:value,peak:value,rise:now,ready:false});
   return
  }
  if(!g.ready){
   g.ready=true;
   if(value-g.base>=.5){g.base=g.peak=value;return}
  }
  if(!cue&&now-g.rise>1550)g.base=g.peak;
  if(value>g.peak){g.peak=value;g.rise=now}
  if(value>=99.9)g.since??=now;else g.since=null;
  const full=g.since!=null&&now-g.since>=750;
  const from=RefillTrack.shown(g.base),to=full?100:Math.min(99,Math.round(value));
  if(cue){
   // Retain one fixed origin for a run of small or stepped increases.
   if(value-cue.progress>=.16){
    cue.progress=value;cue.updated=now;
    if(active)cue.end=Math.max(cue.end,now+1750)
   }
   if(to>cue.to){
    if(active)this.aim(cue,to,now);else cue.to=to;
    cue.updated=now
   }
   cue.full=full;
  }else if(value-g.base>=.5&&to>from){
   this.queue.push({label:key,from,to,updated:now,progress:value,full})
  }
 }
 ingest(m,now){
  const f=m.flags||{},v=m.vitals||{},r=m.resources||{};
  const identity=RefillTrack.identity(m);
  const unavailable=!identity||m.life||v.health===0||m.source!=='live';
  if(identity!==this.identity||unavailable){
   this.identity=identity;this.levels.clear();this.active=null;this.queue.length=0;
   if(unavailable)return
  }
  if(this.active&&(this.active.painted?now>=this.active.end:now-this.active.updated>=RefillTrack.pendingMs)){
   const g=this.levels.get(this.active.label);
   g.base=g.peak;
   this.active=null
  }
  // Expire queued items before processing a fresh gain. A second fill
  // several seconds later must not inherit a stale origin or timestamp.
  for(let i=this.queue.length-1;i>=0;i--){
   const c=this.queue[i];
   const next=({'Q-FUEL':r.qf,'H-FUEL':r.h2,HEALTH:v.health,WATER:v.thirst,FOOD:v.hunger})[c.label];
   const age=now-c.updated;
   // Keep a blocked result, but a new service after six idle seconds starts afresh.
   if(age<RefillTrack.pendingMs&&!(age>=6000&&next>=c.progress+.5))continue;
   const g=this.levels.get(c.label);
   g.base=g.peak;
   this.queue.splice(i,1)
  }
  // Zero H2 plus an absent or zero Q reading can be an uninitialised ship.
  const parked=identity!=='foot'&&f.landed&&(r.qf>0||r.h2>0);
  this.level('HEALTH',v.health,now);
  this.level('WATER',v.thirst,now);
  this.level('FOOD',v.hunger,now);
  this.level('Q-FUEL',parked?r.qf:null,now);
  this.level('H-FUEL',parked?r.h2:null,now);
  // Each tank has distinct endpoints. Serialise them in one slot.
  if(!this.active&&this.queue.length){
   const c=this.queue.shift();
   c.at=now;this.aim(c,c.to,now);this.active=c
  }
 }
}
// Once per low episode. Merge the two gauges and back off on recovery.
class VitalReserve {
 constructor(){this.gauges={thirst:{},hunger:{}}}
 ingest(m,now){
  if(m.source!=='live'||m.life||m.vitals?.health===0){
   this.gauges={thirst:{},hunger:{}};this.open=null;return
  }
  for(const key of ['thirst','hunger']){
   const g=this.gauges[key],x=m.vitals?.[key];
   if(!Number.isFinite(x)||x<0||x>100){g.low=g.ok=null;continue}
   if(x>=25){
    g.ok??=now;
    if(now-g.ok>=2000)g.shown=false
   }else g.ok=null;
   if(x<20)g.low??=now;else g.low=null
  }
 }
 sample(now,canShow){
  const {thirst:a,hunger:b}=this.gauges;
  const settled=g=>g.low!=null&&now-g.low>=650;
  const mask=(settled(a)?1:0)|(settled(b)?2:0);
  if(this.open&&(!canShow||now>=this.open.end||(mask&this.open.mask)!==this.open.mask))this.open=null;
  if(canShow&&((mask&1)&&!a.shown||(mask&2)&&!b.shown)){
   if(mask&1)a.shown=true;
   if(mask&2)b.shown=true;
   this.open={mask,at:now,end:now+3300}
  }
  return this.open
 }
}
const isSolarMinute=n=>Number.isInteger(n)&&n>=0&&n<1440;
class Briefing {
 constructor(){this.reset()}
 reset(){
  this.fpsHome=null;this.footIntro=false;this.last=-Infinity;this.fps=new ServerRate();this.contract=new ContractTrack();
  this.refills=new RefillTrack();this.reserve=new VitalReserve();
  this.releaseAt=null;this.risk=false;this.entry=this.clear=-Infinity;this.mode=this.prior=null;
  this.clock=null;this.calm=false;this.calmAt=-Infinity;this.gun=null;this.life=null;this.modeAt=-Infinity;
 }
 ingest(m,now){
  if(now-this.last>=500)this.reset();
  if(m.context?.game!=='IN_GAME'||m.source==='offline'){this.reset();return}
  this.last=now;
  this.refills.ingest(m,now);this.reserve.ingest(m,now);
  // A destination, even after a successful jump, is never a position fix.
  const nav=m.nav,minute=nav?.minute;
  const site=nav?.body&&typeof nav.site==='string'&&nav.site.trim()&&
    nav.site!==nav.body&&nav.reference===false&&[nav.system,nav.body,nav.site].join('|');
  if(!site||!isSolarMinute(minute))this.clock=null;
  else if(this.clock?.site!==site||this.clock.minute!==minute){
    const old=this.clock;
    this.clock={site,minute,at:now,
      prior:old?.site===site&&(old.minute+1)%1440===minute?old.minute:null}
  }
  this.fps.step(m.telemetry?.serverFps,now);
  this.contract.step(m.contract,now);
  const l=m.life;
  if(!l)this.life=null;
  else if(l.serial!==this.life?.serial||l.phase!==this.life?.phase){
   this.life={...l,at:now-(l.age||0),previous:this.life?.phase,oldPlace:this.life?.place}
  }else this.life.place=l.place;
 }
 route(m,v,now,a,cues,overlay,key){
  // Gear suppression cancels PULL UP on this packet. Only the return
  // of the live speed readout is animated, never a stale warning.
  if(this.risk&&a?.gearInhibit&&a.agl!=null&&!m.flags.landed)this.releaseAt=now;
  if(!a?.gearInhibit||a.agl==null||m.flags.landed||key!=='flight'||v.alarms.length||
     v.proxBand||overlay||cues.instrument.layer(now)||now-this.releaseAt>=340)this.releaseAt=null;
  if(!a||a.gearInhibit||a.agl==null||a.vertical==null&&!a.risk||m.flags.landed){
   this.risk=false;this.entry=this.clear=-Infinity
  }else if(a.risk!==this.risk){
   if(a.risk){
     if(now-this.clear>=690)this.entry=now;
     this.clear=-Infinity
   }else this.clear=now;
   this.risk=a.risk
  }
  if(a?.mode!==this.mode){this.prior=this.mode;this.mode=a?.mode;this.modeAt=now;this.anchor=a?.bearing}
  // Sustained vacuum is normal in EVA. A new pressure alert still wins via overlay.
  const alarms=v.alarms.filter(x=>!(v.home==='eva'&&x==='KEEP HELMET ON'));
  const threat=v.proxBand||alarms.length||cues.instrument.layer(now)||cues.ann?.major||v.notice;
  if(threat&&a)a.quiet=false;
  if(!!a?.quiet!==this.calm){this.calm=!!a?.quiet;this.calmAt=now}
  if(v.home==='gunner'){
    const w=m.weapons,items=activeBank(w).map(o=>({o,key:WeaponNames.resolve(o.name).key}));
    // Keep the bars for a shared label together. The instance name only breaks
    // ties, so a reordered frame cannot replay the group-change animation.
    items.sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:a.o.name<b.o.name?-1:a.o.name>b.o.name?1:0);
    const bank=items.map(i=>i.o);
    const signature=[w.groupIndex,w.preset,...items.map(i=>i.key)].join('|');
    if(!this.gun||this.gun.signature!==signature){
     this.gun={signature,bank,plan:this.gun?.plan||null,interrupted:!!this.gun?.interrupted,previous:this.gun?.bank,at:now,entered:this.gun?.entered??now}
    }else this.gun.bank=bank;
    const g=this.gun,units=bank.map(o=>o.powered===false?0:o.ready?2:1);
    const ready=units.filter(x=>x===2).length;
    if(ready!==g.ready){g.was=g.ready;g.ready=ready;g.changed=now}
    g.bars=units.map((level,i)=>{
     const bar=g.bars?.[i];
     return bar?.level===level?bar:{level,from:bar?.level??level,at:now}
    });
    if(this.gun.night!==w.night){this.gun.nightAt=this.gun.night==null?-Infinity:now;this.gun.night=w.night}
    if(cues.instrument.threat||cues.instrument.hit||cues.instrument.quad||
       criticalAlertsBy(v.alarms)||cues.ann?.major)this.gun.interrupted=true;
    if(!this.gun.plan&&typeof Fleet!=='undefined'&&now-this.gun.entered<460)this.gun.plan=Fleet.lookup(m.ship)?.top;
  }else this.gun=null;
  if(threat||overlay||this.life||this.risk||now-this.clear<690||(v.arrivalBlocked&&v.home!=='eva')||m.context.menuOpen||
    !['pulse','eva','park','flight'].includes(key)||!['pilot','foot','eva'].includes(v.home)||
    key==='flight'&&(v.dial!=='compass'||m.flight.boost.engaged||m.context.op==='COMBAT')||cues.page){
     this.contract.cue=null;this.contract.finish=null
  }
 }
 sample(s,now,adaptive,fc){
  const {v,extra:x,adaptive:a}=s;
  if(v.stale&&v.home==='gunner'&&v.model&&this.gun&&now-this.last<CFG.gunHold)
   return {gun:{...this.gun,interrupted:true},fc:{volleys:[]},sync:true};
  if(v.stale||!v.model||now-this.last>=500)return {};
  const life=this.life,gun=v.home==='gunner'?this.gun:null;
  const risk=!!a&&(this.risk||now-this.clear<690);
  const contract=this.contract.cue?.end>now/1000?this.contract.cue:null;
  const free=!s.overlay&&!x.layer&&!life&&!gun&&!contract&&!v.notice&&
    !v.proxBand&&!x.ann?.major&&!risk&&!s.boost.held;
  const clear=free&&!v.model.context.menuOpen;
  const steady=['pulse','park','eva','flight'].includes(s.key)&&clear&&!v.arrivalBlocked;
  // A personal warning occupies the header, leaving the divider available.
  // Keep refill, arrival and priority gates unchanged.
  const walk=s.key==='pulse'&&v.home==='foot';
  const personal=(walk||s.key==='eva')&&v.alarms.every(k=>/^(KEEP HELMET ON|HP|O2|FOOD|WATER)( |$)/.test(k));
  const showRate=steady||personal&&clear;
  if(!walk||!this.fps.active)this.footIntro=false;
  else if(this.fpsHome&&this.fpsHome!=='foot')this.footIntro=true;
  this.fpsHome=v.home;
  if(this.footIntro&&showRate){
    this.fps.born=now;this.footIntro=false
  }
  const fps=this.fps.display(now,!showRate);
  const releaseAt=steady&&!v.alarms.length&&a?.gearInhibit&&this.releaseAt!=null&&now-this.releaseAt<340?this.releaseAt:null;
  const cue=this.refills.active;
  const basic=v.alarms.length>0&&v.alarms.every(k=>/^(FOOD|WATER) /.test(k)||/^O2 /.test(k)&&v.model.vitals?.oxygen>=85);
  // Only landed tank readings may bypass the menu gate.
  const maintenance=free&&s.key==='park'&&v.model.flags?.landed&&cue?.label.endsWith('-FUEL');
  // A candidate seat packet can arrive before the displayed page changes.
  const refill=cue&&now>=cue.at&&(!cue.painted||now<cue.end)&&(clear||maintenance)&&!x.ann&&!v.crewQt&&!v.cabin&&v.cue==null&&
    (basic||!v.arrivalBlocked&&!v.alarms.length)&&!(now-x.restore<1080)&&
    this.refills.identity===RefillTrack.identity(v.model)&&
    (s.key==='park'||!cue.label.endsWith('-FUEL')&&(s.key==='pulse'||s.key==='eva'))?cue:null;
  const warn=this.reserve.sample(now,!refill&&clear&&!x.ann&&!x.lowO2&&!x.rim&&!x.qFuel&&
    !v.crewQt&&!v.cabin&&v.cue==null&&!(now-x.restore<1080)&&
    ['pulse','park','eva'].includes(s.key)&&v.alarms.every(k=>/^(FOOD|WATER) /.test(k))&&
    this.refills.identity!=null&&this.refills.identity===RefillTrack.identity(v.model)&&now-s.at>700);
  return {clock:this.clock,refill,warn,life,contract,gun,releaseAt,fc:gun?fc:null,risk,entry:this.entry,clear:this.clear,prior:this.prior,modeAt:this.modeAt,
    anchor:this.anchor,calmAt:this.calmAt,calm:this.calm,fps,trace:a?.mode==='DEEP'||this.prior==='DEEP'?adaptive.hist:null}
 }
}
if(typeof module!=='undefined')module.exports={ServerRate,ContractTrack,Briefing,taskKey};
