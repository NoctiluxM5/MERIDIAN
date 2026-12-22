'use strict';
// V5 live routing. Pass a monotonic clock in ms to ingest() and view().
// This module has no timer, keyboard, network or rendering dependency.
const finite=Number.isFinite;
const isFault=x=>/^(MINOR|MAJOR)/.test(x||'');
// Temporary feedback (quantum arrival, shield-impact page and other notices) is secondary
// to real safety threats, but must not disappear just because a ship system reports a
// non-critical fault (e.g. WPN/RADR MINOR_ON while flying). Those minor faults remain visible
// in the status area; only genuine emergency tokens suppress a notice/arrival cue.
const criticalAlertsBy=dangers=>dangers.some(d=>/^(MISSILE|PROXIMITY|HP|HULL|O2|KEEP HELMET ON|WATER|FOOD)(\s|$)/.test(String(d||'')));
const inside=(x,a,b)=>finite(x)&&x>=a&&x<=b;
const CFG=Object.freeze({
  stable:300, approachIn:400, approachOut:800, minAGL:0, enterAGL:250, leaveAGL:350,
  slow:45, stale:500, offline:2500, drop:0.75, hit:2450, planet:1600, tint:1200,
  gap:3000, tintGap:10000, hp:40, hpRearm:45, hpRecovery:2000, hull:30, hullClear:35
});
class AutoDirector {
 constructor(){this.reset()}
 reset(){
  this.last=-Infinity;this.seq=null;this.clean();
 }
 clean(){
  this.home='standby';this.since=0;this.candidate=null;this.count=0;
  this.page=null;this.previous=null;this.transit=null;this.notice=null;
  this.quietUntil=0;this.tintUntil=0;this.armed=true;this.healthyAt=null;
  this.low=false;this.hull=false;this.air=false;this.alarms=[];this.alarmAt=-Infinity;
  this.gates={};this.near=false;this.readyDial=false;this.readyStamp=-Infinity;
  this.departed=false;this.dial='clock';this.dialAt=0;
 }
 // Delay entering and leaving contextual instruments independently.
 stable(key,value,now,ms){
  if(!value){delete this.gates[key];return false}
  if(this.gates[key]==null)this.gates[key]=now;
  return now-this.gates[key]>=ms
 }
 desired(m){
  const x=m.context||{};
  if(x.game==='FRONT_END'||x.game==='LOADING'||m.source==='offline')return 'standby';
  if(m.life&&x.game==='IN_GAME')return 'foot';
  if(x.motion==='EVA')return 'eva';
  if(x.motion==='ON_FOOT'||m.flags?.onFoot)return 'foot';
  if(x.role==='GUNNER'||x.op==='TURRET'||x.turret&&x.role!=='PILOT')return 'gunner';
  if(x.role==='CREW'&&m.flags?.hasVehicle)return 'crew';
  if(m.flags?.hasVehicle){
   if(x.kind==='GROUND'||x.kind==='GRAVLEV'||x.kind==='BOAT')return 'surface';
   if(m.quantum?.state==='TRAVELING')return 'quantum';
   return 'pilot'
  }
  if(x.motion==='SEATED')return 'foot';
  if(x.game==='IN_GAME'&&finite(m.vitals?.health))return 'foot';
  return null
 }
 cancel(now){
  if(this.notice)this.quietUntil=Math.max(this.quietUntil,Math.min(now,this.notice.end)+CFG.gap);
  this.notice=null
 }
 offer(id,duration,now,extra={}){
  // One non-renewable lease. Nothing ever queues behind it.
  if(this.notice||now<this.quietUntil)return false;
  this.notice={id,start:now,end:now+duration,...extra};
  this.quietUntil=this.notice.end+CFG.gap;
  return true
 }
 jump(m,now){
  const q=m.quantum||{};
  if(!this.transit||q.dest&&this.transit.dest&&q.dest!==this.transit.dest){
    this.transit={at:now,dest:q.dest,first:this.previous&&this.previous.quantum?.state!=='TRAVELING'&&this.previous.flags?.hasVehicle?q.remainingM:null,
      eta:null,remain:null,etaAt:-Infinity,distAt:-Infinity,pulses:null}
  }
  let r=this.transit;
  if(q.dest)r.dest=q.dest;
  if(finite(q.etaSeconds)&&q.etaSeconds>=0){
    r.eta=q.etaSeconds;r.etaAt=now;
    if(q.etaSeconds<=4.5){
      if(r.pulses==null)r.pulses=now;
      r.minETA=Math.min(r.minETA??4.5,q.etaSeconds);
      if(q.etaSeconds<=1.05&&r.fireAt==null)r.fireAt=now-(1.05-q.etaSeconds)*1000;
    }else if(q.etaSeconds>5.1){
      r.minETA=undefined;r.pulses=null;r.fireAt=null;r.silenced=false
    }
  }
  if(finite(q.remainingM)&&q.remainingM>=0){r.remain=q.remainingM;r.distAt=now}
 }
 finish(m,now){
  const r=this.transit,q=m.quantum||{};this.transit=null;
  if(!r)return null;
  const recent=now-r.etaAt<=250&&now-r.distAt<=250;
  const confirmed=recent&&r.eta<=.5&&(r.remain<=1000||(r.first>0&&r.remain/r.first<=.01))
    &&(!q.dest||!r.dest||r.dest===q.dest)&&['IDLE','COOLDOWN','OFF'].includes(q.state);
  return {ok:confirmed,target:r.dest}
 }
 ingest(m,now){
  if(!m||!finite(now)||now<this.last)return;
  const seq=m.frameSeq??m.timestamp;
  if(seq!=null&&this.seq!=null&&seq===this.seq&&now-this.last<CFG.offline)return;
  if(now-this.last>=CFG.offline)this.clean();
  if(seq!=null&&this.seq!=null&&now-this.last<CFG.offline){
    try{if(BigInt(seq)<BigInt(this.seq))return}catch{if(Number(seq)<Number(this.seq))return}
  }
  this.seq=seq;
  const gap=now-this.last>=CFG.stale;
  if(gap){
   this.gates={};this.candidate=null;this.previous=null;this.count=0;
   this.transit=null;this.healthyAt=null;this.cancel(now);
  }
  this.last=now;this.count++;
  if(this.notice&&now>=this.notice.end)this.cancel(now);
  const want=this.desired(m);
  if(want==='standby'){this.clean();return}
  if(!want){
   if(this.stable('missing',true,now,CFG.stale))this.clean();
   this.candidate=null;return
  }
  delete this.gates.missing;
  const current=this.home, x=m.context||{}, q=m.quantum||{}, f=m.flight||{};
  let ending=null;
  if(want!==current){
   if(this.candidate?.id!==want)this.candidate={id:want,at:now};
   const fast=!!m.life||want==='quantum'||current==='quantum';
   if((fast&&(m.life||current!=='standby'||this.count>=2))||
     (now-this.candidate.at>=(want==='crew'&&['pilot','gunner'].includes(current)?1320:CFG.stable)&&this.count>=2)){
     if(current==='quantum'&&want==='pilot')ending=this.finish(m,now);
     else if(want!=='quantum')this.transit=null;
     this.home=want;this.since=now;this.departed=false;this.candidate=null;this.cancel(now);
     this.near=false;this.readyDial=false;this.gates={};
     this.readyStamp=-Infinity;this.page=m;this.dialAt=now
   } else {
     // Hold a coherent last frame for a seat change, but discard any outgoing tint immediately.
     this.cancel(now);return
   }
  }else this.candidate=null;
  const personal=['foot','eva'].includes(this.home), vehicle=!personal;
  if(this.home==='quantum')this.jump(m,now);
  this.page=m;
  const prev=this.previous, hp=m.vitals?.health, hull=m.defense?.hull;
  const pressure=m.vitals?.pressure;
  const lamps=x.lamps||{};
  const wasLow=this.low;
  if(finite(hp))this.low=hp<CFG.hp;
  if(finite(hp)&&hp>=CFG.hpRearm){
   this.healthyAt??=now;
   if(now-this.healthyAt>=CFG.hpRecovery)this.armed=true;
  }else this.healthyAt=null;
  if(!vehicle)this.hull=false;
  else if(finite(hull))this.hull=hull<CFG.hull||(this.hull&&hull<=CFG.hullClear);
  if(!personal)this.air=false;
  else if(finite(pressure))this.air=pressure<.8||(this.air&&pressure<.95);
  const dangers=[];
  if(vehicle&&isFault(lamps.misl))dangers.push('MISSILE');
  if(vehicle&&isFault(lamps.prox))dangers.push('PROXIMITY');
  if(this.low)dangers.push(finite(hp)?'HP '+Math.round(hp)+'%':'HP --');
  if(this.hull)dangers.push(finite(hull)?'HULL '+Math.round(hull)+'%':'HULL --');
  if(personal&&(this.air||m.vitals?.breathable===false))dangers.push('KEEP HELMET ON');
  if(personal&&finite(m.vitals?.oxygen)&&m.vitals.oxygen<90)dangers.unshift('O2 '+Math.round(m.vitals.oxygen)+'%');
  if(personal&&finite(m.vitals?.thirst)&&m.vitals.thirst<20)dangers.push('WATER '+Math.round(m.vitals.thirst)+'%');
  if(personal&&finite(m.vitals?.hunger)&&m.vitals.hunger<20)dangers.push('FOOD '+Math.round(m.vitals.hunger)+'%');
  if(vehicle){
   for(const key of ['pwr','thr','shld','cool','qdrv','wpn','radr']){
    if(key==='shld'&&(m.flags?.shieldPowered===false||f.masterMode==='NAV'))continue;
    if(isFault(lamps[key]))dangers.push(key.toUpperCase())
   }
  }
  if(this.home==='quantum'&&criticalAlertsBy(dangers)&&this.transit?.pulses!=null)this.transit.silenced=true;
  const first=z=>(z[0]||'').split(' ')[0];
  if(first(dangers)!==first(this.alarms))this.alarmAt=now;
  this.alarms=dangers;
  if(this.notice?.id==='health'&&(!personal||!this.low||!finite(hp)))this.cancel(now);
  if(this.low&&!wasLow&&this.armed){
   this.armed=false;
   if(personal&&now>=this.tintUntil){
     this.cancel(now);this.quietUntil=now;
     if(this.offer('health',CFG.tint,now))this.tintUntil=now+CFG.tintGap
   }
  }
  const isPilot=this.home==='pilot';
  if(isPilot){
    const gear=['DEPLOYED','DEPLOYING'].includes(x.gear);
    const near=inside(f.radarAltitude,CFG.minAGL,CFG.enterAGL)&&
      ((finite(f.vsi)&&f.vsi<-.5)||((!finite(f.vsi)||f.vsi<=.5)&&inside(f.speedMps,0,CFG.slow)));
    const leave=!gear||!inside(f.radarAltitude,0,CFG.leaveAGL);
    if(m.flags?.landed){
      this.near=false;this.departed=false;delete this.gates.in;delete this.gates.out;delete this.gates.climb;
    }else{
      if(this.stable('climb',this.near&&finite(f.vsi)&&f.vsi>1.1,now,490)){
        this.near=false;this.departed=true;delete this.gates.in
      }
      if(!gear||f.vsi<-.65)this.departed=false;
      if(this.stable('in',!this.departed&&gear&&near,now,CFG.approachIn))this.near=true;
      if(this.stable('out',leave,now,CFG.approachOut))this.near=false
    }
    const nav=f.masterMode==='NAV'||x.op==='QUANTUM_NAVIGATION'||q.state==='ALIGNING';
    const changes=finite(q.calibration)&&q.calibration>(prev?.quantum?.calibration??0)+.0001;
    if(changes||q.state==='ALIGNING')this.readyStamp=now;
    const hasTarget=q.state==='ALIGNING'||(q.calibration>0&&now-this.readyStamp<4000);
    const prep=nav&&!!hasTarget&&q.state!=='COOLDOWN'&&q.state!=='OFF';
    this.readyDial=this.stable('prep',prep,now,CFG.stable)
  }
  const dial= !isPilot?this.home:m.flags?.landed?'park':this.near?'approach':
    this.readyDial?'calibration':'compass';
  if(dial!==this.dial){this.dial=dial;this.dialAt=now}
  const permitsInsert=isPilot&&dial==='compass'&&!criticalAlertsBy(dangers);
  if(!permitsInsert&&this.notice?.id!=='health')this.cancel(now);
  if(ending&&permitsInsert){this.quietUntil=now;this.offer(ending.ok?'planet':'ended',ending.ok?CFG.planet:1000,now,{target:ending.target})}
  // Impact grouping and the residual compass arc are owned by Events.
  this.previous=m
 }
 view(now){
  const age=now-this.last;
  if(this.home==='standby'||age>=CFG.offline||!this.page)
    return {home:'standby',dial:'clock',alarms:[],notice:null,model:null,stale:false};
  const stale=age>=CFG.stale;
  const notice=(!stale&&this.notice&&now<this.notice.end)?this.notice:null;
  const eta=this.page.quantum?.etaSeconds;
  const arrivalBlocked=criticalAlertsBy(this.alarms);
  const cue=!stale&&!arrivalBlocked&&this.home==='quantum'&&
    inside(eta,0,5.1)&&!this.transit?.silenced?this.transit?.pulses:null;
  return {home:this.home,since:this.since,dial:this.dial,dialAt:this.dialAt,notice,stale,
   model:this.page,alarms:stale?['LINK HOLD']:this.alarms,alarmAt:this.alarmAt,
   contact:null,cue,arrivalBlocked,transit:this.transit}
 }
}
if(typeof module!=='undefined'&&module.exports)module.exports={AutoDirector,CFG};
