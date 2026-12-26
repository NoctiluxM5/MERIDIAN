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
// A full gauge is not itself an event. Only new packets can arm, confirm or
// re-arm a gauge. All durations below use the renderer's monotonic clock.
class RefillTrack {
 constructor(){
  this.levels=new Map();this.identity=null;this.active=null;this.queue=[]
 }
 level(key,value,now){
  if(!Number.isFinite(value)||value<0||value>100){
   this.levels.delete(key);return false
  }
  let g=this.levels.get(key);
  if(!g){g={last:value,armed:false};this.levels.set(key,g)}
  if(value<98){
   g.low??=now;
   if(now-g.low>=500)g.armed=true
  }else g.low=null;
  // Merge a staircase of small gains into one refill. Discard partial
  // gains that have stopped, and restart from a lower reading after damage.
  if(now-g.rise>1500||value<g.base)g.base=null;
  if(g.armed&&value>g.last){
   g.base??=g.last;g.rise=now
  }
  g.last=value;
  if(value<99.9||g.base==null||value-g.base<1){g.full=null;return false}
  g.full??=now;
  if(now-g.full<750)return false;
  g.armed=false;g.full=g.base=null;
  return true
 }
 ingest(m,now){
  const f=m.flags||{},v=m.vitals||{},r=m.resources||{};
  const ship=f.hasVehicle&&(m.ship?.code||m.ship?.name);
  const identity=f.onFoot?'foot':ship?'ship:'+ship:null;
  const unavailable=!identity||m.life||v.health===0||m.source!=='live';
  if(identity!==this.identity||unavailable){
   this.identity=identity;this.levels.clear();this.active=null;this.queue.length=0;
   if(unavailable)return
  }
  // A powered-down craft can report H2=0 with no quantum reading. Never
  // compare that placeholder with the first valid sample after power-up.
  const parked=ship&&f.landed&&!f.onFoot&&(r.qf>0||r.h2>0);
  const q=this.level('Q-FUEL',parked?r.qf:null,now);
  const h=this.level('H-FUEL',parked?r.h2:null,now);
  const health=this.level('HEALTH',v.health,now);
  const water=this.level('WATER',v.thirst,now);
  const food=this.level('FOOD',v.hunger,now);
  const stillValid=label=>label==='FUEL'?stillValid('Q-FUEL')&&stillValid('H-FUEL'):
    this.levels.get(label)?.last>=99;
  if(this.active&&(now-this.active.at>=2000||!stillValid(this.active.label)))this.active=null;
  if(this.queue.length)this.queue=this.queue.filter(item=>stillValid(item.label)&&now-item.born<4500);
  if(health)this.queue.push({label:'HEALTH',born:now});
  if(water)this.queue.push({label:'WATER',born:now});
  if(food)this.queue.push({label:'FOOD',born:now});
  if(q||h){
   const label=q&&h?'FUEL':q?'Q-FUEL':'H-FUEL';
   const other=q?'H-FUEL':'Q-FUEL';
   const pending=this.queue.find(item=>item.label===other);
   if(pending)pending.label='FUEL';
   else if(this.active?.label===other&&now-this.active.at<750){
    this.active={...this.active,label:'FUEL'}
   }else this.queue.push({label,born:now})
  }
  if(!this.active&&this.queue.length){
   const next=this.queue[0];
   // If both tanks are already at the top, allow the second one to
   // stabilise before showing one combined acknowledgement.
   const peer=next.label==='H-FUEL'?'Q-FUEL':next.label==='Q-FUEL'?'H-FUEL':null;
   if(peer&&this.levels.get(peer)?.full!=null&&now-next.born<750)return;
   this.active={label:this.queue.shift().label,at:now}
  }
 }
}
class Briefing {
 constructor(){this.reset()}
 reset(){
  this.last=-Infinity;this.fps=new ServerRate();this.contract=new ContractTrack();
  this.refills=new RefillTrack();
  this.releaseAt=null;this.risk=false;this.entry=this.clear=-Infinity;this.mode=this.prior=null;
  this.clock=null;this.calm=false;this.calmAt=-Infinity;this.gun=null;this.life=null;this.modeAt=-Infinity;
 }
 ingest(m,now){
  if(now-this.last>=500)this.reset();
  if(m.context?.game!=='IN_GAME'||m.source==='offline'){this.reset();return}
  this.last=now;
  this.refills.ingest(m,now);
  const nav=m.nav,minute=nav?.minute;
  const site=nav?.site&&[nav.system,nav.body,nav.site,!!nav.reference].join('|');
  if(!site||!Number.isInteger(minute)||minute<0||minute>=1440)this.clock=null;
  else if(this.clock?.site!==site||this.clock.minute!==minute){
    const old=this.clock;
    this.clock={site,minute,ref:nav.reference===true,at:now,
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
  const steady=['pulse','park','eva','flight'].includes(s.key)&&!s.overlay&&!x.layer&&!life&&!gun&&!contract&&
    !v.notice&&!v.arrivalBlocked&&!v.proxBand&&!x.ann?.major&&!risk&&!s.boost.held&&!v.model.context.menuOpen;
  const fps=this.fps.display(now,!steady);
  const releaseAt=steady&&!v.alarms.length&&a?.gearInhibit&&this.releaseAt!=null&&now-this.releaseAt<340?this.releaseAt:null;
  const cue=this.refills.active;
  const refill=cue&&now>=cue.at&&now-cue.at<2000&&steady&&!v.alarms.length&&!x.ann&&
    !v.crewQt&&!v.cabin&&v.cue==null&&['pulse','park','eva'].includes(s.key)?cue:null;
  return {clock:this.clock,refill,life,contract,gun,releaseAt,fc:gun?fc:null,risk,entry:this.entry,clear:this.clear,prior:this.prior,modeAt:this.modeAt,
    anchor:this.anchor,calmAt:this.calmAt,calm:this.calm,fps,trace:a?.mode==='DEEP'||this.prior==='DEEP'?adaptive.hist:null}
 }
}
if(typeof module!=='undefined')module.exports={ServerRate,ContractTrack,Briefing,taskKey};
