'use strict';
// Edge detection only on accepted packets. ms everywhere in this class.
// Every state belongs to a vehicle, never a global timer or keyboard hook.
class FlightSignals {
 constructor(){
  this.last=null;this.gear=null;this.deck=null;this.gearEvent=null;
  this.threat=null;this.chaff=null;this.volleys=[];this.boost=null;
  this.clearShield()
 }
 clearShield(){
  this.faces=[];this.hit=null;this.quad=null;this.rim=null;this.recent=-Infinity
 }
 shields(old,m,v,now,allow){
  const a=old?.defense?.faces,b=m.defense?.faces;
  const valid=h=>h&&h.flight.masterMode!=='NAV'&&h.flags.shieldPowered!==false;
  if(!valid(old)||!valid(m)||![1,2,4].includes(b?.length)||a?.length!==b.length||
    ![...a,...b].every(z=>Number.isFinite(z)&&z>=0&&z<=100)){
    this.clearShield();return
  }
  if(this.faces.length!==b.length)this.faces=a.map(n=>({was:n,time:-Infinity,sum:0,since:now,broken:false,regen:null}));
  if(now>=this.hit?.end)this.hit=null;
  if(now>=this.quad?.end)this.quad=null;
  let hit=-1,drop=0,broken=false;
  for(let i=0;i<b.length;i++){
    const f=this.faces[i],delta=a[i]-b[i];
    if(f.broken&&b[i]>0){
      f.broken=false;f.regen=now;f.full=null;
      if(this.rim?.index===i)this.rim={...this.rim,down:false,end:now+340}
    }
    if(f.regen!=null&&b[i]>=99.5)f.full??=now;
    if(f.full!=null&&now-f.full>1490){f.regen=null;f.full=null}
    if(now-f.since>320||delta<0){f.sum=0;f.since=now}
    if(delta<=0)continue;
    if(!f.sum)f.since=now;
    f.sum+=delta;
    const zero=b[i]===0;
    if(!zero&&f.sum+1e-6<CFG.drop)continue;
    f.was=Math.min(100,b[i]+f.sum);f.sum=0;f.time=now;f.broken=zero;f.regen=null;f.full=null;
    if((zero&&!broken)||(zero===broken&&f.was-b[i]>drop)){
      hit=i;drop=f.was-b[i];broken=zero
    }
  }
  const recent=this.faces.filter(z=>now-z.time<=1550).length;
  if(hit!==-1){
    const f=this.faces[hit],label=b.length===1?'ALL':['FRONT','REAR','LEFT','RIGHT'][hit];
    if(!this.rim?.down||broken)this.rim={index:hit,at:now,face:label,down:broken,end:now+1550};
    const fresh=now-this.recent>=1300;
    this.recent=now;
    if(allow&&b.length===4&&(recent>1||this.quad)){
      if(!this.quad){
        const prior=this.hit;
        this.quad={id:'quad',start:now,from:prior,fromMissile:!!this.threat&&this.threat.start<now};
        this.hit=null
      }
      this.quad.end=Math.max(this.quad.end||0,now+(broken?3150:2580))
    }else if(allow&&(fresh||this.hit||broken)){
      const e=this.hit||{id:'hit',start:now,end:now+(broken?2820:CFG.hit),startValues:a.slice(),pulses:[]};
      if(this.hit)e.end=Math.min(e.start+3200,Math.max(e.end,now+(broken?1820:1000)));
      if(e.index!==hit)e.pulses=[];
      Object.assign(e,{face:label,index:hit,prev:f.was,after:b[hit],before:Math.max(e.startValues[hit],f.was),
        broken,tick:now,pulses:[...e.pulses,now].slice(-3)});
      this.hit=e
    }
    if(this.rim&&this.hit)this.rim.end=this.hit.end+1210
  }
  if(this.hit){
    this.hit.broken=b[this.hit.index]===0;
    if(this.boost?.held)this.hit.compact??=this.hit.start===now?now-225:now
  }
  if(!allow){this.hit=this.quad=null;return}
  // An active warning owns its corner. Never cut it off on a page timeout.
  if(this.quad&&(this.boost?.held||this.threat&&this.threat.clear==null))this.quad.end=Math.max(this.quad.end,now+1350);
  if(this.quad&&this.boost?.full>=this.quad.start)this.quad.end=Math.max(this.quad.end,this.boost.full+2240);
  if(this.quad&&this.threat?.clear!=null)this.quad.end=Math.max(this.quad.end,this.threat.clear+1450)
 }
 missile(m,v,now){
   const incoming=v.alarms.includes('MISSILE');
   const unknown=m.context.missileKnown===false;

   if(incoming){
     if(!this.threat||this.threat.clear!=null){
       this.threat={from:this.hit,start:now,id:'missile',clear:null,end:Infinity};
       this.chaff=null;this.volleys=[]
     }
   }else if(!unknown&&this.threat&&this.threat.clear==null){
     this.threat.clear=now;this.threat.end=now+585
   }
   if(this.threat&&now>=this.threat.end){this.threat=null;this.volleys=[];this.chaff=null}
   return incoming
 }
 countermeasures(old,m,v,now){
   const incoming=this.missile(m,v,now);
   const pods=h=>h?.weapons?.countermeasures||[];
   const previous=pods(old),current=pods(m);
   const changed=previous.length!==current.length||current.some((x,i)=>x.type!==previous[i].type||
     (x.type==='DECOY'&&x.amount>previous[i].amount));
   const before=amountOf(old,'DECOY'),after=amountOf(m,'DECOY');
   this.volleys=this.volleys.filter(z=>now-z.at<1100);
   if(before==null||after==null||before<after||changed){
     this.volleys=[];this.chaff=null;return
   }
   if((incoming||this.threat?.clear===now)&&before>after){
    this.chaff={at:now,before,after};
    this.volleys.push(this.chaff);this.volleys=this.volleys.slice(-6)
   }
 }
 thrust(old,m,now){
   const n=m.resources?.boost,down=!!m.flight.boost?.engaged;
   const valid=Number.isFinite(n)&&n>=0&&n<=100;
   const z=this.boost??={held:false,start:-1e8,release:-1e8,empty:-1e8,low:-1e8,full:-1e8,fill:null,
      armed:false,value:n,regen:-1e8,from:0,last:now};
   if(down!==z.held){
     z.from=Math.max(this.height(z,now),EASE(0,246,now-z.full)*(1-EASE(1203,1523,now-z.full)));
     if(down){z.resumed=z.regen>=0&&z.regen>=z.release&&z.full<z.release;z.start=now;z.full=z.empty=z.low=z.regen=-1e8;z.fill=null}
     else z.release=now;
     z.held=down
   }
   if(!valid){
     z.armed=false;z.fill=null;z.value=null;z.full=z.empty=z.low=z.regen=-1e8;
     return
   }
   if(down){
     if(n<99.4)z.armed=true;
     if(n<=20.00001&&z.low<z.start)z.low=now;
     if(n>21)z.low=-1e8;
     if(n===0&&z.empty<z.start)z.empty=now;
     if(n>0)z.empty=-1e8;
   }else{
     if(n>z.value&&z.armed&&z.regen<z.release)z.regen=now;
     if(z.armed&&n>=99.5&&z.regen>=0&&z.regen>=z.release){
       z.fill??=now;
       if(now-z.fill>=250){z.full=now;z.armed=false;z.fill=null}
     }else z.fill=null
   }
   if(n<99.5)z.full=-1e8;
   z.value=n;z.last=now
 }
 height(z,now){
   const u=z.held?EASE(0,252,now-z.start):EASE(0,236,now-z.release);
   return z.from+(Number(z.held)-z.from)*u
 }
 gearAt(now){
   const g=this.gear;
   return !g?null:g.from+(g.to-g.from)*EASE(0,g.ms,now-g.at)
 }
 surfaceAt(now){
   const s=this.surface;
   return s?s.from+(Number(s.valid)-s.from)*EASE(0,235,now-s.at):0
 }
 wheels(old,m,v,now,free){
   const f=m.flight,land=v.dial==='park',state=m.context.gear;
   // Only the illustration retains its last pose. The numeric AGL always
   // uses the current instrument and the floor disappears without a return.
   const radar=land||Number.isFinite(f.radarAltitude)&&f.radarAltitude>=0&&f.radarAltitude<=1e9;
   if(radar)this.poseAGL=land?0:f.radarAltitude;
   if(radar!==this.surface?.valid){
     const from=this.surface?this.surfaceAt(now):Number(radar);
     this.surface={valid:radar,at:now,from}
   }
   const valid=['DEPLOYED','DEPLOYING','RETRACTING','RETRACTED'].includes(state);
   const before=this.gear;
   const nearApproach=Number.isFinite(f.radarAltitude)&&f.radarAltitude<=CFG.enterAGL&&
     (f.vsi<-.5||(!Number.isFinite(f.vsi)||f.vsi<=.5)&&Number.isFinite(f.speedMps)&&f.speedMps<=CFG.slow);
   if(this.gearEvent?.end<=now)this.gearEvent=null;
   if(this.deck?.end<=now)this.deck=null;
   if(valid&&state!==before?.state){
     const out=state==='DEPLOYED'||state==='DEPLOYING',moving=state.endsWith('ING');
     const goal=out?1:0,origin=this.gearAt(now)??(moving?1-goal:goal);
     const to=moving?(out?.943:.057):goal;
     const ms=moving?982:Math.max(165,Math.abs(to-origin)*873);
     this.gear={prev:before?.state,from:origin,to,at:now,state,ms};
     if(old&&free&&!land&&!this.deck&&!old.flags.landed&&before&&v.dial==='compass'&&(!out||!nearApproach)){
       if(this.gearEvent?.out===out&&now<this.gearEvent.end)this.gearEvent.end=Math.max(this.gearEvent.end,now+1300);
       else if(Math.abs(goal-origin)>.065)this.gearEvent={id:'gear',start:now,end:now+2540,out}
     }
   }
   if(!valid&&this.gear&&now-this.gear.at>2200)this.gear=null;
   if(!valid)this.gearEvent=null;
   const fly=old&&this.prevDial==='park'&&!land;
   const contact=old&&this.prevDial!=='park'&&land;
   const leaving=this.prevDial==='approach'&&v.dial==='compass';
   const approach=v.dial==='approach'&&this.deck?.id!=='approach';
   if(free&&(fly||v.launchHold&&!this.deck)){
     this.deck={id:'lift',start:fly?now:now-2265,end:v.launchHold?Infinity:now+3970,hold:!!v.launchHold};
     this.gearEvent=null
   }
   // Pause only the handoff to the flight dial. Every live number, gear strut
   // and clearance marker continues to read accepted frames while hovering.
   if(this.deck?.hold&&!v.launchHold&&free&&!land){
     if(approach)this.deck={id:'approach',start:now-1651,end:Infinity};
     else{
       const start=Math.max(this.deck.start,now-2265);
       this.deck={id:'lift',start,end:start+3970}
     }
   }
   if(contact&&free){this.deck={id:'land',start:now,end:now+2800};this.gearEvent=null}
   if(approach&&!land&&free&&this.deck?.id!=='lift'&&this.deck?.id!=='approach'){
     const carry=this.gearEvent;
     // Cancelling calibration reveals the current deck, not a new gear deployment.
     this.deck={id:'approach',start:this.prevDial==='calibration'?now-1651:now,end:Infinity,carry};this.gearEvent=null
   }
   if(leaving&&!land&&free&&this.deck?.id==='approach'){
     const go=Number.isFinite(f.vsi)&&f.vsi>.45;
     this.deck={id:go?'go':'depart',start:now,end:now+(go?2860:1710)};this.gearEvent=null
   }
   if(!free){this.gearEvent=this.deck=null}
   this.prevDial=v.dial
 }
 ingest(old,m,v,now,key,overlay){
   this.last=now;
   this.thrust(old,m,now);
   this.countermeasures(old,m,v,now);
   const safe=!overlay&&!v.notice&&!v.alarms.some(z=>/^(HP |HULL )/.test(z))&&
     !['health','hull','planet','ended','tunnel'].includes(key);
   this.shields(old,m,v,now,safe&&(v.dial==='compass'||v.dial==='approach'));
   const deckAllowed=v.dial==='approach'||['approach','go','depart'].includes(this.deck?.id)||!m.flight.boost?.engaged||!!m.flags.landed||!!old?.flags.landed||this.deck?.id==='lift';
   this.wheels(old,m,v,now,safe&&!this.threat&&!this.hit&&!this.quad&&deckAllowed&&v.dial!=='calibration');
 }
 layer(now){
   if(this.quad&&now<this.quad.end)return this.quad;
   if(this.threat&&now<this.threat.end)return this.threat;
   if(this.hit&&now<this.hit.end)return this.hit;
   if(this.deck&&now<this.deck.end)return this.deck;
   if(this.gearEvent&&now<this.gearEvent.end)return this.gearEvent;
   return null
 }
}
