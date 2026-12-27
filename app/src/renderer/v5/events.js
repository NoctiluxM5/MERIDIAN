'use strict';
// Accepted telemetry edges only. All times in this file are monotonic milliseconds.
const FUEL_STEPS=Object.freeze([75,50,25]);
class FuelSteps {
 constructor(){this.reset()}
 reset(){this.seeded=false;this.last=null;this.armed=new Set();this.above=new Map()}
 observe(p,ms){
   if(!Number.isFinite(p)||p<0||p>100){this.last=null;this.above.clear();return null}
   if(this.last===null){
     if(!this.seeded){for(const h of FUEL_STEPS)if(p>h)this.armed.add(h);this.seeded=true}
     for(const h of FUEL_STEPS)if(p<=h)this.armed.delete(h);
     this.last=p;return null
   }
   let crossed=null;
   for(const h of FUEL_STEPS){
     if(!this.armed.has(h)){
       if(p>=h+2){if(!this.above.has(h))this.above.set(h,ms);
         if(ms-this.above.get(h)>=500)this.armed.add(h)
       }else this.above.delete(h);
     }
     if(this.armed.has(h)&&this.last>h&&p<=h){
       this.armed.delete(h);this.above.delete(h);crossed=h
     }
   }
   this.last=p;
   return crossed // a dropped packet can cross two steps; announce only the lowest
 }
}
function amountOf(m,kind){
 const items=(m?.weapons?.countermeasures||[]).filter(x=>x.type===kind);
 return items.length&&items.every(x=>Number.isFinite(x.amount)&&x.amount>=0)
  ?items.reduce((total,x)=>total+x.amount,0):null
}
const systemNames={PWR:'POWER',THR:'THRUSTER',SHLD:'SHIELD',COOL:'COOLING',QDRV:'QUANTUM DRIVE',WPN:'WEAPONS',RADR:'RADAR'};
const vehicleKey=m=>[m?.ship?.manufacturer,m?.ship?.name,m?.context?.kind].join('|');
class Events {
 constructor(){this.reset()}
 reset(){
   this.instrument=new FlightSignals();this.page=null;this.rim=null;this.lastBurn=-Infinity;this.home=null;this.hitLast=-Infinity;
   this.coupled=null;this.coupledAt=-Infinity;this.mode=null;this.shiftAt=-Infinity;this.clutch=null;
   this.emptyAt=-Infinity;this.limitAt=-Infinity;this.limit=false;this.boostSession=false;
   this.qFuel=null;this.tanks={h2:new FuelSteps(),qf:new FuelSteps()};this.tank=null;
   this.reserveAfter=-Infinity;this.flightSince=null;this.cooldown=null;
   this.ann=null;this.lastMsg='';this.chaff=null;this.lastShot=-Infinity;
   this.altEdge=-Infinity;this.lastHeading=null;this.lastLift=-Infinity;
   this.restore=-Infinity;this.staleAt=null;this.old=null;this.lastMS=-Infinity;this.own=null;
   this.o2At=-Infinity;this.o2Clear=-Infinity;this.lowO2=false;this.lastThreat=-Infinity;
   this.touchAt=null;this.jetCandidate=undefined
 }
 begin(id,now,duration,data={}){
   this.page={id,start:now,end:now+duration,...data};return this.page
 }
 oxygen(m,now){
   const low=Number.isFinite(m.vitals?.oxygen)&&m.vitals.oxygen<90;
   if(low&&!this.lowO2){this.o2At=now;this.lowO2=true}
   if(this.lowO2&&(!Number.isFinite(m.vitals?.oxygen)||m.vitals.oxygen>=92)){
     this.o2Clear=now;this.lowO2=false
   }
 }
 faults(v,m,now){
   if(this.ann?.until!=null&&now>=this.ann.until)this.ann=null;
   const keys=v.alarms.filter(z=>Object.hasOwn(systemNames,z));
   const high=keys.filter(z=>/^MAJOR/.test(m.context.lamps?.[z.toLowerCase()]));
   const chosen=high.length?high:keys;
   const id=chosen.length?[high.length>0,...chosen].join('/'):'';
   if(id!==this.lastMsg){
     this.lastMsg=id;
     if(id)this.ann={since:now,major:!!high.length,keys:chosen};
     else if(this.ann)this.ann={...this.ann,until:now+300}
   }
   // Never carry a fading pre-jump THR banner into the tunnel.
   if(!id&&this.ann?.until&&this.ann.keys.includes('THR')&&
      (v.home==='quantum'||m.quantum?.state==='TRAVELING'||v.notice?.id==='planet'||v.notice?.showExit))this.ann=null;
 }
 thrust(old,m,now){
   const b=m.flight.boost||{},r=m.resources?.boost,prior=old?.resources?.boost;
   if(!Number.isFinite(r)){
     this.emptyAt=-Infinity;this.limit=false;this.limitAt=-Infinity;this.boostSession=false;return
   }
   if(b.engaged)this.boostSession=true;
   if(this.boostSession&&(b.engaged||old?.flight?.boost?.engaged))this.lastBurn=now;
   const empty=r===0&&prior>0&&this.boostSession&&now-this.lastBurn<850;
   if(empty){this.emptyAt=now;this.boostSession=false}
   const blocked=b.critical===true||empty;
   if(blocked&&!this.limit)this.limitAt=now;
   this.limit=b.critical===true;
   if(r>0&&b.engaged)this.emptyAt=-Infinity;
   if(r>=99.5&&!b.engaged)this.boostSession=false;
 }
 observe(v,now,accepted,key,overlay,seatPacket){
   const m=v.model;
   if(v.home==='standby'||!m){if(this.own!==null||this.old)this.reset();return}
   if(v.stale){
     if(this.staleAt==null){this.staleAt=now;this.page=this.ann=this.rim=this.chaff=this.clutch=null;this.tank=null}
     return
   }
   if(this.page&&now>=this.page.end)this.page=null;
   if(!accepted){
     // One update per new packet, never a render tick. A candidate's weapons
     // and decoy inventory are not valid for the held instrument.
     if(seatPacket&&(v.home==='gunner'||v.home==='pilot'))
       this.instrument.missile(seatPacket,v,now);
     return
   }
   const id=vehicleKey(m),pilot=v.home==='pilot',space=pilot||v.home==='quantum';
   const other=this.own!==null&&this.own!==id,held=this.staleAt!=null||now-this.lastMS>=CFG.stale&&this.old;
   if(other||held){
     this.reset();if(held&&!other)this.restore=now
   }
   if(this.home&&this.home!==v.home){
     const stay=space&&['pilot','quantum'].includes(this.home);
     if(!stay)this.reset();
     else {this.instrument=new FlightSignals();this.page=this.clutch=this.rim=this.chaff=null;this.hitLast=-Infinity;this.old=null;this.coupled=null}
   }
   this.own=id;this.home=v.home;this.lastMS=now;
   const old=this.old;this.old=m;
   this.faults(v,m,now);
   if(v.home==='foot'||v.home==='eva'){
     this.oxygen(m,now);
     if(v.arrivalBlocked||overlay||v.notice||key!=='pulse')this.page=null;
     return
   }
   if(v.home==='gunner'){
     this.instrument.countermeasures(old,m,v,now);
     this.instrument.shields(old,m,v,now,true);
     return
   }
   if(!space)return;
   if(Number.isFinite(m.flight.heading))this.lastHeading=m.flight.heading;
   // Each tank has its own baseline. Never cut into travel, arrival or drive cooldown.
   // A single slot coalesces thresholds. Lower reserves lead, H2 wins ties.
   const available=entry=>{
     const value=m.resources?.[entry.tank];
     return Number.isFinite(value)&&value>=0&&value<=100&&value<=entry.band+1
   };
   if(this.tank&&(now>this.tank.expires||!available(this.tank)))this.tank=null;
   if(!pilot)this.flightSince=null;
   for(const tank of ['h2','qf']){
     const band=this.tanks[tank].observe(m.resources?.[tank],now);
     if(!band)continue;
     if(!pilot&&tank==='qf'){
       this.qFuel=v.arrivalBlocked||this.ann?.major||v.cue!=null?null:{band,start:now,end:now+2100};
       if(this.tank?.tank==='qf')this.tank=null;
       continue
     }
     if(this.page?.id==='fuel'&&this.page.tank!==tank&&band>=this.page.band)continue;
     if(!this.tank||band<this.tank.band||band===this.tank.band&&tank==='h2'){
       this.tank={band,tank,expires:pilot?now+8000:Infinity}
     }
   }
   if(pilot&&this.tank?.expires===Infinity)this.tank.expires=now+8000;
   if(pilot||v.arrivalBlocked||v.cue!=null||this.ann?.major||now>=this.qFuel?.end)this.qFuel=null;
   if(!pilot){this.cooldown=null;this.mode=null;return}
   const f=m.flight,mode=f.masterMode,main=v.dial==='compass'&&key==='flight';
   if(this.mode&&mode&&mode!==this.mode)this.shiftAt=now;
   this.mode=mode;
   if(old&&Number.isFinite(f.radarAltitude)!==Number.isFinite(old.flight.radarAltitude)){
      this.altEdge=now;this.altOld=old.flight.radarAltitude
   }
   this.thrust(old,m,now);
   const unsafe=v.arrivalBlocked||!!v.proxBand||v.notice?.id==='health'||['hull','health'].includes(key);
   this.instrument.ingest(old,m,v,now,key,overlay);
   const focus=this.instrument.layer(now);
   this.chaff=this.instrument.chaff;this.rim=this.instrument.rim;
   // The PROX strip never owns a page. Combat layers remain in FlightSignals.
   if(focus||unsafe)this.page=null;
   if(this.ann?.major&&['fuel','lift'].includes(this.page?.id))this.page=null;
   if(this.page&&['fuel','lift','hit'].includes(this.page.id)&&!main)this.page=null;
   if((f.boost?.engaged||now-this.shiftAt<1750)&&['fuel'].includes(this.page?.id))this.page=null;
   const free=!focus&&main&&!unsafe&&!v.notice&&!overlay&&!f.boost?.engaged&&now-this.shiftAt>1780&&
      now-this.emptyAt>2540&&now-(this.lastBurn??-Infinity)>690&&!this.ann?.major;
   const cooling=m.quantum?.state==='COOLDOWN';
   // This is a live instrument, never a queued insert or an inferred timer.
   if(!main||unsafe||focus||overlay||this.page)this.cooldown=null;
   else if(cooling){
     if(!this.cooldown||this.cooldown.end!=null)this.cooldown={start:now};
   }else if(this.cooldown){
     if(this.cooldown.end==null)this.cooldown={...this.cooldown,end:now};
     else if(now-this.cooldown.end>=320)this.cooldown=null
   }
   // IFCS is a header annotation. It must never own a page or a
   // mobile layout, even on the first or last frame of the animation.
   const c=f.ifcs?.coupled;
   if(!free||this.page||this.ann||now>=this.clutch?.end)this.clutch=null;
   if(typeof c==='boolean'){
     this.coupledAt=now;
     if(this.coupled===null)this.coupled=c;
     if(c===this.coupled)this.jetCandidate=undefined;
     else if(this.jetCandidate!==c){this.jetCandidate=c;this.jetAt=now}
     else if(now-this.jetAt>=160){
       this.coupled=c;this.jetCandidate=undefined;
       if(free&&!this.page&&!this.ann)this.clutch={id:'clutch',start:now,end:now+1550,to:c}
     }
   }else {
     this.jetCandidate=undefined;
     if(now-this.coupledAt>=300){this.coupled=null;this.clutch=null}
   }
   // Preserve a beat of the unoccluded flight display after an insert.
   if(!free||this.page||this.clutch||cooling||v.dial!=='compass'){
     this.flightSince=null
   }else{
     this.flightSince??=now;
     if(this.tank&&now>=this.reserveAfter&&now-this.flightSince>=600){
       const {band,tank}=this.tank;
       this.begin('fuel',now,2790,{band,tank});
       this.tank=null;this.flightSince=null;this.reserveAfter=now+3790
     }
   }
 }
 sample(now,v,base){
   const flight=!v.stale&&v.home==='pilot'&&v.model?this.instrument:null;
   const active=flight?.layer(now)??(this.page&&now<this.page.end&&!v.stale&&v.model?this.page:null);
   let lock=0;
   const age=now-Math.max(this.limitAt,this.emptyAt);
   if(age>=0&&age<2590)lock=1-EASE(1990,2590,age);
   const empty=now-this.emptyAt;
   if(base.held&&v.model?.resources?.boost>0)lock=0;
   const engage=base.held&&!this.limit;
   const clutch=flight&&!active&&now<this.clutch?.end?this.clutch:null;
   return {cooldown:flight&&!active&&!v.proxBand&&v.dial==='compass'&&this.cooldown&&!(now-this.cooldown.end>=320)?this.cooldown:null,qFuel:v.home==='quantum'&&!v.stale&&now<this.qFuel?.end?this.qFuel:null,flight,layer:active,clutch,coupled:flight?this.coupled:null,ann:this.ann&&!(now>=this.ann.until)?this.ann:null,
     rim:this.rim&&(this.rim.down||now<this.rim.end)?this.rim:null,
     chaff:this.chaff,heldAt:this.staleAt,restore:this.restore,lastHeading:this.lastHeading,altEdge:this.altEdge,altOld:this.altOld,
     o2At:this.o2At,o2Clear:this.o2Clear,lowO2:this.lowO2,
     boost:{...base,fan:Math.max(base.fan,lock),lock,lockAge:age,empty,limit:this.limit,engage}}
 }
}
if(typeof module!=='undefined'&&module.exports)module.exports={Events,FuelSteps,amountOf};
