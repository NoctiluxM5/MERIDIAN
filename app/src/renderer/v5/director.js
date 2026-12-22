'use strict';
// V5 live routing. Pass a monotonic clock in ms to ingest() and view().
// This module has no timer, keyboard, network or rendering dependency.
const finite=Number.isFinite;
const isFault=x=>/^(MINOR|MAJOR)/.test(x||'');
// Temporary feedback (quantum arrival, shield-impact page and other notices) is secondary
// to real safety threats, but must not disappear just because a ship system reports a
// non-critical fault (e.g. WPN/RADR MINOR_ON while flying). Those minor faults remain visible
// in the status area; only genuine emergency tokens suppress a notice/arrival cue.
const criticalAlertsBy=dangers=>dangers.some(d=>/^(MISSILE|HP|HULL|O2|KEEP HELMET ON|WATER|FOOD)(\s|$)/.test(String(d||'')));
const inside=(x,a,b)=>finite(x)&&x>=a&&x<=b;
const CFG=Object.freeze({
  stable:300, approachIn:400, approachOut:800, minAGL:0, enterAGL:250, leaveAGL:350,
  slow:45, stale:500, offline:2500, drop:0.75, hit:2450, planet:2960, tint:1200,
  gap:3000, tintGap:10000, hp:40, hpRearm:45, hpRecovery:2000, hull:30, hullClear:35
});
// A completed quantum leg and a first city visit are separate events.
// A destination is a route hint. Only a closing pair or a corroborating
// location transition may authorize the arrival title.
const qtHull=m=>m?.ship?.code||m?.ship?.name||'';
const qtPort=nav=>nav?.city==='LEVSKI'&&nav.site==='LEVSKI'&&nav.body==='DELAMAR'&&(!nav.system||nav.system==='NYX');
const qtName=name=>typeof name==='string'&&name.trim()&&!/^NO (?:JUMP|TARGET)/i.test(name.trim())?(/^levski$/i.test(name.trim())?'Levski':name.trim()):undefined;
const qtStopped=state=>['IDLE','COOLDOWN','OFF'].includes(state);
const qtDuration=state=>state==='COOLDOWN'?CFG.planet:3660;
class AutoDirector {
 constructor(){this.reset()}
 reset(){
  this.last=-Infinity;this.seq=null;this.clean();
 }
 clean(){
  this.home='standby';this.since=0;this.candidate=null;this.count=0;
  this.page=null;this.previous=null;this.transit=null;this.exitCandidate=null;this.notice=null;
  this.quietUntil=0;this.tintUntil=0;this.armed=true;this.healthyAt=null;
  this.low=false;this.hull=false;this.air=false;this.alarms=[];this.alarmAt=-Infinity;
  this.gates={};this.near=false;this.readyDial=false;this.readyStamp=-Infinity;
  this.proxBand=null;this.resetDeck();this.dial='clock';this.dialAt=0;
 }
 resetDeck(){
  this.departed=false;this.near=false;this.launchHold=false;
  this.rolling=false;this.wheels=null;this.wheelAt=-Infinity;this.grounded=false;
  for(const k of ['in','out','climb','fast'])delete this.gates[k]
 }
 // A single encounter follows the annunciator across speed, gear and dial changes.
 // A short clear or a flashing input must not restart the entry animation.
 proximity(lamp,now){
  const p=this.proxBand;
  if(isFault(lamp)){
    const same=p&&(p.clear==null||now-p.clear<450);
    const majorAt=lamp.startsWith('MAJOR')?now:same?p.majorAt:-Infinity;
    this.proxBand={start:same?p.start:now,major:now-majorAt<350,majorAt,clear:null}
  }else if(p){
    const clear=p.clear??now;
    this.proxBand=now-clear<450?{...p,clear}:null
  }
 }
 // Accept a low-speed manoeuvre only from the pilot's own gear and speed.
 deckState(m,now){
  const x=m.context||{},f=m.flight||{};
  const wasGrounded=this.grounded;
  if(x.landingKnown!==false&&typeof m.flags?.landed==='boolean')this.grounded=m.flags.landed;
  const land=this.grounded;
  if(['DEPLOYED','DEPLOYING','RETRACTED','RETRACTING'].includes(x.gear)){
    this.wheels=x.gear;this.wheelAt=now
  }else if(now-this.wheelAt>=1000)this.wheels=null;
  const gear=this.wheels==='DEPLOYED'||this.wheels==='DEPLOYING';
  const slow=inside(f.speedMps,0,CFG.slow);
  const exit=this.stable('fast',finite(f.speedMps)&&f.speedMps>=CFG.slow+10,now,400);
  this.rolling=(gear||this.wheels==='RETRACTING')&&
     (land||slow||this.rolling&&!exit&&!(f.speedMps>=80));
  if(land){
    this.near=this.departed=this.launchHold=false;
    delete this.gates.in;delete this.gates.out;delete this.gates.climb;
    return
  }
  const climb=finite(f.vsi)&&f.vsi>1.1;
  const lifted=wasGrounded&&!land;
  if(lifted||this.stable('climb',this.near&&climb,now,490)){
    this.near=false;this.departed=true;delete this.gates.in
  }
  if(!gear)this.departed=false;
  const valid=inside(f.radarAltitude,0,1e9);
  const descending=finite(f.vsi)&&f.vsi<-.35;
  // A launch or go-around cannot become an approach just by levelling off.
  const inbound=this.departed?descending:
    ((finite(f.vsi)&&f.vsi<-.5)||((!finite(f.vsi)||f.vsi<=.5)&&slow));
  const near=gear&&inside(f.radarAltitude,CFG.minAGL,CFG.enterAGL)&&inbound;
  const leave=!gear||(valid?f.radarAltitude>CFG.leaveAGL:!this.rolling);
  if(this.stable('in',near,now,this.departed&&this.rolling?800:CFG.approachIn)){
    this.near=true;this.departed=false
  }
  if(this.stable('out',leave,now,CFG.approachOut))this.near=false;
  this.launchHold=(lifted||this.launchHold)&&this.departed&&gear&&this.rolling;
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
  const q=m.quantum||{},name=qtName(q.dest),prev=this.previous;
  if(!this.transit||name&&this.transit.dest&&name!==this.transit.dest||qtHull(m)!==this.transit.hull){
    const launched=!!prev?.flags?.hasVehicle&&prev.quantum?.state!=='TRAVELING'&&qtHull(m)===qtHull(prev);
    const hint=launched&&prev.quantum?.state==='ALIGNING'?qtName(prev.quantum.dest):undefined;
    this.transit={at:now,dest:name||hint,first:launched?q.remainingM:null,hull:qtHull(m),launched,hint,replaced:!!this.transit,
      fromPort:qtPort(prev?.nav),origin:prev?.nav?.system,
      eta:null,remain:null,etaAt:-Infinity,distAt:-Infinity,pulses:null}
  }
  const r=this.transit;
  if(name)r.dest=name;
  if(qtPort(m.nav))r.portAt??=now;else r.portAt=null;
  // Both measurements must descend on the same real samples. Independent
  // missing fields may not manufacture a late pair across an interruption.
  if(inside(q.etaSeconds,0,1e6)&&inside(q.remainingM,0,1e16)){
    const last=r.pair;
    r.pair={at:now,eta:q.etaSeconds,left:q.remainingM,closing:!!last&&
      now-last.at<CFG.stale&&last.eta>=q.etaSeconds&&last.left>q.remainingM}
  }
  if(finite(q.etaSeconds)&&q.etaSeconds>=0){
    if(q.etaSeconds>0&&finite(r.eta)&&r.eta>q.etaSeconds&&now-r.etaAt<CFG.stale)r.etaClosingAt=now;
      if(finite(r.eta)&&q.etaSeconds>r.eta+.35)r.etaClosingAt=undefined;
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
  const name=qtName(q.dest),atPort=qtPort(m.nav);
  const target=r.dest||r.hint||(atPort&&(!name||name==='Levski')?'Levski':undefined);
  const reject={ok:false,target};
  if(!q.state&&target&&r.launched&&!r.silenced&&qtHull(m)===r.hull){
    this.exitCandidate={r,until:now+1000};return null;
  }
  if(!qtStopped(q.state)||qtHull(m)!==r.hull||(name&&target&&name!==target)||
     (r.replaced&&now-r.at<250))return reject;
  const port=target==='Levski';
  if(port&&m.nav?.system&&m.nav.system!=='NYX')return reject;
  const close=finite(r.remain)&&(r.remain<=1000||r.first>0&&r.remain/r.first<=.01);
  const recent=now-r.etaAt<=250&&now-r.distAt<=250;
  if(recent&&r.eta<=.5&&close)return {ok:true,target};
  if(!r.launched||now-r.at<250||r.silenced)return reject;
  // An explicit drive exit with fresh evidence of a remaining leg. Never
  // infer the cause (pilot action, loss of power, interdiction, etc.).
  const early=finite(r.eta)&&r.eta*1000-(now-r.etaAt)>700;
  const far=finite(r.remain)&&r.remain>Math.max(50000,(r.first||0)*.05);
  const timed=now-r.etaAt<=250,ranged=now-r.distAt<=250;
  if(!r.replaced&&(timed&&early&&(!ranged||!close)||ranged&&far&&!timed)){
    const left=ranged?r.remain:null;
    const fraction=r.first>0&&finite(left)&&left<=r.first?1-left/r.first:null;
    return {...reject,showExit:true,interruption:{left,fraction}}
  }
  if(q.state==='OFF'&&!atPort)return reject;
  // A short gap in the final measurements is distinct from a link hold.
  // Check actual age, synchronized pair, direction, and the planned end.
  const p=r.pair;
  if(p?.closing&&close&&p.at===r.etaAt&&p.at===r.distAt&&p.eta<=.65&&
     now-p.at<=650&&inside(now-p.at-1000*p.eta,-90,250))return {ok:true,target};
  // A final whole-second ETA may never reach zero. Require an actual cooldown,
  // recent paired descent to the target and a falling clock, not a rounded 99%.
  if(q.state==='COOLDOWN'&&target&&recent&&p?.closing&&p.at===r.etaAt&&p.at===r.distAt&&
     p.eta<=1&&now-r.etaClosingAt<=1150&&r.first>0&&p.left<=Math.min(10000,r.first*.0001))
    return {ok:true,target};
  // A port may be reported shortly after travel ends. Do not treat an
  // earlier departure from the same location as a new location crossing.
  if(early||far)return {...reject,showExit:!!target&&q.state!=='OFF'};
  // A decreasing final ETA and explicit cooldown corroborate a natural exit
  // even when the game withheld the optional range. Never infer it from cooldown alone.
  const etaEnd=finite(r.eta)&&r.eta<=.65&&now-r.etaAt<=800&&
    now-(r.etaClosingAt??-Infinity)<=900&&inside(now-r.etaAt-1000*r.eta,-100,350);
  if(q.state==='COOLDOWN'&&etaEnd&&target)return {ok:true,target};
  // Generic named exit remains visible without pretending to know arrival.
  const check={hull:r.hull,port:port&&(!r.origin||r.origin==='NYX'),fromPort:r.fromPort,
    since:atPort?r.portAt??now:null,until:now+750,duration:qtDuration(q.state),etaEnd};
  if(!check.port)return {...reject,showExit:!!target&&q.state!=='OFF',check:target&&etaEnd?check:undefined};
  if(!r.fromPort&&atPort&&r.portAt!=null&&now-r.portAt>=100)return {ok:true,target};
  return {ok:false,target,check:{...check,until:now+500}}
 }
 verifyPort(m,now){
   const n=this.notice,check=n?.check;
   if(!check||n.id!=='ended'||now>check.until)return;
   const q=m.quantum||{},name=qtName(q.dest),nav=m.nav;
   if(qtHull(m)!==check.hull||name&&name!==n.target||q.state&&!qtStopped(q.state)||
      check.port&&(nav?.system&&nav.system!=='NYX'||nav?.site&&!qtPort(nav))){
     this.cancel(now);return
   }
   const cooled=check.etaEnd&&q.state==='COOLDOWN';
   if(!cooled){
      if(!check.port||check.fromPort||!qtPort(nav)||!qtStopped(q.state)){check.since=null;return}
      check.since??=now;
      if(now-check.since<100)return;
   }
   // Upgrade the *existing* exit, retaining its start and outgoing tunnel.
   this.notice={id:'planet',target:n.target,start:n.start,end:n.start+Math.max(check.duration,3250),verified:true};
   this.quietUntil=this.notice.end+CFG.gap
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
   this.gates={};this.proxBand=null;this.resetDeck();this.candidate=null;this.previous=null;this.count=0;
   this.transit=null;this.exitCandidate=null;this.healthyAt=null;this.cancel(now);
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
  // A longer missing-state gap is not a confirmed arrival. Keep only the
  // last leg until an explicit exit arrives, on the same uninterrupted seat.
  if(this.exitCandidate){
    const c=this.exitCandidate;
    if(now>c.until||gap||want!=='pilot'||qtHull(m)!==c.r.hull||
       qtName(q.dest)&&qtName(q.dest)!==c.r.dest||isFault(x.lamps?.misl)||isFault(x.lamps?.prox)||
       m.life||m.vitals?.health<CFG.hp||m.defense?.hull<CFG.hull)this.exitCandidate=null;
    else if(qtStopped(q.state)){
      this.exitCandidate=null;this.transit=c.r;ending=this.finish(m,now)
    }else if(q.state)this.exitCandidate=null
  }
  // A packet with no drive state is not an exit. Bridge only a short hole
  // in travel, never an explicit exit, changed ship, danger or link hold.
  const unknown=current==='quantum'&&want==='pilot'&&!q.state&&this.transit&&!gap&&
    (m.ship?.code||m.ship?.name)===(this.page?.ship?.code||this.page?.ship?.name)&&
    !isFault(x.lamps?.misl)&&!isFault(x.lamps?.prox)&&!m.life&&!(m.vitals?.health<CFG.hp)&&!(m.defense?.hull<CFG.hull);
  if(unknown&&!this.stable('driveGap',true,now,135))return;
  delete this.gates.driveGap;
  if(want!==current){
   if(this.candidate?.id!==want)this.candidate={id:want,at:now};
   const fast=!!m.life||want==='quantum'||current==='quantum';
   if((fast&&(m.life||current!=='standby'||this.count>=2))||
     (now-this.candidate.at>=(want==='crew'&&['pilot','gunner'].includes(current)?1320:CFG.stable)&&this.count>=2)){
     if(current==='quantum'&&want==='pilot')ending=this.finish(m,now);
     else if(want!=='quantum')this.transit=null;
     this.home=want;this.since=now;this.resetDeck();this.candidate=null;this.cancel(now);
     this.near=false;this.readyDial=false;this.gates={};
     this.readyStamp=-Infinity;this.page=m;this.dialAt=now
   } else {
     // Hold a coherent last frame for a seat change, but discard any outgoing tint immediately.
     this.cancel(now);return
   }
  }else this.candidate=null;
  const personal=['foot','eva'].includes(this.home), vehicle=!personal;
  if(this.home==='quantum'){this.exitCandidate=null;this.jump(m,now)}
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
  const isPilot=this.home==='pilot';
  const changed=prev&&qtHull(prev)!==qtHull(m);
  if(!vehicle||!m.flags?.hasVehicle||changed)this.proxBand=null;
  if(vehicle&&m.flags?.hasVehicle)this.proximity(lamps.prox,now);
  if(isPilot){
    if(changed)this.resetDeck();
    this.deckState(m,now)
  }
  const dangers=[];
  if(vehicle&&isFault(lamps.misl))dangers.push('MISSILE');
  if(this.low)dangers.push(finite(hp)?'HP '+Math.round(hp)+'%':'HP --');
  if(this.hull)dangers.push(finite(hull)?'HULL '+Math.round(hull)+'%':'HULL --');
  if(personal&&(this.air||m.vitals?.breathable===false))dangers.push('KEEP HELMET ON');
  if(personal&&finite(m.vitals?.oxygen)&&m.vitals.oxygen<90)dangers.unshift('O2 '+Math.round(m.vitals.oxygen)+'%');
  if(personal&&finite(m.vitals?.thirst)&&m.vitals.thirst<20)dangers.push('WATER '+Math.round(m.vitals.thirst)+'%');
  if(personal&&finite(m.vitals?.hunger)&&m.vitals.hunger<20)dangers.push('FOOD '+Math.round(m.vitals.hunger)+'%');
  if(vehicle){
   // Only the same, host-classified entry signal may follow an exit into
   // its notice. Outside a leg, every fresh THR report is actionable.
   const exiting=ending?.ok||ending?.showExit||ending?.check||this.notice?.id==='planet'||this.notice?.showExit;
   const standby=x.qtThrStandby===true&&(q.state==='TRAVELING'||exiting&&['IDLE','COOLDOWN'].includes(q.state));
   for(const key of ['pwr','thr','shld','cool','qdrv','wpn','radr']){
    if(key==='shld'&&(m.flags?.shieldPowered===false||f.masterMode==='NAV'))continue;
    if(key==='thr'&&standby)continue;
    if(isFault(lamps[key]))dangers.push(key.toUpperCase())
   }
  }
  if(this.home==='quantum'&&(this.proxBand||criticalAlertsBy(dangers))&&this.transit?.pulses!=null)this.transit.silenced=true;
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
  if(isPilot){
    const nav=f.masterMode==='NAV'||x.op==='QUANTUM_NAVIGATION'||q.state==='ALIGNING';
    const changes=finite(q.calibration)&&q.calibration>(prev?.quantum?.calibration??0)+.0001;
    if(changes||q.state==='ALIGNING')this.readyStamp=now;
    const hasTarget=q.state==='ALIGNING'||(q.calibration>0&&now-this.readyStamp<4000);
    const prep=nav&&!!hasTarget&&q.state!=='COOLDOWN'&&q.state!=='OFF';
    const primed=this.stable('prep',prep,now,CFG.stable);
    const lost=this.stable('prepLost',!prep,now,350);
    this.readyDial=primed||this.readyDial&&!lost&&nav&&q.state!=='OFF'&&q.state!=='COOLDOWN'
  }
  const dial= !isPilot?this.home:this.grounded?'park':this.near?'approach':
    this.readyDial?'calibration':'compass';
  if(dial!==this.dial){this.dial=dial;this.dialAt=now}
  const permitsInsert=isPilot&&dial==='compass'&&!this.proxBand&&!this.launchHold&&!criticalAlertsBy(dangers);
  if(!permitsInsert&&this.notice?.id!=='health')this.cancel(now);
  if(ending&&permitsInsert){
    this.quietUntil=now;
    const duration=ending.ok?qtDuration(q.state):ending.interruption?2690:ending.check||ending.showExit?3250:1000;
    this.offer(ending.ok?'planet':'ended',duration,now,{target:ending.target,check:ending.check,interruption:ending.interruption,showExit:ending.showExit||!!ending.check})
  }else if(permitsInsert&&this.notice?.check)this.verifyPort(m,now);
  // Impact grouping and the residual compass arc are owned by Events.
  this.previous=m
 }
 view(now){
  const age=now-this.last;
  if(this.home==='standby'||age>=CFG.offline||!this.page)
    return {home:'standby',dial:'clock',alarms:[],notice:null,model:null,stale:false};
  const stale=age>=CFG.stale;
  const notice=(!stale&&this.notice&&now<this.notice.end)?this.notice:null;
  let model=this.page;
  const r=this.transit,p=r?.pair,q=model.quantum;
  if(this.home==='quantum'&&!stale&&p?.closing&&p.at===r.etaAt&&p.at===r.distAt&&
     !finite(q?.etaSeconds)&&!finite(q?.remainingM)&&p.eta<=.65&&now-p.at<=650&&
     (p.left<=1000||r.first>0&&p.left/r.first<=.01)){
    // Only the rendered view can retain the last measured pair. The raw
    // packet, timestamps and the decision in finish() remain untouched.
    model={...model,quantum:{...q,etaSeconds:p.eta,remainingM:p.left}}
  }
  const eta=model.quantum?.etaSeconds;
  const arrivalBlocked=criticalAlertsBy(this.alarms)||(this.home==='quantum'&&!!this.proxBand);
  const cue=!stale&&!arrivalBlocked&&this.home==='quantum'&&
    inside(eta,0,5.1)&&!this.transit?.silenced?this.transit?.pulses:null;
  return {home:this.home,since:this.since,dial:this.dial,dialAt:this.dialAt,notice,stale,
   model,alarms:stale?['LINK HOLD']:this.alarms,alarmAt:this.alarmAt,
   launchHold:!stale&&this.launchHold,proxBand:stale?null:this.proxBand,
   contact:null,cue,arrivalBlocked,transit:this.transit}
 }
}
if(typeof module!=='undefined'&&module.exports)module.exports={AutoDirector,CFG};
