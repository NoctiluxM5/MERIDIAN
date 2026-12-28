'use strict';
// Display state is advanced from accepted telemetry frames only. Wall-clock sampling below only
// advances existing animations. End times cannot be renewed by a long series of identical frames.
const EASE=(a,b,x)=>{let t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*t*(10+t*(6*t-15))};
const LIFE=(t,a,b,c,d)=>EASE(a,b,t)*(1-EASE(c,d,t));
const valid=Number.isFinite;
class Afterburner {
 constructor(){
   this.down=false;this.edge=-1e6;this.lastHot=-1e6;this.charge=-1e6;
   this.from={};this.low=false;this.fillAt=null;
   this.regenAt=-1e6;this.lastRise=-1e6;this.lastAmount=null;this.lastTick=-1e6;
 }
 sample(now){
   const e=now-this.edge,p=+this.down,r=now-this.charge;
   const lerp=(f,a,b,to=p)=>{let v=this.from[f]||0;return v+(to-v)*EASE(a,b,e)};
   const width=lerp('width',p?28:40,p?470:426);
   const ready=Math.min(1-width,Math.max(lerp('ready',p?28:0,p?470:350,0),LIFE(r,74,535,1055,1460)));
   const fan=Math.max(lerp('fan',p?0:70,p?385:565),LIFE(r,0,434,1160,1610),ready);
   const full=Math.max(lerp('full',0,155,0),LIFE(r,195,495,1040,1317));
   const thick=lerp('thick',p?0:86,p?290:480);
   const on=lerp('on',0,p?195:270);
   const regen=this.down?0:EASE(0,270,now-this.regenAt)*(1-EASE(130,530,now-this.lastRise));
   return {width,ready,full,thick,on,fan,regen,held:this.down,r:r*.001,down:this.edge*.001}
 }
 change(held,now){
   if(held===this.down)return;
   this.from=this.sample(now);this.edge=now;this.down=held;
   if(held){this.charge=-1e6;this.fillAt=null;this.lastRise=-1e6}
 }
 ingest(m,now){
   const f=m.flight?.boost,amount=m.resources?.boost;
   if(now-this.lastTick>500&&this.lastTick>0)Object.assign(this,new Afterburner());
   this.lastTick=now;
   const held=!!f?.engaged;
   if(held)this.lastHot=now;
   this.change(held||this.down&&now-this.lastHot<75,now);
   if(!valid(amount)){
     this.lastAmount=null;this.fillAt=null;this.low=false;this.charge=-1e6;this.lastRise=-1e6;
     return
   }
   if((this.down||this.edge>=0&&now-this.edge<500)&&amount<99.4)this.low=true;
   if(!this.down&&this.lastAmount!=null&&amount>this.lastAmount+.0001){
     if(now-this.lastRise>510)this.regenAt=now;
     this.lastRise=now;
     if(this.lastAmount<=98&&now-this.edge<25000&&this.edge>=0)this.low=true
   }
   if(!this.down&&this.low&&amount>=99.5){
     this.fillAt??=now;
     if(now-this.fillAt>=250&&now-this.edge>=370){
       this.low=false;this.charge=now;this.lastRise=-1e6;this.fillAt=null;
     }
   }else this.fillAt=null;
   if(amount<98)this.charge=-1e6;
   this.lastAmount=amount
 }
}
class Motion {
 constructor(){
   const Router=typeof AutoDirector!=='undefined'?AutoDirector:require('./director.js').AutoDirector;
   const Adaptive=typeof AdaptivePilot!=='undefined'?AdaptivePilot:
     typeof require==='function'?require('./adaptive.js').AdaptivePilot:null;
   this.adaptive=Adaptive?new Adaptive():null;
   this.brief=new Briefing();
   this.horizon=typeof HorizonTrack!=="undefined"?new HorizonTrack():null;
   this.router=new Router();this.cues=new Events();this.started=-1e6;this.previous=null;this.active=null;this.dur=1;
   this.prevView=null;this.prevModel=null;this.last=0;this.beats=0;this.demoVisits=0;this.lastBoardId=null;
   this.clear()
 }
 clear(){
   this.presented=this.previous=null;
   this.adaptive?.reset();
   this.flash=null;this.blocked=0;this.armTime=null;this.overlay=null;
   this.thermals=[];this.envCooldown=0;this.tempCooldown=0;this.pressureSince=null;this.lowAir=false;this.previousBreathable=null;
   this.boarded=false;this.shipAt=-1e6;this.shipSeen=-1e6;this.offSince=null;
   this.thrust=new Afterburner();this.recentG=[];this.g=null;this.gAt=0;
   this.weaponKey='';this.nextGroup=null;this.swapAt=0;this.lastWeapon=-1e6;
 }
 offer(key,now,duration,urgent=false){
   if(!urgent&&(now<this.blocked||this.flash||this.overlay))return;
   this.flash={key,start:now,end:now+duration};this.blocked=now+duration+2400;
   if(urgent)this.overlay=null
 }
 flight(m,v,now){
   this.thrust.ingest(m,now);
   const a=m.flight?.gForce;
   if(valid(a)){
     if(now-this.gAt>500){this.g=null;this.recentG=[]}
     this.recentG.push(a);if(this.recentG.length>5)this.recentG.shift();
     const arr=[...this.recentG].sort((x,y)=>x-y);
     const median=arr[Math.floor((arr.length-1)/2)];
     this.g=this.g==null?median:this.g+(median-this.g)*(1-Math.exp(-(now-this.gAt)/240));
     this.gAt=now
   }else {this.g=null;this.recentG=[]}
   // The channel may stay in COMBAT for an entire flight. Only changing the preset is an event.
   const w=m.weapons;
   const group=w&&w.available!==false&&w.list?.length?(valid(w.groupIndex)?'i'+w.groupIndex:(w.preset||'')):'';
   if(!group||!this.weaponKey||group===this.weaponKey){
     this.weaponKey=group;this.nextGroup=null;return;
   }
   if(this.nextGroup!==group){this.nextGroup=group;this.swapAt=now;return}
   if(now-this.swapAt<180)return;
   this.weaponKey=group;this.nextGroup=null;
   if(v.dial==='compass'&&!this.thrust.down&&m.flight.masterMode!=='NAV'&&!v.arrivalBlocked&&!v.proxBand&&!this.cues.ann?.major&&!this.cues.instrument.layer(now)&&
     !v.notice&&now-this.lastWeapon>5500&&!this.overlay&&now-this.shipAt>3300){
      this.offer('weapons',now,1430);
      if(this.flash?.key==='weapons')this.lastWeapon=now
   }
 }
 boarding(m,v,now){
   const seat=['pilot','gunner','crew'].includes(v.home)&&m.flags?.hasVehicle;
   if(v.home==='quantum'){this.boarded=true;this.overlay=null;return}
   if(!seat){
     this.offSince??=now;
     if(now-this.offSince>1500){this.boarded=false;this.shipSeen=-1e6}
     if(this.overlay?.kind==='welcome')this.overlay=null;
     return
   }
   const ticket=m.boarding;
   // The host has already debounced a real exit. A display may have missed
   // the last frames on foot while the new pilot page was stabilising.
   if(this.offSince!=null&&ticket?.edition&&ticket.id!==this.lastBoardId&&ticket.age<=2200){
     this.boarded=false;this.shipSeen=-1e6
   }
   this.offSince=null;
   if(this.shipSeen<0)this.shipSeen=now;
   if(this.boarded)return;
   // Ignore a reconnect at speed and wait briefly for an actual vehicle name.
   if(now-this.shipSeen>2200||m.flight?.boost?.engaged||v.dial==='approach'||v.dial==='calibration'||
      !m.flags?.landed&&Math.abs(m.flight?.speedMps||0)>45){
     this.boarded=true;return
   }
   const ship=typeof Fleet!=='undefined'?Fleet.lookup(m.ship):null;
   const exclusive=BoardingStyles.special(ship);
   const name=ship?.displayName||m.ship?.name?.trim()||ship?.model||'';
   if(!name)return;
   this.boarded=true;
   // With a new host-confirmed Executive visit, avoid imposing a second
   // 7.5-second cooldown. Keep the usual reconnect and alert protections.
   if(now-this.shipAt<7500&&!(exclusive&&ticket?.edition))return;
   if(v.proxBand||v.alarms.some(z=>/^(MISSILE|HP |HULL )/.test(z)))return;
   if(ticket&&(this.lastBoardId===ticket.id||ticket.age>2200))return;
   if(ticket)this.lastBoardId=ticket.id;
   const demoIndex=!ticket&&m.source==='demo'?this.demoVisits++:null;
   const style=BoardingStyles.resolve(ship,ticket,demoIndex);
   const length=ship?Math.round(2640+760*cl((ship.span-440)/440)):[...name].length>15?3160:2830;
   const start=ship&&ticket?now-Math.max(0,ticket.age-CFG.stable):now;
   this.shipAt=now;
   this.overlay={kind:'welcome',start,end:start+length,name,maker:m.ship.manufacturer||'',ship,style}
 }
 environment(m,v,now){
   const a=m.vitals||{},p=a.pressure,T=a.envTemp;
   const eligible=['foot','eva'].includes(v.home);
   if(!eligible){
     this.thermals=[];this.lowAir=false;this.pressureSince=null;this.previousBreathable=null;
     if(this.overlay?.kind!=='welcome')this.overlay=null;
     return
   }
   if(valid(p)&&p>=.95){this.lowAir=false;this.pressureSince=null}
   if(valid(p)&&p<.80){this.pressureSince??=now}
   else this.pressureSince=null;
   const low=this.pressureSince!==null&&now-this.pressureSince>=100;
   const unbreathable=a.breathable===false&&this.previousBreathable===true;
   if(a.breathable!=null)this.previousBreathable=a.breathable;
   const urgent=v.alarms.some(x=>/^(HP |O2 )/.test(x))||v.notice?.id==='health';
   if(urgent){this.overlay=null;this.thermals=[]}
   if(this.overlay?.kind==='thermal'&&!valid(T))this.overlay=null;
   if(this.overlay?.kind==='pressure'&&valid(p)&&p>=.95&&a.breathable!==false)this.overlay=null;
   const lowEdge=low&&!this.lowAir;
   if(low)this.lowAir=true;
   if((lowEdge||unbreathable)&&!urgent&&now>=this.envCooldown){
     this.flash=null;
     this.overlay={kind:'pressure',start:now,end:now+2460,unsafe:!low&&!(p<.8)};
     this.envCooldown=now+9500;this.tempCooldown=Math.max(this.tempCooldown,now+4200);this.thermals=[]
   }
   if(!valid(T)||urgent||this.overlay?.kind==='pressure'||this.pressureSince!=null&& !this.lowAir){
     this.thermals=[];return
   }
   const history=this.thermals;
   while(history.length&&now-history[0].at>2400)history.shift();
   const from=history[0];
   if(from&&Math.abs(T-from.T)>=20&&now>=this.tempCooldown&&!this.overlay&&!this.flash&&now>=this.blocked){
     this.overlay={kind:'thermal',start:now,end:now+2350,from:from.T,hot:T>from.T};
     this.tempCooldown=now+9800;history.length=0
   }
   if(!history.length||now-history[history.length-1].at>=48)history.push({at:now,T})
 }
 // Keep the last *displayed* layout across the router's confirmation window.
 // Never delay a real page change to finish a decorative transition.
 handoff(key,v,now){
   const frame=this.presented,s=frame?.current;
   if(!s||s.key!==this.active||now-frame.time>250||now<frame.time||
     s.v.stale||s.v.proxBand||s.v.alarms.length||s.overlay||s.extra.layer||
     s.brief.risk||s.brief.life||s.brief.fc?.threat||s.extra.ann?.major)return;
   const code=m=>m?.ship?.code||m?.ship?.name;
   if(v.home!=='foot'&&(!code(v.model)||code(v.model)!==code(s.v.model)))return;
   let transfer;
   if(key==='tunnel'&&s.key==='flight'&&s.v.dial==='compass'&&!s.horizon&&
       s.adaptive&&['DEEP','ALT','LOW'].includes(s.adaptive.mode)){
     const eta=v.model.quantum?.etaSeconds;
     const settled=s.adaptive.mode==='DEEP'&&frame.time-s.brief.modeAt>=1340;
     transfer=Number.isFinite(eta)&&eta<2.2?'direct':settled?'load':'blend'
   }
   if(v.home==='foot'&&key==='pulse'&&(s.horizon?.kind==='interrupt'||
      (!s.horizon&&s.key==='flight'&&s.adaptive&&s.v.dial==='compass')))transfer='pulse';
   if(s.brief.gun&&(key==='flight'&&v.home==='pilot'&&v.dial==='compass'||v.home==='foot'&&key==='pulse')){
     const ready=s.brief.gun.interrupted||frame.time-s.brief.gun.entered>=3540;
     transfer=ready?'fire':'blend'
   }
   if(!transfer)return;
   return {...s,transfer,frozen:frame.time,brief:s.brief.fc?{...s.brief,fc:{...s.brief.fc}}:s.brief}
 }
 step(m,now){
   const b=this.router;
   const age=now-b.last,seat=b.page,prior=this.lastPacket;
   const switched=m?.context?.session!=null&&prior?.context?.session!=null&&
      m.context.session!==prior.context.session;
   // Legacy recordings may carry a new epoch on an identical packet. Do not
   // refresh the link or reset the page before the next distinct sequence.
   // A real reconnect or shard change has its own session counter.
   if(!switched&&m?.source==='live'&&m.context?.game==='IN_GAME'&&
      prior?.context?.game==='IN_GAME'&&b.seq!=null&&(m.frameSeq??m.timestamp)===b.seq)m=null;
   const short=m&&!switched&&age>=CFG.stale&&age<CFG.gunHold&&m.context?.game==='IN_GAME';
   // The same on-foot position may still be awaiting its second distinct
   // sample. Keep only the layout, never stale alarms, life events or ETA.
   const foot=short&&prior?.context?.motion==='ON_FOOT'&&m.context.motion==='ON_FOOT'&&
      (b.home==='foot'||b.home==='standby'&&b.candidate?.id==='foot')&&
      prior.context.role===m.context.role&&!prior.context.menuOpen&&!m.context.menuOpen&&
      prior.nav?.system===m.nav?.system&&!prior.life&&!m.life;
   const resume=short&&b.home==='gunner'&&this.brief.gun&&
      b.desired(m)==='gunner'&&qtHull(m)&&qtHull(m)===qtHull(seat)&&
      m.context.motion===seat.context.motion&&m.context.role===seat.context.role&&
      m.context.op===seat.context.op&&m.context.turret===seat.context.turret&&
      m.nav?.system===seat.nav?.system&&!m.life&&!seat.life;
   if(m&&(switched||m.context?.epoch!=null&&this.epoch!==m.context.epoch)){
     if(this.epoch!=null||switched){b.reset();this.clear();this.cues.reset();this.brief.reset()}
     if(foot||resume){b.last=now-age;b.home=foot?'foot':'gunner';b.since=now}
     this.epoch=m.context.epoch;
   }
   const last=b.last,seq=b.seq;b.ingest(m,now);
   const incoming=!!m&&b.last===now&&(last!==now||seq!==b.seq);
   if(!m&&b.last===-Infinity){this.lastPacket=null;this.brief.reset()}
   if(incoming){this.lastPacket=m;this.brief.ingest(m,now)}
   // A candidate can bounce back within 300 ms. Keep the last accepted
   // instrument during that window. AdaptivePilot itself expires at 500 ms.
   if(incoming&&b.candidate)this.brief.contract.cue=this.brief.contract.finish=null;
   const accepted=incoming&&b.page===m;
   const v=b.view(now),model=v.model,prev=this.prevView,old=this.prevModel;
   // Advisory state only. Decide from the original model before sample() restores the last heading.
   if(v.stale||v.home!=='pilot')this.adaptive?.reset();
   else this.adaptive?.step(model,now,accepted);
   this.beats+=Math.max(0,Math.min(.15,(now-this.last)*.001))*(model?.vitals?.heartRate??0)/60;this.last=now;
   if(now>=this.overlay?.end)this.overlay=null;
   if(now>=this.flash?.end||prev?.home!==v.home)this.flash=null;
   if(v.home==='standby'||v.stale){
     // A brief link hold must not re-arm the welcome or environmental page.
     if(v.home==='standby'&&prev?.home!=='standby')this.clear();
     if(v.stale&&!prev?.stale){
       this.overlay=null;this.flash=null;this.thermals=[];this.pressureSince=null;
       this.thrust=new Afterburner();this.nextGroup=null;this.weaponKey=''
     }
   }else if(accepted){
     if(v.home==='pilot')this.flight(model,v,now);
     else if(prev?.home==='pilot'){this.thrust=new Afterburner();this.g=null;this.recentG=[];this.weaponKey='';this.nextGroup=null}
     if(v.home==='gunner'){this.boarded=true;this.overlay=null}
     else this.boarding(model,v,now);
     this.environment(model,v,now)
   }
   let key='clock',n=v.notice;
   const missile=v.alarms.includes('MISSILE');
   if(v.home!=='pilot'||v.dial!=='calibration')this.armTime=null;
   if(v.home==='quantum'){key='tunnel';this.flash=null;this.overlay=null}
   else if(v.home==='eva')key='eva';
   else if(v.home==='crew')key=now-v.since>=2000?'systems':'pulse';
   else if(v.home==='gunner')key='weapons';
   else if(v.home==='surface')key='road';
   else if(v.home==='foot'){
     key=model.context.menuOpen&&model.telemetry?.fps?'diagnostics':'pulse';
   }else if(v.home==='pilot'){
     if(v.dial==='calibration')this.armTime??=now;
     const signal=model.quantum;
     const named=!!signal?.dest&&!/^NO (JUMP|TARGET)/i.test(signal.dest);
     const tracking=named&&(signal.state==='ALIGNING'||signal.spool>=.995&&signal.calibration>=.995);
     const keepPrep=v.dial==='calibration'&&!v.arrivalBlocked&&!v.proxBand&&
       (tracking||now-this.armTime<(signal?.state==='ALIGNING'?6200:signal?.calibration>=.995&&signal?.spool>=.995?7400:5200));
     key=v.dial==='park'?'park':v.dial==='approach'?'landing':keepPrep?'align':'flight';

     if(this.overlay?.kind==='welcome'&&(model.flight.boost.engaged||key==='align'||key==='landing'))this.overlay=null
   }
   const base=key;
   if(v.home!=='quantum'&&v.home!=='standby'&&!v.stale){
     if(!missile&&model.defense?.hull<30&&old?.defense?.hull>=30&&model.flags.hasVehicle)this.offer('hull',now,1450,true);
     const id=this.flash?.key;
     if(id==='missile'&&!missile||id==='hull'&&model.defense.hull>35||id==='contact'&&base!=='park'||
        id==='mission'&&(base!=='pulse'||v.alarms.length)||id==='weapons'&&(base!=='flight'||v.arrivalBlocked||v.proxBand||this.thrust.down))this.flash=null;
     if(n){this.flash=null;this.overlay=null}
     if(this.overlay?.kind==='welcome'&&old?.flags.landed&&!model.flags.landed)this.overlay=null;
     if(this.overlay&&(v.proxBand||v.alarms.some(z=>/^(MISSILE|HP |O2 |HULL )/.test(z))))this.overlay=null;
     const event=n?{key:n.id,end:n.end}:this.flash;
     if(event&&now<event.end-300)key=event.key
   }
   if(this.adaptive?.current?.risk||model?.life){this.overlay=null;this.flash=null;this.cues.page=null;this.cues.tank=null}
   // An incoming shield hit must reach the existing impact handler on
   // this same packet, even if the welcome has not finished peeling away.
   if(accepted&&this.overlay?.ship&&v.home==='pilot'&&prev?.home==='pilot'&&
       model.flags.shieldPowered!==false&&model.flight.masterMode!=='NAV'){
     const front=old?.defense?.faces,face=model.defense?.faces;
     if(front&&face&&front.length===face.length&&face.some((n,i)=>{
       const delta=front[i]-n,state=this.cues.instrument.faces[i];
       const partial=state&&now-state.since<=320?state.sum:0;
       return Number.isFinite(n)&&Number.isFinite(front[i])&&delta>0&&(n===0||delta+partial+1e-6>=CFG.drop)
     }))this.overlay=null
   }
   const changingSeat=incoming&&b.candidate?.watchMissile;
   this.cues.observe(v,now,accepted,key,this.overlay,changingSeat?m:null);
   if(this.adaptive?.current?.risk){
     this.cues.clutch=null;
     const ctl=this.cues.instrument;
     if(ctl.deck?.id!=='approach')ctl.deck=null;
     ctl.gearEvent=null;this.cues.page=this.cues.tank=null
   }
   if(accepted)this.brief.route(model,v,now,this.adaptive?.current,this.cues,this.overlay,key);
   if(accepted&&resume&&this.brief.gun)this.brief.gun.interrupted=true;
   if((this.cues.page||this.cues.instrument.layer(now))&&this.flash?.key==='weapons'){this.flash=null;key=base}
   if(this.adaptive?.current&&(v.alarms.length||this.cues.instrument.layer(now)))this.adaptive.still=null;
   this.horizon?.step(v,now,accepted,key,this);
   // The split tunnel is a single overlay on the live instrument. When it
   // finishes or is preempted there is no legacy "ended" layer to unwind.
   if(key==='ended'&&n?.interruption)key=base;
   if(accepted&&key==='flight'&&this.active==='flight'&&!v.stale&&!v.alarms.length&&!this.overlay&&prev&&!prev.stale&&old){
     const label=m=>[m.flight.masterMode,m.flight.ifcs?.coupled,m.flight.ifcs?.cruise,m.context.gear].join('|');
     if(label(model)!==label(old)){
       const prior=this.header;
       this.header={start:now,v:prev,boost:this.lastThrust,coupled:old.flight.ifcs?.coupled,
        offset:prior?1-EASE(0,215,now-prior.start):0}
     }
   }else if(key!=='flight'||v.stale||v.alarms.length||this.overlay)this.header=null;
   if(key!==this.active){
     const exiting=key===base&&['planet','ended','health','hit','mission','hull','contact','missile','weapons'].includes(this.active);
     let duration=exiting?300:key==='planet'?570:key==='hit'?265:key==='health'?288:key==='tunnel'?720:key!==base?362:704;
     if(v.stale||key==='clock')duration=360;
     this.previous=this.active&&prev?{key:this.active,v:prev,at:this.started,beats:this.beats,boost:this.lastThrust,g:this.lastG}:null;
     const prior=this.handoff(key,v,now);
     const face=this.presented;
     if(key==='align'&&this.active==='flight'&&face?.current.key==='flight'&&
        face.current.adaptive&&!face.current.overlay&&!face.current.extra.layer&&
        !face.current.horizon&&!face.current.brief.risk&&now-face.time<250){
       this.previous={...face.current,alignSource:face.time}
     }
     // Retain the actual instrument, including its gear pose, for the short handoff.
     const deck=id=>['approach','lift','gear','go','depart'].includes(id);
     if(face&&now-face.time<250&&face.current.v.home==='pilot'&&v.home==='pilot'&&
        !face.current.overlay&&!face.current.horizon&&!face.current.v.stale&&
        (key==='align'&&deck(face.current.extra.layer?.id)||
         this.active==='align'&&deck(this.cues.instrument.layer(now)?.id))){
       this.previous={...face.current,deckSource:face.time};duration=350
     }
     if(prior){
       this.previous=prior;
       duration={load:1140,direct:210,blend:395,pulse:820,fire:840}[prior.transfer]
     }
     this.presented=null;
     this.started=now;this.active=key;this.dur=duration
   }
   if(this.previous?.transfer){
     const ctl=this.cues.instrument,layer=ctl.layer(now),prior=this.previous;
     // A real hit can arrive part way through a seat change. Pass the ring
     // phase, never the previous seat's readings, into the live shield layer.
     if(layer?.id==='quad'&&layer.start===now&&prior.transfer==='fire'&&
        key==='flight'&&!layer.from&&!layer.fromMissile&&!v.stale){
       layer.seatPhase=Math.min(1,Math.max(0,(now-this.started)/this.dur))
     }
     if(v.stale||v.arrivalBlocked||v.proxBand||v.alarms.length||this.overlay||layer||this.cues.ann?.major||
        prior.transfer==='load'&&Number.isFinite(model?.quantum?.etaSeconds)&&model.quantum.etaSeconds<=1.25||
        model?.life||this.adaptive?.current?.risk||ctl.threat||this.horizon?.active||
        v.home!=='foot'&&(model?.ship?.code||model?.ship?.name)!==
         (prior.v.model.ship?.code||prior.v.model.ship?.name))this.previous=null
   }
   if(accepted&&old?.flags?.hasVehicle&&model?.flags?.hasVehicle&&qtHull(old)!==qtHull(model)){
     this.previous=null;this.presented=null;this.header=null
   }
   this.prevView=v;this.prevModel=model;this.lastThrust=this.thrust.sample(now);this.lastG=this.g;
   if(now-this.started>=this.dur)this.previous=null
 }
 sample(now){
   const v=this.router.view(now);
   const current={key:this.active,v,at:this.started,beats:this.beats+(now-this.last)*.001*(v.model?.vitals?.heartRate||0)/60,
      g:this.g,boost:this.thrust.sample(now),overlay:this.overlay&&now<this.overlay.end&&!v.stale?this.overlay:null};
   const extra=this.cues.sample(now,v,current.boost);
   if(this.header&&now>=this.header.start&&now-this.header.start<215)current.header={...this.header,time:now/1000};current.extra=extra;current.boost=extra.boost;
   current.adaptive=v.home==='pilot'&&!v.stale&&this.adaptive&&now-this.adaptive.last<500 ?
     this.adaptive.current:null;
   if(v.model&&!valid(v.model.flight.heading)&&valid(extra.lastHeading))
     current.v={...v,model:{...v.model,flight:{...v.model.flight,heading:extra.lastHeading}}};
   current.brief=this.brief.sample(current,now,this.adaptive,this.cues.instrument);
   current.horizon=this.horizon?.read(current,now);
   const arrived=v.cabin?.arrival;
   if(arrived&&arrived.end>now&&!current.horizon&&!v.stale&&!v.alarms.length&&!current.overlay&&!current.brief?.life&&!current.brief?.risk)current.horizon=arrived;
   if(!this.previous&&!current.v.stale&&current.v.model)this.presented={current,time:now};
   return {current,old:this.previous,p:this.previous?Math.min(1,Math.max(0,(now-this.started)/this.dur)):1}
 }
}
if(typeof module!=='undefined'&&module.exports)module.exports={Motion,Afterburner};
