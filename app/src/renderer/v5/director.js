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
  slow:45, stale:500, gunHold:1050, offline:2500, drop:0.75, hit:2450, planet:2960, tint:1200,
  gap:3000, tintGap:10000, hp:40, hpRearm:45, hpRecovery:2000, hull:30, hullClear:35
});
// A completed quantum leg and a first city visit are separate events.
// A destination is a route hint. Only a closing pair or a corroborating
// location transition may authorize the arrival title.
const qtHull=m=>m?.ship?.code||m?.ship?.name||'';
const qtPort=nav=>nav?.city==='LEVSKI'&&nav.site==='LEVSKI'&&nav.body==='DELAMAR'&&(!nav.system||nav.system==='NYX');
const qtName=name=>typeof name==='string'&&name.trim()&&!/^NO (?:JUMP|TARGET)/i.test(name.trim())?(/^levski$/i.test(name.trim())?'Levski':name.trim()):undefined;
const qtStopped=state=>['IDLE','COOLDOWN','OFF'].includes(state);
// A location label can decorate a confirmed arrival, never confirm one.
// Both projections have the most specific hierarchy entry.
function qtPlace(m){
 const leaf=m?.location?.hierarchy?.at(-1),system=m?.nav?.system;
 const text=typeof leaf==='string'?leaf.trim().replace(/\s+/g,' '):'';
 const name=text||m?.nav?.site;
 if(!name||name.length>70||name.toUpperCase()===system||
   /^(?:unknown|none|null|undefined|n\/a|no target|no jump plot|space|deep space|uninitialized|stanton|pyro|nyx|sol|system|[\d-]+)$|\bsystem$|^[@$]|[\x00-\x1f]/i.test(name))return;
 return name
}
const qtDuration=state=>state==='COOLDOWN'?CFG.planet:3660;
class AutoDirector {
 constructor(){this.leg=0;this.trace=[];this.reset()}
 record(now,from,to,r,reason){
   const item={build:'1.6.1-dev',leg:this.leg,from,to,reason,known:!!r?.dest,matched:r?.dest==='Levski',
    eta:finite(r?.eta),range:finite(r?.remain),age:finite(r?.at)?Math.round(now-r.at):0};
   if(this.trace.length>=32)this.trace.shift();
   this.trace.push(item);
   if(typeof window!=='undefined')window.meridianTrace=this.trace;
 }
 reset(){
  this.last=-Infinity;this.seq=null;this.clean();
 }
 clean(){
  this.crewQt=null;this.cabin=null;this.lastAlign=null;this.home='standby';this.since=0;this.candidate=null;this.count=0;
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
    const hint=launched&&(prev.quantum?.state==='ALIGNING'||
      prev.quantum?.state==='IDLE'&&prev.quantum.calibration>=.995&&prev.quantum.spool>=.995)?qtName(prev.quantum.dest):undefined;
    this.leg++;this.transit={at:now,dest:name||hint,first:launched?q.remainingM:null,hull:qtHull(m),launched,hint,replaced:!!this.transit,
      fromPort:qtPort(prev?.nav),origin:prev?.nav?.system,departure:qtPlace(prev)||qtPlace(m),
      eta:null,remain:null,etaAt:-Infinity,distAt:-Infinity,pulses:null}
  }
  const r=this.transit;
  if(name)r.dest=name;
  QTDrive.update(m,r,now);
  if(!r.opened){r.opened=true;this.record(now,'pilot','quantum',r,'travel')}
  if(r.first==null&&r.launched&&q.remainingM>0)r.first=q.remainingM;
  if(finite(q.etaSeconds)){
    if(q.etaSeconds<=12&&q.etaSeconds>4.5&&!r.approach)r.approach=now;
    if(q.etaSeconds>13.5)r.approach=null
  }
  if(qtPort(m.nav))r.portAt??=now;else r.portAt=null;
  // Both measurements must descend on the same real samples. Independent
  // missing fields may not manufacture a late pair across an interruption.
  if(inside(q.etaSeconds,0,1e6)&&inside(q.remainingM,0,1e16)){
    const last=r.pair;
    r.pair={at:now,eta:q.etaSeconds,left:q.remainingM,closing:!!last&&
      now-last.at<CFG.stale&&last.eta>=q.etaSeconds&&last.left>q.remainingM}
  }
  if(finite(q.etaSeconds)&&q.etaSeconds>=0){
    // A fresh packet is not a new digit. Animate only an observed one-second
    // decrease, starting at the fractional crossing. Zero settles immediately.
    const seconds=Math.ceil(q.etaSeconds),prior=Math.ceil(r.eta);
    if(seconds!==prior)r.etaRollAt=seconds>0&&prior===seconds+1&&now-r.etaAt<CFG.stale?
      now-1000*(seconds-q.etaSeconds):null;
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
  if(qtHull(m)!==r.hull)return null;
  if(r.replaced&&now-r.at<250)return reject;
  // The exit sample may already be pointing at the next marker. Only the
  // previous leg can prove arrival. Never use the new marker's measurements.
  if(q.state==='ALIGNING'||name&&target&&name!==target){
    const last=r.pair;
    if(!target||!r.launched||r.replaced||r.silenced||!['COOLDOWN','ALIGNING','IDLE'].includes(q.state)||
       !last?.closing||last.at!==r.etaAt||last.at!==r.distAt||last.eta>.5||last.left>Math.max(1000,Math.min(10000,r.first*.0001))||
       now-last.at>250||now-last.at<1000*last.eta-100)return reject;
  }else if(!qtStopped(q.state))return reject;
  const port=target==='Levski';
  if(port&&m.nav?.system&&m.nav.system!=='NYX')return reject;
  const close=finite(r.remain)&&(r.remain<=1000||r.first>0&&r.remain/r.first<=.01);
  if(!r.launched||r.silenced)return reject;
  if(q.state==='IDLE'&&name&&target&&name!==target){
    // A retargeted IDLE alone is ambiguous. Keep the neutral exit only.
    return {...reject,showExit:true,check:{hull:r.hull,port,fromPort:r.fromPort,nextMarker:name,
      since:null,firstBy:now+450,until:now+450,duration:CFG.planet,etaEnd:true}}
  }
  const recent=now-r.etaAt<=250&&now-r.distAt<=250;
  if(recent&&r.eta<=.5&&close&&r.pair?.closing&&r.pair.at===r.distAt&&r.pair.at===r.etaAt)return {ok:true,target};
  if(now-r.at<250)return reject;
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
  // Power-off can precede the actor's location update. Retain only a
  // named, same-system Levski approach for corroboration, never infer
  // its arrival from a powered-off drive and a cached reading alone.
  const waitForPort=q.state==='OFF'&&!atPort;
  if(waitForPort&&(!port||r.fromPort||r.origin&&r.origin!=='NYX'))return reject;
  // A short gap in the final measurements is distinct from a link hold.
  // Check actual age, synchronized pair, direction, and the planned end.
  const p=r.pair;
  if(!waitForPort&&p?.closing&&close&&p.at===r.etaAt&&p.at===r.distAt&&p.eta<=.65&&
     now-p.at<=650&&inside(now-p.at-1000*p.eta,-90,250))return {ok:true,target};
  // A final whole-second ETA may never reach zero. Require an actual cooldown,
  // recent paired descent to the target and a falling clock, not a rounded 99%.
  const terminalLimit=Math.min(r.first*.0001,r.first>1e9&&now-r.at>=10000?30000:10000);
  const lastSecond=target&&recent&&p?.closing&&p.at===r.etaAt&&p.at===r.distAt&&
     p.eta<=1&&now-r.etaClosingAt<=1150&&r.first>0&&p.left<=terminalLimit;
  // Whole-second counters can go straight from 1 to cooldown. The last
  // 500 m must also be inside 0.05% of the observed route, with a recent tick.
  const rounded=target&&recent&&p?.closing&&p.at===r.etaAt&&p.at===r.distAt&&
    p.eta===1&&now-r.etaClosingAt<=1150&&r.first>=1e6&&p.left<=Math.min(500,r.first*.0005);
  if((lastSecond||rounded)&&q.state==='COOLDOWN')return {ok:true,target};
  if(lastSecond&&q.state==='IDLE'&&!r.replaced&&p.eta>.65){
    // Some builds publish IDLE a tick before cooldown. Bind that evidence
    // to this exit only, keeping the original animation start.
    return {...reject,showExit:true,check:{hull:r.hull,port,fromPort:r.fromPort,
      since:null,firstBy:now+450,until:now+450,duration:CFG.planet,etaEnd:true}}
  }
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
  // The first location sample must arrive within 500 ms. Allow the
  // remaining time in the exit window to confirm 100 ms of stable fixes.
  return {ok:false,target,check:{...check,firstBy:now+500}}
 }
 verifyPort(m,now){
   const n=this.notice,check=n?.check;
   if(!check||n.id!=='ended'||now>check.until)return;
   const q=m.quantum||{},name=qtName(q.dest),nav=m.nav;
   if(qtHull(m)!==check.hull||name&&name!==n.target&&name!==check.nextMarker||q.state&&!qtStopped(q.state)||
      check.port&&(nav?.system&&nav.system!=='NYX'||nav?.site&&!qtPort(nav))){
     this.cancel(now);return
   }
   const cooled=check.etaEnd&&q.state==='COOLDOWN'&&(!check.port||now<=check.firstBy);
   if(!cooled){
      if(check.nextMarker||!check.port||check.fromPort||!qtPort(nav)||!qtStopped(q.state)){check.since=null;return}
      if(check.since==null&&now>check.firstBy)return;
      check.since??=now;
      if(now-check.since<100)return;
   }
   // Upgrade the *existing* exit, retaining its start and outgoing tunnel.
   this.record(now,'ended','planet',check,'verified');this.notice={id:'planet',exitHull:check.hull,target:n.target,start:n.start,end:n.start+Math.max(check.duration,3250),verified:true};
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
   if(this.transit)this.record(now,'quantum','hold',this.transit,'gap');this.transit=null;this.exitCandidate=null;this.healthyAt=null;this.cancel(now);
  }
  this.last=now;this.count++;
  if(this.notice&&now>=this.notice.end)this.cancel(now);
  const want=this.desired(m);
  qtCabin(this,m,want,now,gap);
  this.crewQt=crewJourney(gap?null:this.crewQt,m,want,now);
  if(want==='standby'){this.clean();return}
  if(!want){
   if(this.stable('missing',true,now,CFG.stale))this.clean();
   this.candidate=null;return
  }
  delete this.gates.missing;
  const current=this.home, x=m.context||{}, q=m.quantum||{}, f=m.flight||{};
  let ending=null;const leg=this.transit||this.exitCandidate?.r;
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
     // During seat debounce the previous instrument stays intact. Only the
     // missile lamp can cross that boundary, and only on the same vehicle.
     const armed=this.page?.flags?.hasVehicle&&m.flags?.hasVehicle&&
       ['pilot','gunner','crew','surface'].includes(current)&&
       ['pilot','gunner','crew','surface'].includes(want);
     this.candidate.watchMissile=!!(armed&&!gap&&qtHull(m)&&qtHull(m)===qtHull(this.page));
     if(this.candidate.watchMissile){
       const incoming=isFault(x.lamps?.misl);
       if(incoming!==this.alarms.includes('MISSILE')){
         this.alarms=incoming?['MISSILE',...this.alarms]:this.alarms.filter(z=>z!=='MISSILE');
         this.alarmAt=now
       }
     }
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
    if(changed){
      this.resetDeck();
      this.lastAlign=null;this.readyDial=false;this.readyStamp=-Infinity;
      delete this.gates.prep;delete this.gates.prepLost
    }
    // Arrival and interruption notices are leased to the hull that exited.
    if(this.notice?.exitHull!=null&&this.notice.exitHull!==qtHull(m))this.cancel(now);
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
   for(const key of ['pwr','thr','shld','cool','qdrv','wpn','radr']){
    if(key==='shld'&&(m.flags?.shieldPowered===false||f.masterMode==='NAV'))continue;
    // Crew stay on their own panels during travel. Treat the normal drive
    // cutout just like the pilot tunnel without muting unrelated faults.
    if(key==='thr'&&q.state==='TRAVELING'&&(this.home==='gunner'||this.home==='crew'))continue;
    if(isFault(lamps[key]))dangers.push(key.toUpperCase())
   }
  }
  if(this.home==='quantum'&&(this.proxBand||criticalAlertsBy(dangers))&&this.transit?.pulses!=null)this.transit.silenced=true;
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
    const changes=finite(q.calibration)&&q.calibration>(changed?0:prev?.quantum?.calibration??0)+.0001;
    if(changes||q.state==='ALIGNING')this.readyStamp=now;
    const locked=q.calibration>=.995&&q.spool>=.995&&qtName(q.dest);
    const hasTarget=q.state==='ALIGNING'||(q.state==='IDLE'&&(locked&&this.readyDial||q.calibration>0&&now-this.readyStamp<4000));
    const prep=nav&&!!hasTarget&&q.state!=='COOLDOWN'&&q.state!=='OFF';
    if(prep)this.lastAlign={q,at:now};
    else if(q.state)this.lastAlign=null;
    const primed=this.stable('prep',prep,now,CFG.stable);
    const lost=this.stable('prepLost',!prep,now,350);
    this.readyDial=primed||this.readyDial&&!lost&&(nav||!q.state)&&q.state!=='OFF'&&q.state!=='COOLDOWN'
  }
  // Keep tracking the deck while calibration owns the airborne instrument.
  const calibrating=this.readyDial&&!ending?.ok&&this.notice?.id!=='planet';
  const dial=!isPilot?this.home:this.grounded?'park':
    calibrating&&(!this.near||!this.proxBand&&!criticalAlertsBy(dangers))?'calibration':
    this.near?'approach':'compass';
  if(dial!==this.dial){this.dial=dial;this.dialAt=now}
  const permitsInsert=isPilot&&dial==='compass'&&!this.proxBand&&!this.launchHold&&!criticalAlertsBy(dangers);
  if(!permitsInsert&&this.notice?.id!=='health')this.cancel(now);
  if(ending)this.record(now,'quantum',permitsInsert?(ending.ok?'planet':'ended'):'pilot',leg,
     !permitsInsert?'priority':ending.ok?'confirmed':ending.interruption?'early':ending.check?'checking':'insufficient');
  if(ending&&permitsInsert){
    this.quietUntil=now;
    const duration=ending.ok?qtDuration(q.state):ending.interruption?2690:ending.check||ending.showExit?3250:1000;
    this.offer(ending.ok?'planet':'ended',duration,now,{
      departure:leg?.departure,origin:leg?.origin,exitHull:leg?.hull,
      carryThr:isFault(prev?.context?.lamps?.thr)&&isFault(lamps.thr),
      target:ending.target,check:ending.check,interruption:ending.interruption,showExit:ending.showExit||!!ending.check})
  }else if(permitsInsert&&this.notice?.check)this.verifyPort(m,now);
  const n=this.notice;
  if(n?.id==='planet'&&!n.target&&now-n.start<=750&&n.exitHull===qtHull(m)&&
     (!n.origin||n.origin===m.nav?.system)){
    const place=qtPlace(m);
    // Do not show a stale departure, or a single transient hierarchy sample.
    if(place&&place.toUpperCase()!==n.departure?.toUpperCase()&&place===n.candidatePlace)n.target=place;
    n.candidatePlace=place
  }
  // Normal flight gets the current lamp on its very first sample. For an
  // interrupted jump suppress only a continuous fault carried out of travel.
  if(n?.carryThr&&!isFault(lamps.thr))n.carryThr=false;
  const exitVisible=n&&now<n.end-300&&n.exitHull===qtHull(m)&&
    (n.id==='planet'||n.showExit&&n.carryThr);
  if(this.home==='quantum'||exitVisible){
    const thr=dangers.indexOf('THR');
    if(thr!==-1)dangers.splice(thr,1)
  }
  const first=z=>(z[0]||'').split(' ')[0];
  if(first(dangers)!==first(this.alarms))this.alarmAt=now;
  this.alarms=dangers;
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
  if(this.readyDial&&!stale&&this.lastAlign&&now-this.lastAlign.at<350&&!model.quantum?.state)
    model={...model,quantum:this.lastAlign.q};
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
   crewQt:!stale&&['crew','foot','gunner'].includes(this.home)&&
     (!this.crewQt?.est||now<this.crewQt.due)?this.crewQt:null,
   cabin:!stale&&['crew','foot'].includes(this.home)?this.cabin:null,
   estimate:stale?null:this.home==='quantum'?r?.forecast:this.dial==='calibration'?QTDrive.estimate(model,null):null,
   model,alarms:stale?['LINK HOLD']:this.alarms,alarmAt:this.alarmAt,
   launchHold:!stale&&this.launchHold,proxBand:stale?null:this.proxBand,
   contact:null,cue,arrivalBlocked,transit:this.transit}
 }
}
if(typeof module!=='undefined'&&module.exports)module.exports={AutoDirector,CFG};


