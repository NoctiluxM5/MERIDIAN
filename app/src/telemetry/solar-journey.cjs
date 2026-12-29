'use strict';
// The forecast belongs to the active quantum leg only.
const {surfaceTarget,solarTime}=require('./navigation.cjs');
const valid=(v,max)=>Number.isFinite(v)&&v>=0&&v<=max;
const hull=m=>m.ship?.code||m.ship?.name;
const sameSystem=(nav,site)=>!nav?.system||nav.system===site.b.system;
const PHASES={DAY:'DAYLIGHT',NOON:'DAYLIGHT',MORNING:'DAYLIGHT',AFTERNOON:'DAYLIGHT',
 NIGHT:'NIGHT',SUNRISE:'SUNRISE',SUNSET:'SUNSET'};
class SolarJourney {
 step(m,raw,now,utc){
  const q=m.quantum||{},ship=hull(m),x=m.context;
  const dest=raw.vehicle?.state?.quantumTravel?.destination;
  const named=!!(dest?.id?.trim()||dest?.displayName?.trim());
  const target=named?surfaceTarget(dest):undefined;
  const previous=this.previous;
  // An unnamed last calibration packet need not discard the selected site.
  // Never carry it through a new selection, a cancelled calibration or a gap.
  const aligned=previous?.state==='ALIGNING'&&previous.ship===ship&&
    now-previous.targetAt<500?previous.target:undefined;
  const inherit=q.state==='ALIGNING'&&!named?aligned:undefined;
  this.previous=ship&&m.flags?.hasVehicle?
    {ship,state:q.state,target:target||inherit,targetAt:inherit?previous.targetAt:now}:null;
  if(m.life||m.source!=='live'||x.motion==='EVA'||m.vitals?.health===0||
     x.kind==='GROUND'||x.kind==='GRAVLEV'||x.kind==='BOAT'||
     raw.events?.events?.some(e=>e.type==='GAME_EVENT_TYPE_ACTOR_SPAWN')){
   this.previous=this.leg=null;return
  }
  if(q.state==='TRAVELING'){
   if(!this.previous){this.leg=null;return}
   if(!this.leg){
    this.leg={ship,site:target||aligned,blocked:!!(target&&aligned&&target!==aligned)}
   }
   const leg=this.leg;
   if(leg.ship!==ship||named&&(!target||leg.site&&leg.site!==target)){
    leg.blocked=true;return
   }
   if(leg.blocked)return;
   if(target)leg.site=target;
   const site=leg.site;
   if(!site)return;
   if(!sameSystem(m.nav,site)){leg.blocked=true;return}
   const eta=q.etaSeconds,left=q.remainingM;
   const timed=valid(eta,86400),ranged=valid(left,1e16);
   if(timed&&ranged){
    if(leg.left!=null&&left>leg.left+Math.max(100,leg.left*.005)){
     leg.blocked=true;return
    }
    leg.left=left
   }
   if(timed&&Number.isFinite(utc)){
    const sky=solarTime(site,utc+1000*eta);
    m.solarForecast={minute:sky.minute,phase:PHASES[sky.phase]}
   }
   return
  }
  this.leg=null
 }
}
module.exports={SolarJourney};
