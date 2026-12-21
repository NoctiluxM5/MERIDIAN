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
   this.page=null;this.rim=null;this.lastBurn=-Infinity;this.home=null;this.hitLast=-Infinity;
   this.coupled=null;this.mode=null;this.shiftAt=-Infinity;this.clutch=null;
   this.emptyAt=-Infinity;this.limitAt=-Infinity;this.limit=false;this.boostSession=false;
   this.tanks={h2:new FuelSteps(),qf:new FuelSteps()};this.tank=null;
   this.reserveAfter=-Infinity;this.flightSince=null;this.wasCooling=false;this.pendingCool=false;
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
 }
 impact(old,m,v,now,busy){
   const a=old?.defense?.faces,b=m.defense?.faces;
   const eligible=old&&v.home==='pilot'&&m.flight.masterMode!=='NAV'&&old.flight.masterMode!=='NAV'&&
      m.flags.shieldPowered!==false&&old.flags.shieldPowered!==false&&[1,2,4].includes(b?.length)&&
      b.length===a?.length&&b.every(Number.isFinite)&&a.every(Number.isFinite);
   if(!eligible){this.rim=null;this.hitLast=-Infinity;if(this.page?.id==='hit')this.page=null;return}
   if(this.rim?.down&&b[this.rim.index]>0)this.rim={...this.rim,down:false,end:now+340};
   const deltas=b.map((x,i)=>a[i]-x);
   let ix=deltas.findIndex((d,i)=>d>0&&b[i]===0);
   const down=ix>=0;
   if(!down)ix=deltas.indexOf(Math.max(...deltas));
   if(!(down||deltas[ix]>=CFG.drop))return;
   const side=b.length===1?'ALL':['FRONT','REAR','LEFT','RIGHT'][ix];
   const q=this.page?.id==='hit'?this.page:null;
   const recent=now-this.hitLast<1300;
   this.hitLast=now;
   if(!this.rim?.down||down)this.rim={at:now,face:side,index:ix,end:now+1240,down};
   if(busy||v.dial!=='compass')return;
   if(!q&&(recent&&!down||this.page?.id==='missile'||this.page?.id==='proximity'))return;
   if(q?.broken&&q.index!==ix&&b[q.index]===0&&!down)return;
   const page=q||this.begin('hit',now,down?2820:CFG.hit,{startValues:a.slice(),pulses:[]});
   if(q)page.end=Math.min(page.start+3200,Math.max(page.end,now+(down?1820:1000)));
   if(q&&q.index!==ix)page.pulses=[];
   page.index=ix;page.face=side;page.broken=b[ix]===0;
   page.before=Math.max(page.startValues[ix],a[ix]);page.prev=a[ix];page.after=b[ix];page.tick=now;
   page.pulses=[...page.pulses,now].slice(-3);
   if(this.rim)this.rim.end=page.end+1210;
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
 observe(v,now,accepted,key,overlay){
   const m=v.model;
   if(v.home==='standby'||!m){if(this.own!==null||this.old)this.reset();return}
   if(v.stale){
     if(this.staleAt==null){this.staleAt=now;this.page=this.ann=this.rim=this.chaff=this.clutch=null;this.tank=null}
     return
   }
   if(this.page&&now>=this.page.end)this.page=null;
   if(!accepted)return;
   const id=vehicleKey(m),pilot=v.home==='pilot',space=pilot||v.home==='quantum';
   const other=this.own!==null&&this.own!==id,held=this.staleAt!=null||now-this.lastMS>=CFG.stale&&this.old;
   if(other||held){
     this.reset();if(held&&!other)this.restore=now
   }
   if(this.home&&this.home!==v.home){
     const stay=space&&['pilot','quantum'].includes(this.home);
     if(!stay)this.reset();
     else {this.page=this.clutch=this.rim=this.chaff=null;this.hitLast=-Infinity;this.old=null;this.coupled=null}
   }
   this.own=id;this.home=v.home;this.lastMS=now;
   const old=this.old;this.old=m;
   this.faults(v,m,now);
   if(v.home==='foot'||v.home==='eva'){
     this.oxygen(m,now);
     if(v.arrivalBlocked||overlay||v.notice||key!=='pulse')this.page=null;
     else if(old?.contract?.id&&old.contract.id===m.contract?.id&&Number.isFinite(old.contract.completed)&&
       m.contract.completed>old.contract.completed&&m.contract.objective)
       this.begin('mission',now,3070,{was:old.contract.completed});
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
     if(this.page?.id==='fuel'&&this.page.tank!==tank&&band>=this.page.band)continue;
     if(!this.tank||band<this.tank.band||band===this.tank.band&&tank==='h2'){
       this.tank={band,tank,expires:pilot?now+8000:Infinity}
     }
   }
   if(pilot&&this.tank?.expires===Infinity)this.tank.expires=now+8000;
   if(!pilot){this.pendingCool=true;this.mode=null;return}
   const f=m.flight,mode=f.masterMode,main=v.dial==='compass'&&key==='flight';
   if(this.mode&&mode&&mode!==this.mode)this.shiftAt=now;
   this.mode=mode;
   if(old&&Number.isFinite(f.radarAltitude)!==Number.isFinite(old.flight.radarAltitude)){
      this.altEdge=now;this.altOld=old.flight.radarAltitude
   }
   this.thrust(old,m,now);
   const alert=v.alarms;
   const rocket=alert.includes('MISSILE'),near=alert.includes('PROXIMITY');
   const unsafe=v.arrivalBlocked||v.notice?.id==='health'||['hull','health'].includes(key);
   const edge=target=>old&&!isFault(old.context.lamps?.[target]);
   if(this.page?.id==='missile'&&!rocket||this.page?.id==='proximity'&&!near){
      this.page.end=Math.min(now+290,this.page.end)
   }
   if(rocket&&(!old||edge('misl'))){
     this.begin('missile',now,3100);this.chaff=null
   }else if(near&&!rocket&&(!old||edge('prox')||isFault(old.context.lamps?.misl))){
     this.begin('proximity',now,2470)
   }
   if(rocket){
     const before=amountOf(old,'DECOY'),after=amountOf(m,'DECOY');
     if(before!==null&&after!==null&&before>after&&
       old.weapons.countermeasures.filter(x=>x.type==='DECOY').length===m.weapons.countermeasures.filter(x=>x.type==='DECOY').length){
        const last=this.chaff,from=last&&now-last.at<240?last.before:before;
        this.chaff={at:now,before:from,after};
        if(this.page?.id==='missile')this.page.end=Math.min(this.page.start+3550,Math.max(this.page.end,now+1350));
        else if(now-this.lastShot>2300)this.begin('missile',now,1700);
        this.lastShot=now
     }
   }
   if(unsafe&&!['missile','proximity'].includes(this.page?.id))this.page=null;
   if(this.ann?.major&&['fuel','cool','lift','clutch'].includes(this.page?.id))this.page=null;
   if(this.page&&['fuel','clutch','cool','lift','hit'].includes(this.page.id)&&!main)this.page=null;
   if(this.page?.id==='land'&&!m.flags.landed)this.page=null;
   if(this.page?.id==='fuel'&&!available(this.page))this.page=null;
   if((f.boost?.engaged||now-this.shiftAt<1750)&&['fuel','clutch','cool','lift'].includes(this.page?.id))this.page=null;
   if(old?.flags.landed&&!m.flags.landed){this.lastLift=now}
   if(old&&!old.flags.landed&&m.flags.landed)this.touchAt=now;
   if(!m.flags.landed)this.touchAt=null;
   if(this.touchAt!=null&&now-this.touchAt>=100){
     if(!unsafe&&!overlay&&key==='park')this.begin('land',now,1780);
     this.touchAt=null
   }
   this.impact(old,m,v,now,unsafe||!!v.notice||!!overlay);
   const free=main&&!unsafe&&!v.notice&&!overlay&&!f.boost?.engaged&&now-this.shiftAt>1780&&
      now-this.emptyAt>2540&&now-(this.lastBurn??-Infinity)>690&&!this.ann?.major;
   if(free&&!this.page&&now-this.lastLift<520){
     this.begin('lift',now,2390);this.lastLift=-Infinity
   }
   const cooling=m.quantum?.state==='COOLDOWN';
   if(cooling&&!this.wasCooling){this.pendingCool=true;this.coolStart=now}
   this.wasCooling=cooling;
   if(cooling&&this.pendingCool&&free&&!this.page&&now-this.coolStart<7500){
     this.begin('cool',now,2230);this.pendingCool=false
   }
   if(!cooling){
     if(this.page?.id==='cool'&&!this.page.done){
       if(m.quantum?.state==='IDLE'){this.page.done=now;this.page.end=now+1230}
       else this.page=null
     }
     if(this.pendingCool&&m.quantum?.state!=='IDLE')this.pendingCool=false
   }
   const c=f.ifcs?.coupled;
   if(typeof c==='boolean'){
     if(this.coupled===null)this.coupled=c;
     if(c===this.coupled)this.jetCandidate=undefined;
     else if(this.jetCandidate!==c){this.jetCandidate=c;this.jetAt=now}
     else if(now-this.jetAt>=160){
       this.coupled=c;this.jetCandidate=undefined;
       if(free&&(!this.page||this.page.id==='clutch'))this.begin('clutch',now,1550,{to:c})
     }
   }else {this.coupled=null;this.jetCandidate=undefined}
   // Preserve a beat of the unoccluded flight display after an insert.
   if(!free||this.page||cooling||v.dial!=='compass'){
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
   const active=this.page&&now<this.page.end&&!v.stale&&v.model?this.page:null;
   let lock=0;
   const age=now-Math.max(this.limitAt,this.emptyAt);
   if(age>=0&&age<2590)lock=1-EASE(1990,2590,age);
   const empty=now-this.emptyAt;
   if(base.held&&v.model?.resources?.boost>0)lock=0;
   const engage=base.held&&!this.limit;
   return {layer:active,ann:this.ann&&!(now>=this.ann.until)?this.ann:null,
     rim:this.rim&&(this.rim.down||now<this.rim.end)?this.rim:null,
     chaff:this.chaff,heldAt:this.staleAt,restore:this.restore,lastHeading:this.lastHeading,altEdge:this.altEdge,altOld:this.altOld,
     o2At:this.o2At,o2Clear:this.o2Clear,lowO2:this.lowO2,
     boost:{...base,fan:Math.max(base.fan,lock),lock,lockAge:age,empty,limit:this.limit,engage}}
 }
}
if(typeof module!=='undefined'&&module.exports)module.exports={Events,FuelSteps,amountOf};