// Local performance catalogue from the supplied research snapshot. SI units, SCU/Gm.
// No hull-specific guesses. The same estimator runs on the two display paths.
const QTDrive=(()=>{
const rows=[
  ["Atlas", 1, 259054500.0, 9990736.0, 26053770.0, 1500.0, 0.005],
  ["Beacon", 1, 161410900.0, 9393000.0, 22045500.0, 1500.0, 0.005],
  ["Burst", 1, 230160000.0, 9393000.0, 23270250.0, 1500.0, 0.005],
  ["Colossus", 1, 241120000.0, 11271600.0, 26944500.0, 1500.0, 0.005],
  ["Drift", 1, 167389100.0, 7172836.0, 17814550.0, 1500.0, 0.004],
  ["Eos", 1, 199272700.0, 7685182.0, 20041360.0, 1500.0, 0.005],
  ["Expedition", 1, 189309100.0, 8112136.0, 21154770.0, 1500.0, 0.005],
  ["Flood", 1, 188312700.0, 7685182.0, 19039300.0, 1500.0, 0.005],
  ["FoxFire", 1, 263040000.0, 10848920.0, 28291720.0, 1500.0, 0.005],
  ["Goliath", 1, 219200000.0, 10246910.0, 24495000.0, 1500.0, 0.005],
  ["Hyperion", 1, 219200000.0, 8453700.0, 22045500.0, 1500.0, 0.005],
  ["LightFire", 1, 239127300.0, 9862650.0, 25719750.0, 1500.0, 0.005],
  ["Rush", 1, 209236400.0, 8539091.0, 21154770.0, 1500.0, 0.005],
  ["Siren", 1, 177552000.0, 10332300.0, 24250050.0, 1500.0, 0.005],
  ["Spectre", 1, 217605800.0, 9324687.0, 23158910.0, 1500.0, 0.004],
  ["VK-00", 1, 209834200.0, 12210900.0, 28659150.0, 1500.0, 0.005],
  ["Voyage", 1, 208240000.0, 8923350.0, 23270250.0, 1500.0, 0.005],
  ["Vulcan", 1, 197280000.0, 9222218.0, 22045500.0, 1500.0, 0.005],
  ["Wayfare", 1, 170378200.0, 7300923.0, 19039300.0, 1500.0, 0.005],
  ["Zephyr", 1, 184128000.0, 7890120.0, 19596000.0, 1500.0, 0.004],
  ["Aither", 2, 275942800.0, 5945657.0, 8994857.0, 84000000.0, 0.022],
  ["Bolon", 2, 275942800.0, 7206857.0, 9994285.0, 84000000.0, 0.02],
  ["Bolt", 2, 231792000.0, 5549280.0, 7995428.0, 84000000.0, 0.018],
  ["Cascade", 2, 237060000.0, 5405143.0, 7768285.0, 84000000.0, 0.022],
  ["Crossfield", 2, 203194300.0, 6606285.0, 8994857.0, 84000000.0, 0.021],
  ["Flash", 2, 289740000.0, 6606285.0, 9494571.0, 84000000.0, 0.022],
  ["Hemera", 2, 326114300.0, 7026685.0, 10630280.0, 84000000.0, 0.022],
  ["Huracan", 2, 303537200.0, 7927542.0, 10993710.0, 84000000.0, 0.02],
  ["Khaos", 2, 250857100.0, 5405143.0, 8177143.0, 84000000.0, 0.022],
  ["Nova", 2, 210720000.0, 5044800.0, 7268571.0, 84000000.0, 0.018],
  ["Odyssey", 2, 238314300.0, 5705428.0, 8631428.0, 84000000.0, 0.022],
  ["Quest", 2, 214482900.0, 5134885.0, 7768285.0, 84000000.0, 0.022],
  ["Sojourn", 2, 262145700.0, 6275971.0, 9494571.0, 84000000.0, 0.022],
  ["SparkFire", 2, 301028600.0, 6936600.0, 10494000.0, 84000000.0, 0.022],
  ["Spicule", 2, 273936000.0, 6558240.0, 9449143.0, 84000000.0, 0.018],
  ["SunFire", 2, 331131400.0, 7630260.0, 11543400.0, 84000000.0, 0.022],
  ["Torrent", 2, 263400000.0, 6005714.0, 8631428.0, 84000000.0, 0.022],
  ["XL-1", 2, 264152600.0, 8588171.0, 11693310.0, 84000000.0, 0.021],
  ["Yaluk", 2, 248348600.0, 6486171.0, 8994857.0, 84000000.0, 0.02],
  ["Yeager", 2, 223513700.0, 7266914.0, 9894343.0, 84000000.0, 0.021],
  ["Agni", 3, 585715600.0, 4685175.0, 5969838.0, 190000000.0, 0.036],
  ["Balandin", 3, 431299700.0, 4294744.0, 5372854.0, 190000000.0, 0.038],
  ["Drifter", 3, 413873400.0, 3034716.0, 4218356.0, 190000000.0, 0.039],
  ["Echo", 3, 457439100.0, 3194438.0, 4218356.0, 190000000.0, 0.039],
  ["Erebos", 3, 629281300.0, 4152769.0, 5772488.0, 190000000.0, 0.039],
  ["Fissure", 3, 508265600.0, 3549375.0, 4687063.0, 190000000.0, 0.039],
  ["Impulse", 3, 559092200.0, 3904313.0, 5155769.0, 190000000.0, 0.039],
  ["Kama", 3, 532468700.0, 4259250.0, 5427125.0, 190000000.0, 0.036],
  ["Metis", 3, 484062500.0, 3194438.0, 4440375.0, 190000000.0, 0.039],
  ["Pontes", 3, 392090600.0, 3904313.0, 4884413.0, 190000000.0, 0.038],
  ["Ranger", 3, 505845300.0, 3709097.0, 5155769.0, 190000000.0, 0.039],
  ["TS-2", 3, 509717800.0, 5075606.0, 6349736.0, 190000000.0, 0.038],
  ["Tyche", 3, 532468700.0, 3513881.0, 4884413.0, 190000000.0, 0.039],
  ["Vesta", 3, 479221900.0, 3833325.0, 4884413.0, 190000000.0, 0.036],
  ["Wanderer", 3, 459859400.0, 3371906.0, 4687063.0, 190000000.0, 0.039],
  ["890J", 4, 1262910000.0, 2404215.0, 21945000.0, 200000000.0, 0.055],
  ["Idris (TEMP)", 4, 974244900.0, 2518701.0, 20691000.0, 200000000.0, 0.053],
  ["Javelin", 4, 1136619000.0, 2289728.0, 18810000.0, 200000000.0, 0.053],
  ["Mauler Quantum Drive", 4, 1142633000.0, 2610290.0, 21840500.0, 200000000.0, 0.05]
 ],
 hulls=[
  ["aegs_gladius", 0.6, 1, "gladius;aegisgladius;aegsgladius"],
  ["misc_starlite", 1.0, 9, "starlite;miscstarlite"],
  ["krig_l22_alphawolf", 0.6, 15, "l22alphawolf;krugerl22alphawolf;krigl22alphawolf"],
  ["espr_talon", 0.6, 4, "talon;esperiatalon;esprtalon"],
  ["rsi_constellation_aquila_gs", 8.1, 21, "constellationmkivaquila;rsiconstellationmkivaquila;rsiconstellationaquilags"],
  ["rsi_constellation_phoenix_gs", 7.0, 21, "constellationmkivphoenix;rsiconstellationgsphoenix;rsiconstellationphoenixgs"],
  ["rsi_constellation_andromeda_gs", 7.0, 21, "constellationmkivandromeda;rsiconstellationmkivandromeda;rsiconstellationgsandromeda;rsiconstellationandromedags"],
  ["rsi_constellation_taurus_gs", 7.7, 21, "constellationmkivtaurus;rsiconstellationgstaurus;rsiconstellationtaurusgs"],
  ["anvl_terrapin", 1.6, 5, "terrapin;anvilterrapin;anvlterrapin"],
  ["rsi_mantis", 0.9, 1, "mantis;rsimantis"],
  ["aegs_sabre", 0.9, 4, "sabre;aegissabre;aegssabre"],
  ["orig_890jump", 33.1, 55, "890jump;origin890jump;orig890jump"],
  ["misc_razor", 0.6, 11, "razor;mirairazor;miscrazor"],
  ["anvl_carrack", 20.9, 47, "carrack;anvilcarrack;anvlcarrack"],
  ["aegs_tiburon", 19.0, 49, "tiburon;aegistiburon;aegstiburon"],
  ["crus_spirit_c1", 5.9, 39, "c1spirit;crusaderc1spirit;crusspiritc1"],
  ["crus_spirit_a1", 5.9, 39, "a1spirit;crusadera1spirit;crusspirit;crusspirita1"],
  ["vncl_mauler", 60.0, 58, "mauler;vanduulmauler;vnclmauler"],
  ["drak_cutlass_black", 4.6, 30, "cutlassblack;drakecutlassblack;drakcutlassblack"],
  ["drak_cutlass_steel", 7.2, 24, "cutlasssteel;drakecutlasssteel;drakcutlasssteel"],
  ["drak_cutlass_blue", 4.6, 21, "cutlassblue;drakecutlassblue;drakcutlassblue"],
  ["drak_cutlass_red", 4.6, 21, "cutlassred;drakecutlassred;drakcutlassred"],
  ["argo_mole", 6.4, 27, "mole;argomole"],
  ["misc_starfarer_gemini", 19.0, 49, "starfarergemini;miscstarfarergemini"],
  ["misc_starfarer", 19.0, 47, "starfarer;miscstarfarer"],
  ["vncl_blade", 0.6, 12, "blade;esperiablade;vnclblade"],
  ["rsi_aurora_gs_es", 0.9, 5, "auroramkies;rsiauroramkies;rsiauroragses"],
  ["rsi_aurora_gs_lx", 1.0, 5, "auroramkilx;rsiauroramkilx;rsiauroragslx"],
  ["rsi_aurora_gs_cl", 0.9, 5, "auroramkicl;rsiauroramkicl;rsiaurorags;rsiauroragscl"],
  ["rsi_aurora_gs_ln", 0.9, 5, "auroramkiln;rsiauroramkiln;rsiauroragsln"],
  ["rsi_aurora_gs_mr", 0.9, 5, "auroramkimr;rsiauroramkimr;rsiauroragsmr"],
  ["rsi_aurora_gs_se", 0.9, 5, "auroramkise;rsiauroramkise;rsiauroragsse"],
  ["anvl_lightning_f8", 0.9, 6, "f8alightning;anvilf8alightning;anvllightningf8"],
  ["drak_herald", 1.0, 6, "herald;drakeherald;drakherald"],
  ["orig_85x", 0.6, 1, "85xlimited;origin85xlimited;orig85x"],
  ["xnaa_santokyai", 0.9, 1, "santokyai;aopoasantokyai;xnaasantokyai"],
  ["rsi_scorpius", 0.9, 5, "scorpius;rsiscorpius"],
  ["cnou_nomad", 1.0, 6, "nomad;conomad;cnounomad"],
  ["xian_scout", 0.6, 5, "khartual;aopoakhartual;xianscout"],
  ["rsi_perseus", 19.8, 49, "perseus;rsiperseus"],
  ["vncl_glaive", 0.9, 1, "glaive;esperiaglaive;vnclglaive"],
  ["misc_hull_c", 21.9, 47, "hullc;mischullc"],
  ["rsi_salvation", 0.8, 3, "salvation;rsisalvation"],
  ["misc_hull_a", 1.2, 9, "hulla;mischulla"],
  ["drak_golem_ox", 1.1, 9, "golemox;drakegolemox;drakgolemox"],
  ["drak_golem", 1.0, 9, "golem;drakegolem;drakgolem"],
  ["anvl_c8r_pisces", 0.9, 6, "c8rpiscesrescue;anvilc8rpiscesrescue;anvlc8rpisces"],
  ["anvl_c8_pisces", 0.9, 6, "anvlpisces;c8pisces;anvilc8pisces;anvlc8pisces"],
  ["anvl_c8x_pisces_expedition", 0.9, 6, "c8xpiscesexpedition;anvilc8xpiscesexpedition;anvlc8xpiscesexpedition"],
  ["crus_starlifter_c2", 20.9, 47, "c2herculesstarlifter;crusaderc2herculesstarlifter;crusstarlifterc2"],
  ["orig_400i", 8.1, 36, "400i;origin400i;orig400i"],
  ["anvl_hawk", 0.6, 12, "hawk;anvilhawk;anvlhawk"],
  ["mrai_guardian", 4.6, 24, "guardian;miraiguardian;mraiguardian"],
  ["argo_srv", 6.4, 27, "srv;argosrv"],
  ["rsi_constellation_mk5_centaurus", 8.6, 28, "constellationmkvcentaurus;rsiconstellationmkvcentaurus;rsiconstellationmk5;rsiconstellationmk5centaurus"],
  ["glsn_shiv", 4.1, 30, "shiv;greysshiv;glsnshiv"],
  ["drak_command_module", 1.0, 9, "commandmodule;drakecommandmodule;drakcommandmodule"],
  ["rsi_zeus_es", 6.7, 28, "zeusmkiies;rsizeusmkiies;rsizeuses"],
  ["anvl_arrow", 0.6, 1, "arrow;anvilarrow;anvlarrow"],
  ["misc_hull_b", 8.4, 33, "hullb;mischullb"],
  ["drak_ironclad", 20.9, 47, "ironclad;drakeironclad;drakironclad"],
  ["aegs_retaliator", 7.0, 24, "retaliator;aegisretaliator;aegsretaliator"],
  ["vncl_stinger", 4.6, 21, "stinger;esperiastinger;vnclstinger"],
  ["aegs_javelin", 62.5, 57, "javelin;aegisjavelin;aegsjavelin"],
  ["argo_moth", 6.4, 27, "moth;argomoth"],
  ["misc_freelancer_max", 6.4, 30, "freelancermax;miscfreelancermax"],
  ["misc_freelancer_mis", 5.9, 24, "freelancermis;miscfreelancermis"],
  ["misc_freelancer", 5.9, 30, "freelancer;miscfreelancer"],
  ["misc_freelancer_dur", 6.7, 30, "freelancerdur;miscfreelancerdur"],
  ["orig_100i", 0.9, 6, "100i;origin100i;orig100i"],
  ["orig_125a", 0.9, 6, "125a;origin125a;orig125a"],
  ["orig_135c", 0.9, 6, "135c;origin135c;orig135c"],
  ["anvl_liberator", 17.3, 49, "liberator;anvilliberator;anvlliberator"],
  ["drak_marauder", 0.9, 12, "marauder;drakemarauder;drakmarauder"],
  ["misc_fortune", 0.9, 9, "fortune;miscfortune"],
  ["drak_buccaneer", 0.7, 12, "buccaneer;drakebuccaneer;drakbuccaneer"],
  ["anvl_paladin", 7.0, 33, "paladin;anvilpaladin;anvlpaladin"],
  ["aegs_hammerhead_gs", 19.0, 49, "hammerhead;aegishammerhead;aegshammerheadgs"],
  ["aegs_redeemer", 6.3, 24, "redeemer;aegisredeemer;aegsredeemer"],
  ["krig_l21_wolf", 0.6, 8, "l21wolf;krugerl21wolf;krigl21wolf"],
  ["argo_raft", 7.2, 21, "raft;argoraft"],
  ["orig_350r", 0.6, 5, "350r;origin350r;orig350r"],
  ["orig_325a", 0.7, 1, "325a;origin325a;orig325a"],
  ["orig_315p", 0.9, 9, "315p;origin315p;orig315p"],
  ["orig_300i", 0.7, 6, "300i;origin300i;orig300i"],
  ["anvl_asgard", 7.7, 30, "asgard;anvilasgard;anvlasgard"],
  ["aegs_avenger_warlock", 0.6, 6, "avengerwarlock;aegisavengerwarlock;aegsavengerwarlock"],
  ["aegs_avenger_titan", 0.6, 6, "avengertitan;aegisavengertitan;aegsavengertitan"],
  ["aegs_avenger_stalker", 0.6, 6, "avengerstalker;aegisavengerstalker;aegsavenger;aegsavengerstalker"],
  ["anvl_hornet_f7c", 0.9, 5, "f7chornetmki;anvilf7chornetmki;anvlhornet;anvlhornetf7c"],
  ["anvl_hornet_f7cm", 0.9, 5, "f7cmsuperhornetmki;anvilf7cmsuperhornetmki;anvlhornetf7cm"],
  ["anvl_hornet_f7cs", 0.9, 5, "f7cshornetghostmki;anvilf7cshornetghostmki;anvlhornetf7cs"],
  ["anvl_hornet_f7cr", 0.9, 5, "f7crhornettrackermki;anvilf7crhornettrackermki;anvlhornetf7cr"],
  ["drak_corsair", 8.1, 36, "corsair;drakecorsair;drakcorsair"],
  ["rsi_apollo_triage", 9.4, 30, "apollotriage;rsiapollotriage"],
  ["rsi_apollo_medivac", 9.4, 30, "apollomedivac;rsiapollomedivac;rsiapollo"],
  ["espr_prowler", 7.2, 29, "prowler;esperiaprowler;esprprowler"],
  ["drak_clipper", 1.0, 7, "clipper;drakeclipper;drakclipper"],
  ["orig_m80", 4.6, 36, "m80;originm80;origm80"],
  ["rsi_meteor", 0.9, 1, "meteor;rsimeteor"],
  ["gama_syulen", 0.9, 8, "syulen;gatacsyulen;gamasyulen"],
  ["rsi_polaris", 21.6, 44, "polaris;rsipolaris"],
  ["krig_s65_stingray", 0.9, 12, "s65stingray;krugers65stingray;krigs65stingray"],
  ["gama_tyilui", 9.2, 21, "tyilui;gatactyilui;gamatyilui"],
  ["rsi_hermes", 9.4, 30, "hermes;rsihermes"],
  ["rsi_galaxy", 20.9, 54, "galaxy;rsigalaxy"],
  ["drak_cutter", 0.8, 8, "cutter;drakecutter;drakcutter"],
  ["drak_cutter_rambler", 1.7, 8, "cutterrambler;drakecutterrambler;drakcutterrambler"],
  ["drak_cutter_scout", 0.8, 8, "cutterscout;drakecutterscout;drakcutterscout"],
  ["orig_m50", 0.6, 11, "m50interceptor;originm50interceptor;origm50"],
  ["crus_star_runner", 8.1, 21, "mercurystarrunner;crusadermercurystarrunner;crusstarrunner"],
  ["gama_railen", 8.8, 21, "railen;gatacrailen;gamarailen"],
  ["rsi_aurora_mk2", 0.9, 5, "auroramkii;rsiauroramkii;rsiauroramk2"],
  ["gama_hyun", 5.9, 21, "hyun;gatachyun;gamahyun"],
  ["aegs_eclipse", 0.9, 4, "eclipse;aegiseclipse;aegseclipse"],
  ["anvl_hurricane", 0.9, 6, "hurricane;anvilhurricane;anvlhurricane"],
  ["orig_600i", 9.9, 30, "600i;origin600i;orig600i"],
  ["orig_m60", 0.6, 8, "m60;originm60;origm60"],
  ["misc_reliant", 0.7, 12, "reliantkore;miscreliantkore;miscreliant"],
  ["aegs_reclaimer", 21.8, 47, "reclaimer;aegisreclaimer;aegsreclaimer"],
  ["banu_defender", 1.1, 1, "defender;banudefender"],
  ["misc_prospector", 0.9, 9, "prospector;miscprospector"],
  ["glsn_basher", 0.6, 5, "basher;greysbasher;glsnbasher"],
  ["cnou_mustang_gamma", 0.6, 12, "mustanggamma;comustanggamma;cnoumustanggamma"],
  ["cnou_mustang_alpha", 0.6, 12, "mustangalpha;comustangalpha;cnoumustang;cnoumustangalpha"],
  ["cnou_mustang_beta", 0.7, 12, "mustangbeta;comustangbeta;cnoumustangbeta"],
  ["cnou_mustang_delta", 0.6, 12, "mustangdelta;comustangdelta;cnoumustangdelta"],
  ["cnou_mustang_omega", 0.6, 12, "mustangomega;comustangomega;cnoumustangomega"],
  ["crus_starfighter_ion", 5.9, 24, "aresstarfighterion;crusaderaresstarfighterion;crusstarfighterion"],
  ["drak_vulture", 0.9, 9, "vulture;drakevulture;drakvulture"],
  ["anvl_gladiator", 1.1, 1, "gladiator;anvilgladiator;anvlgladiator"],
  ["crus_intrepid", 0.9, 8, "intrepid;crusaderintrepid;crusintrepid"],
  ["vncl_scythe", 0.9, 1, "scythe;vanduulscythe"],
  ["aegs_vanguard", 5.5, 24, "vanguardwarden;aegisvanguardwarden;aegsvanguard"],
  ["aegs_vanguard_harbinger", 5.5, 39, "vanguardharbinger;aegisvanguardharbinger;aegsvanguardharbinger"],
  ["aegs_vanguard_hoplite", 5.1, 24, "vanguardhoplite;aegisvanguardhoplite;aegsvanguardhoplite"],
  ["drak_caterpillar", 18.8, 49, "caterpillar;drakecaterpillar;drakcaterpillar"],
  ["anvl_valkyrie", 7.7, 30, "valkyrie;anvilvalkyrie;anvlvalkyrie"],
  ["espr_talon_shrike", 0.6, 4, "talonshrike;esperiatalonshrike;esprtalonshrike"],
  ["anvl_terrapin_medic", 1.4, 5, "terrapinmedic;anvilterrapinmedic;anvlterrapinmedic"],
  ["aegs_sabre_raven", 0.9, 4, "sabreraven;aegissabreraven;aegssabreraven"],
  ["aegs_sabre_firebird", 0.9, 4, "sabrefirebird;aegissabrefirebird;aegssabrefirebird"],
  ["aegs_sabre_peregrine", 0.9, 4, "sabreperegrine;aegissabreperegrine;aegssabreperegrine"],
  ["misc_razor_lx", 0.6, 11, "razorlx;mirairazorlx;miscrazorlx"],
  ["misc_razor_ex", 0.6, 11, "razorex;mirairazorex;miscrazorex"],
  ["anvl_carrack_expedition", 20.9, 47, "carrackexpedition;anvilcarrackexpedition;anvlcarrackexpedition"],
  ["aegs_idris_m", 31.5, 56, "idrism;aegisidrism;aegsidris;aegsidrism"],
  ["aegs_idris_p", 31.5, 56, "idrisp;aegisidrisp;aegsidrisp"],
  ["anvl_lightning_f8c", 0.9, 6, "f8clightning;anvilf8clightning;anvllightningf8c"],
  ["rsi_scorpius_stealth", 0.9, 14, "scorpiuswikelosneakspecial;rsiscorpiuswikelosneakspecial;rsiscorpiusstealth"],
  ["rsi_scorpius_antares", 0.9, 5, "scorpiusantares;rsiscorpiusantares"],
  ["misc_starlancer_tac", 8.6, 33, "starlancertac;miscstarlancertac"],
  ["misc_starlancer_max", 8.6, 33, "starlancermax;miscstarlancermax;miscstarlancer"],
  ["crus_starlifter_a2", 20.9, 49, "a2herculesstarlifter;crusadera2herculesstarlifter;crusstarlifter;crusstarliftera2"],
  ["crus_starlifter_m2", 20.9, 49, "m2herculesstarlifter;crusaderm2herculesstarlifter;crusstarlifterm2"],
  ["mrai_guardian_qi", 4.6, 24, "guardianqi;miraiguardianqi;mraiguardianqi"],
  ["mrai_guardian_mx", 4.6, 24, "guardianmx;miraiguardianmx;mraiguardianmx"],
  ["rsi_zeus_cl", 6.4, 28, "zeusmkiicl;rsizeusmkiicl;rsizeus;rsizeuscl"],
  ["drak_ironclad_assault", 20.9, 47, "ironcladassault;drakeironcladassault;drakironcladassault"],
  ["anvl_hornet_f7a_mk1", 0.9, 5, "f7ahornetmki;anvilf7ahornetmki;anvlhornetf7amk1"],
  ["anvl_hornet_f7a_mk2", 0.9, 5, "f7ahornetmkii;anvlhornetf7a;anvlhornetf7amk2"],
  ["anvl_hornet_f7cs_mk2", 0.9, 4, "f7cshornetghostmkii;anvilf7cshornetghostmkii;anvlhornetf7csmk2"],
  ["anvl_hornet_f7cr_mk2", 0.9, 5, "f7crhornettrackermkii;anvilf7crhornettrackermkii;anvlhornetf7crmk2"],
  ["anvl_hornet_f7c_mk2", 0.9, 5, "f7chornetmkii;anvilf7chornetmkii;anvlhornetf7cmk2"],
  ["anvl_hornet_f7cm_mk2", 0.9, 5, "f7cmsuperhornetmkii;anvilf7cmsuperhornetmkii;anvlhornetf7cmmk2"],
  ["espr_prowler_utility", 7.5, 29, "prowlerutility;esperiaprowlerutility;esprprowlerutility"],
  ["orig_600i_touring", 9.9, 30, "600itouring;origin600itouring;orig600itouring"],
  ["misc_reliant_mako", 0.7, 4, "reliantmako;miscreliantmako"],
  ["misc_reliant_sen", 0.8, 9, "reliantsen;miscreliantsen"],
  ["misc_reliant_tana", 0.7, 1, "relianttana;miscrelianttana"],
  ["crus_starfighter_inferno", 5.9, 24, "aresstarfighterinferno;crusaderaresstarfighterinferno;crusstarfighter;crusstarfighterinferno"],
  ["aegs_vanguard_sentinel", 5.5, 29, "vanguardsentinel;aegisvanguardsentinel;aegsvanguardsentinel"],
  ["aegs_sabre_raven_ex", 0.9, 1, "sabreravenex;aegissabreravenex;aegssabreravenex"]
 ];
 const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const byHull=new Map(),aliases=new Map(),history=new Map();
 for(const h of hulls){
  byHull.set(norm(h[0]),h);
  for(const key of h[3].split(';').map(norm).filter(Boolean))
   aliases.set(key,aliases.has(key)&&aliases.get(key)!==h?null:h)
 }
 // Q01. These are independent propulsion records, never inferred from artwork.
 // Columns: edition class, corresponding base class, tank SCU, stock drive, exact title.
 // See docs/QUANTUM-EDITIONS.md for provenance and the two unpowered snubs.
 const editions=[
  ["aegs_gladius_dunlevy", "aegs_gladius", 0.6, "Beacon", "Gladius Dunlevy"],
  ["aegs_idris_p_collector_military", "aegs_idris_p", 31.5, "Idris (TEMP)", "Idris-P Wikelo War Special"],
  ["aegs_reclaimer_teach", "aegs_reclaimer", 21.8, "Kama", "Reclaimer Teach's Special"],
  ["aegs_sabre_firebird_collector_milt", "aegs_sabre_firebird", 0.9, "VK-00", "Sabre Firebird Wikelo War Special"],
  ["aegs_sabre_peregrine_collector_competition", "aegs_sabre_peregrine", 0.9, "FoxFire", "Sabre Peregrine Wikelo Speedy Special"],
  ["aegs_tiburon_collector_military", "aegs_tiburon", 19, "Balandin", "Tiburon Wikelo War Special"],
  ["anvl_asgard_collector_military", "anvl_asgard", 7.7, "Yeager", "Asgard Wikelo War Special"],
  ["anvl_hornet_f7_mk2_collector_mod", "anvl_hornet_f7cm_mk2", 0.9, "VK-00", "F7 Hornet Mk Wikelo"],
  ["anvl_hornet_f7a_mk2_exec_military", "anvl_hornet_f7a_mk2", 0.9, "Colossus", "Hornet F7A Mk II PYAM Exec"],
  ["anvl_hornet_f7a_mk2_exec_stealth", "anvl_hornet_f7a_mk2", 0.9, "Colossus", "Hornet F7A Mk II PYAM Exec"],
  ["anvl_hornet_f7cm_mk2_heartseeker", "anvl_hornet_f7cm_mk2", 0.9, "Eos", "F7C-M Hornet Heartseeker Mk II"],
  ["anvl_lightning_f8c_collector_military", "anvl_lightning_f8c", 0.9, "Colossus", "F8C Lightning Wikelo War Special"],
  ["anvl_lightning_f8c_collector_stealth", "anvl_lightning_f8c", 0.9, "Colossus", "F8C Lightning Wikelo Sneak Special"],
  ["anvl_lightning_f8c_exec_military", "anvl_lightning_f8c", 0.9, "Colossus", "F8C Lightning PYAM Exec"],
  ["anvl_lightning_f8c_exec_stealth", "anvl_lightning_f8c", 0.9, "Colossus", "F8C Lightning PYAM Exec"],
  ["anvl_terrapin_medic_collector_medic", "anvl_terrapin_medic", 1.4, "Hyperion", "Terrapin Medic Wikelo Savior Special"],
  ["anvl_valkyrie_citizencon", "anvl_valkyrie", 7.7, "Odyssey", "Valkyrie Liberator"],
  ["argo_mole_btala", "argo_mole", 6.4, "Huracan", "MOLE Alliance"],
  ["argo_mole_teach", "argo_mole", 6.4, "Huracan", "MOLE Teach's Special"],
  ["argo_raft_collector_indust", "argo_raft", 7.2, "Huracan", "RAFT Wikelo Work Special"],
  ["cnou_mustang_alpha_citizencon2018", "cnou_mustang_alpha", 0.6, "Rush", "Mustang CitizenCon 2948 Edition"],
  ["cnou_nomad_teach", "cnou_nomad", 1.0, "Expedition", "Nomad Teach's Special"],
  ["crus_intrepid_collector_indust", "crus_intrepid", 0.9, "Atlas", "Intrepid Wikelo Work Special"],
  ["crus_spirit_c1_civilian", "crus_spirit_c1", 5.9, "Hemera", "C1 Spirit Wikelo Special"],
  ["crus_starfighter_inferno_collector_military", "crus_starfighter_inferno", 5.9, "Yeager", "Ares Star Fighter Inferno Wikelo War Special"],
  ["crus_starfighter_ion_collector_stealth", "crus_starfighter_ion", 5.9, "Bolt", "Ares Star Fighter Ion Wikelo Sneak Special"],
  ["crus_starlifter_a2_collector_military", "crus_starlifter_a2", 20.9, "Balandin", "A2 Hercules Starlifter Wikelo War Special"],
  ["drak_caterpillar_pirate", "drak_caterpillar", 18.8, "Pontes", "Caterpillar Pirate"],
  ["drak_clipper_collector_military", "drak_clipper", 1.0, "Siren", "Clipper Wikelo War Special"],
  ["drak_corsair_exec_military", "drak_corsair", 8.1, "Huracan", "Corsair PYAM Exec"],
  ["drak_corsair_exec_stealthindustrial", "drak_corsair", 8.1, "Huracan", "Corsair PYAM Exec"],
  ["drak_cutlass_black_exec_military", "drak_cutlass_black", 4.6, "Huracan", "Cutlass Black PYAM Exec"],
  ["drak_cutlass_black_exec_stealth", "drak_cutlass_black", 4.6, "Odyssey", "Cutlass Black PYAM Exec"],
  ["drak_golem_btala", "drak_golem", 1.0, "Colossus", "Golem Alliance"],
  ["drak_golem_collector_indust", "drak_golem", 1.0, "Goliath", "Golem Wikelo Work Special"],
  ["drak_golem_teach", "drak_golem", 1.0, "Atlas", "Golem Teach's Special"],
  ["drak_ironclad_assault_collector_military", "drak_ironclad_assault", 20.9, "Balandin", "Ironclad Assault Wikelo War Special"],
  ["drak_ironclad_collector_industrial", "drak_ironclad", 20.9, "Agni", "Ironclad Wikelo Work Special"],
  ["drak_vulture_teach", "drak_vulture", 0.9, "Goliath", "Vulture Teach's Special"],
  ["espr_prowler_utility_collector_indust", "espr_prowler_utility", 7.5, "Huracan", "Prowler Utility Wikelo Work Special"],
  ["gama_syulen_exec_military", "gama_syulen", 0.9, "Colossus", "Syulen PYAM Exec"],
  ["gama_syulen_exec_stealth", "gama_syulen", 0.9, "Colossus", "Syulen PYAM Exec"],
  ["krig_l21_wolf_collector_military", "krig_l21_wolf", 0.6, "VK-00", "L-21 Wolf Wikelo War Special"],
  ["krig_l21_wolf_collector_stealth", "krig_l21_wolf", 0.6, "Zephyr", "L-21 Wolf Wikelo Sneak Special"],
  ["krig_l22_alphawolf_collector_military", "krig_l22_alphawolf", 0.6, "VK-00", "L-22 Alpha Wolf Wikelo War Special"],
  ["misc_fortune_collector_industrial", "misc_fortune", 0.9, "Atlas", "Fortune Wikelo Special"],
  ["misc_fortune_teach", "misc_fortune", 0.9, "Goliath", "Fortune Teach's Special"],
  ["misc_prospector_btala", "misc_prospector", 0.9, "Colossus", "Prospector Alliance"],
  ["misc_prospector_collector_indust", "misc_prospector", 0.9, "Colossus", "Prospector Wikelo Work Special"],
  ["misc_starfarer_teach", "misc_starfarer", 19.0, "Kama", "Starfarer Teach's Special"],
  ["misc_starlancer_max_collector_indust", "misc_starlancer_max", 8.6, "Hemera", "Starlancer MAX Wikelo Work Special"],
  ["misc_starlancer_tac_collector_military", "misc_starlancer_tac", 8.6, "Yeager", "Starlancer TAC Wikelo War Special"],
  ["misc_starlite_collector_industrial", "misc_starlite", 1, "Colossus", "Starlite Wikelo Work Special"],
  ["mrai_guardian_military", "mrai_guardian", 4.6, "VK-00", "Guardian Wikelo War Special"],
  ["mrai_guardian_mx_collector_military", "mrai_guardian_mx", 4.6, "XL-1", "Guardian MX Wikelo War Special"],
  ["mrai_guardian_qi_collector_indust", "mrai_guardian_qi", 4.6, "SunFire", "Guardian QI Wikelo Special"],
  ["orig_m80_collector_stealth", "orig_m80", 4.6, "Bolt", "M80 Wikelo Sneak Special"],
  ["rsi_apollo_triage_collector_stealth", "rsi_apollo_triage", 9.4, "Bolt", "Apollo Triage Wikelo Sneak Special"],
  ["rsi_constellation_taurus_gs_military", "rsi_constellation_taurus_gs", 7.7, "XL-1", "Constellation Mk IV Taurus Wikelo War Special"],
  ["rsi_meteor_collector_military", "rsi_meteor", 0.9, "Siren", "Meteor PYAM Exec"],
  ["rsi_meteor_collector_stealth", "rsi_meteor", 0.9, "Zephyr", "Meteor Wikelo Sneak Special"],
  ["rsi_polaris_collector_military", "rsi_polaris", 21.6, "Erebos", "Polaris Wikelo Special"],
  ["rsi_zeus_cl_collector_indust", "rsi_zeus_cl", 6.4, "Hemera", "Zeus Mk II CL Wikelo Work Special"],
  ["rsi_zeus_es_collector_indust", "rsi_zeus_es", 6.7, "Hemera", "Zeus Mk II ES Wikelo Work Special"]
 ];
 const prefixes={
  aegs:['Aegis','Aegis Dynamics'],anvl:['Anvil','Anvil Aerospace'],argo:['Argo Astronautics'],
  cnou:['CO','Consolidated Outland'],crus:['Crusader','Crusader Industries'],
  drak:['Drake','Drake Interplanetary'],espr:['Esperia'],gama:['Gatac','Gatac Manufacture'],
  krig:['Kruger','Kruger Intergalactic'],misc:['Musashi Industrial and Starflight Concern'],
  mrai:['Mirai','MISC'],orig:['Origin','Origin Jumpworks'],rsi:['Roberts Space Industries']
 };
 const otherTitles={
  anvl_valkyrie_citizencon:['Valkyrie Liberator Edition'],
  drak_caterpillar_pirate:['Caterpillar Pirate Edition'],
  anvl_hornet_f7cm_mk2_heartseeker:['F7C-M Super Hornet Heartseeker Mk II','F7CM Heartseeker Mk II']
 };
 const editionNames=new Map();
 for(const [id,base,tank,drive,title] of editions){
  const parent=byHull.get(norm(base)),index=rows.findIndex(d=>d[0]===drive);
  if(!parent||index<0||!(tank>0)||byHull.has(norm(id)))throw Error('Invalid QT edition '+id);
  const profile=[id,tank,index],maker=id.split('_')[0];
  byHull.set(norm(id),profile);
  for(const label of [title,...(otherTitles[id]||[])]){
   for(const prefix of new Set(['',maker,...prefixes[maker]].map(norm))){
    const key=prefix+norm(label),prior=editionNames.get(key);
    if(!prior)editionNames.set(key,{parent,profile});
    else if(prior.profile!==profile){
     // PYAM pairs may share a title. A common stock configuration is safe
     // without a class ID, but learned drives must never cross between variants.
     const same=prior.parent===parent&&prior.profile?.[1]===tank&&prior.profile[2]===index;
     prior.profile=same?[null,tank,index]:null
    }
   }
  }
 }
 const noDrive=new Set(['drakpitbullcollectorstealth','krigp72archimedesemerald']);
 const classKey=value=>norm(value).replace(/^vehicle/,'');
 function lookup(m){
  const code=classKey(m.ship?.code);
  if(noDrive.has(code))return null;
  const direct=byHull.get(code),key=norm(m.ship?.name);
  const edition=editionNames.get(key);
  // An exact edition title may refine its own base class, never another class.
  if(edition&&(!direct||direct===edition.parent))return edition.profile;
  return direct||aliases.get(key)||byHull.get(classKey(key))
 }
 const models=rows.map(([name,size,v,a,b,e,rate],index)=>{
   const first=e/a,ramp=2*(v-e)/(a+b),time=first+ramp;
   function dist(t){
    const u=t-first;
    return u<=0?.5*a*t*t:e*first/2+e*u+a*u*u/2+(b-a)*u*u*u/(6*ramp)
   }
   const edge=dist(time);
   function seconds(d){
    if(d>=edge)return time+(d-edge)/v;
    if(d<=0)return 0;
    let lo=0,hi=time;
    for(let i=0;i<36;i++){
     const mid=(lo+hi)/2;
     if(dist(mid)<d)lo=mid;else hi=mid
    }
    return (lo+hi)/2
   }
   return {index,name,size,rate,edge,seconds}
 });
 function remembered(h,live){
  if(!live||!h[0])return;
  if(!history.has(h[0])){
   let d;
   try{const value=window.localStorage.getItem('meridian.qt.v1.'+h[0]);
    d=models.find(m=>m.name===value&&m.size===models[h[2]].size)}catch{}
   history.set(h[0],d)
  }
  return history.get(h[0])
 }
 function save(h,d){
  if(history.get(h[0])===d)return;
  history.set(h[0],d);
  try{window.localStorage.setItem('meridian.qt.v1.'+h[0],d.name)}catch{}
 }
 // Residuals compare elapsed time at identical distances and finite differences
 // over the same three positions. Tolerances are ranking weights, not probabilities.
 function score(model,total,points,eta){
  const duration=2*model.seconds(total/2);
  let errors=0,n=0,checks=0,acc=0,prior=null,prev=null;
  const zero={t:0,left:total,pred:0};
  prev=zero;
  for(const {t,left} of points){
   const pred=left>total/2?model.seconds(total-left):duration-model.seconds(left);
   errors+=((pred-t)/(.5+.01*t))**2;n++;
   if(t-prev.t<2||left>=prev.left)continue;
   const cur={t,left,pred};
   if(prior){
    function measure(k){
     const x=prev[k]-prior[k],y=cur[k]-prev[k];
     if(!(x>0&&y>0))return;
     const u=(prior.left-prev.left)/1000/x,v=(prev.left-left)/1000/y;
     return [2*(v-u)/(x+y),2*(u/x+v/y)/(x+y)]
    }
    const m=measure('pred'),real=measure('t');
    if(m&&real){acc+=((real[0]-m[0])/(50+.05*Math.abs(real[0])+.18*real[1]))**2;checks++}
   }
   prior=prev;prev=cur
  }
  if(eta>0){
   const left=points.at(-1).left;
   const remaining=left>total/2?duration-model.seconds(total-left):model.seconds(left);
   errors+=((remaining-eta)/(1+.01*eta))**2;n++
  }
  return Math.sqrt(errors/n+(checks?acc/checks:0))
 }
 function observe(r,m,now,h){
  const q=m.quantum,total=r.first,left=q.remainingM,t=(now-r.at)/1000;
  if(!h||!r.launched||r.replaced||!(total>0&&total<1e15&&left>0&&left<total)||r.detached)return;
  const f=r.fit??={last:-Infinity,left:Infinity,samples:[],durations:[],votes:0,misses:0};
  if(t-f.last<1||left>=f.left)return;
  f.last=t;f.left=left;
  if(q.etaSeconds>0&&q.etaSeconds<1e7){
   f.durations.push(t+q.etaSeconds);if(f.durations.length>5)f.durations.shift()
  }
  const times=f.durations.slice().sort((a,b)=>a-b),eta=times[times.length>>1]-t;
  if(t>=2&&f.samples.length&&left/total>.002){
   const points=f.samples.concat({t,left});
   const ranked=models.filter(d=>d.size===models[h[2]].size)
    .map(d=>({d,s:score(d,total,points,eta)})).sort((a,b)=>a.s-b.s);
   const [best,second]=ranked;
   const {d,s}=best;f.best=s;f.margin=second.s-s;
   if(s<=3)f.misses=0;
   if(s<1.5&&f.margin>Math.max(.08,.35*s)){
    f.votes=f.candidate===d?f.votes+1:1;f.candidate=d;
    if(f.votes>=(f.lock?5:3)&&f.lock!==d){
     f.lock=d;f.lockedAt=t;f.poor=false;
     if(m.source==='live'&&h[0])save(h,d)
    }
   }else{
    f.votes=0;
    if(s>3&&++f.misses>=3){f.lock=null;f.poor=true}
   }
  }
  if(!f.samples.length||t-f.samples.at(-1).t>=2.25){
   f.samples.push({t,left});if(f.samples.length>12)f.samples.splice(4,1)
  }
 }
 // Propulsion depends on the drive and distance, independently of the fuel gauge.
 function profile(m,r,h){
  const lock=r?.fit?.lock,saved=remembered(h,m.source==='live');
  const drive=lock||(!r?.fit?.poor&&saved)||models[h[2]];
  return {drive,from:lock?'matched':drive===saved?'history':'stock',
    edge:r?.first>0?Math.min(.5,drive.edge/r.first):null}
 }
 function estimate(m,r,h=lookup(m),p=h&&profile(m,r,h)){
  const level=m.resources?.qf??m.quantum?.fuel;
  if(!p||!Number.isFinite(level)||level<0||level>100)return null;
  const {drive,from,edge}=p,rate=100*drive.rate/h[1];
  const left=m.quantum?.remainingM;
  const burn=r&&Number.isFinite(left)&&left>=0&&left<1e15?left/1e9*rate:null;
  return {level,name:drive.name,from,edge,
    range:level/rate,burn,arrival:burn==null?null:Math.max(0,level-burn),low:burn>level+1e-7}
 }
 function update(m,r,now){
  const h=lookup(m);
  observe(r,m,now,h);
  const profileNow=h&&profile(m,r,h);
  const old=r.forecast,f=estimate(m,r,h,profileNow);
  if(f&&old&&old.name!==f.name&&f.burn!=null&&old.burn!=null){
   r.adjust={at:now,burn:old.burn,edge:old.edge}
  }
  if(f&&r.adjust&&now-r.adjust.at<500)f.adjust=r.adjust;
  r.forecast=f;
  const left=m.quantum?.remainingM;
  const edge=r.profileEdge=profileNow?.edge??null;
  if(!edge||!Number.isFinite(left)||left<0||left>r.first||left>=1e15)return;
  const progress=1-left/r.first;
  const phase=progress>=1-edge?2:progress>=edge?1:0;
  if(r.phase==null||phase>r.phase){
   r.lastPhase=r.phase;r.phase=phase;r.phaseAt=now
  }
 }
 return {models,estimate,update,lookup,observe}
})();
if(typeof module!=='undefined'&&module.exports)module.exports.QTDrive=QTDrive;
// Leave-seat continuation is advisory only. An ETA alone never creates a landing.
// A passenger cannot establish an arrival or trigger pilot alerts. Only a confirmed
// loss of the seat on a continuous stream may turn the last ETA into an estimate.
function crewJourney(prev,m,want,now){
 const q=m.quantum||{},x=m.context||{},ship=qtHull(m),system=m.nav?.system;
 if(m.life||m.vitals?.health<CFG.hp||x.game!=='IN_GAME'||x.motion==='EVA'||m.source==='offline'||
    !['foot','gunner','crew'].includes(want)||q.state&&q.state!=='TRAVELING')return null;
 const name=qtName(q.dest);
 if(prev&&(ship&&prev.ship!==ship||system&&prev.system&&prev.system!==system||
    name&&prev.name&&name!==prev.name||x.epoch!==prev.epoch))prev=null;
 if(want!=='foot'&&ship&&q.state==='TRAVELING'){
  const seconds=finite(q.etaSeconds)&&q.etaSeconds>0&&q.remainingM!==0?q.etaSeconds:null;
  const total=seconds==null?null:Math.max(prev?.total||0,seconds);
  return {ship,system:system||prev?.system,epoch:x.epoch,name,seen:now,born:prev?.born??now,
    total,due:seconds==null?null:now+1000*seconds,est:false}
 }
 if(!prev||!prev.due||prev.total<1||now>=prev.due||ship||m.flags?.hasVehicle||want!=='foot'||
    !['SEATED','ON_FOOT'].includes(x.motion)||!['UNSPECIFIED','NONE',undefined,''].includes(x.role))return null;
 if(prev.est)return prev;
 if(now-prev.seen>=CFG.stale)return null;
 return {...prev,est:true,cut:now}
}
function qtCabin(d,m,want,now,gap){
 const q=m.quantum||{},r=d.transit;
 if(gap||m.life||!['foot','crew','quantum'].includes(want)){d.cabin=null;return}
 let a=d.cabin;
 if(want==='quantum'){
  if(a&&!a.arrival&&qtHull(m)===a.hull&&(!q.dest||!a.name||q.dest===a.name)&&
     now<a.due+1500&&q.remainingM>0&&q.remainingM<=a.left&&q.etaSeconds<=(a.due-now)/1000+2){
   d.transit={...a.trip,detached:true,fit:a.trip.fit?.lock?{lock:a.trip.fit.lock}:null,pair:null}
  }
  d.cabin=null;return
 }
 if(!a&&d.home==='quantum'&&r&&r.eta>0&&now-r.etaAt<500&&r.remain>0){
  a=d.cabin={at:now,due:r.etaAt+r.eta*1000,name:r.dest,hull:r.hull,left:r.remain,trip:r,
    depart:qtPlace(d.page),total:r.first,system:d.page?.nav?.system}
 }
 if(!a)return;
 if(m.context?.motion==='EVA'||m.vitals?.health<40){d.cabin=null;return}
 if((qtHull(m)&&qtHull(m)!==a.hull)||a.system&&m.nav?.system&&a.system!==m.nav.system||
   now>(a.arrival?a.arrival.end:a.due+2500)){d.cabin=null;return}
 if(a.arrival)return;
 if(q.state==='TRAVELING'){
  if(q.dest&&a.name&&a.name!==q.dest){d.cabin=null;return}
  if(inside(q.etaSeconds,0,1e5)&&q.remainingM>0){
   a.left=q.remainingM;a.due=now+1000*q.etaSeconds;a.liveAt=now
  }
 }else if(q.state==='ALIGNING'||(qtStopped(q.state)&&now<a.due-1800&&(m.flags?.hasVehicle||q.state==='COOLDOWN'))){d.cabin=null;return}
 const place=qtPlace(m);
 if(now>=a.due-1500&&q.state!=='TRAVELING'&&place&&place!==a.depart&&a.name&&
   place.toLowerCase()===a.name.toLowerCase()){
  if(a.confirmed===place)a.arrival={kind:'arrival',target:a.name,start:now,end:now+3300};
  a.confirmed=place
 }else a.confirmed=null
}
