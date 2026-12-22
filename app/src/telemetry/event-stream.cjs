'use strict';
// Reduce one-shot protobuf events before the desktop and mobile latest-frame buffers.
// Raw game data stays here. Both outputs receive the same entry decision.
const fault=lamp=>/^(MINOR|MAJOR)_(ON|FLASHING)$/.test(lamp||'');
const THR_ENTRY_MS=650,THR_RELEASE_MS=1250;
class EventStream {
 constructor(){this.epoch=0;this.serial=0;this.reset()}
 reset(){
  this.epoch++;this.shard=null;this.last=-Infinity;this.seq=null;
  this.thrEntry=null;
  this.location='';this.phase=null;this.place='';this.recovery=null;this.zero=false;
 }
 // THR reports severity, not cause. Only consider a new, isolated signal
 // coincident with a known-normal ship entering travel. Keep the lamp intact.
 thrusterTransition(m,raw,now){
  const state=raw.vehicle?.state,lamps=m.context.lamps||{},q=m.quantum?.state;
  const ship=m.ship?.code||m.ship?.name,role=m.context.role,hull=m.defense?.hull;
  const unsafe=!ship||!m.flags?.hasVehicle||m.flags.onFoot||m.flags.landed||
   state?.power?.powerplants===false||!Number.isFinite(hull)||hull<30||
   [lamps.hit,lamps.pwr,lamps.cool,lamps.qdrv,lamps.misl].some(fault);
  const stop=()=>{this.thrEntry=null;return false};
  if(unsafe)return stop();
  const clear=lamps.thr==='NOMINAL'||lamps.thr==='OFF';
  if(q!=='TRAVELING'&&clear){
   this.thrEntry=['IDLE','ALIGNING','COOLDOWN','OFF'].includes(q)?{ship,role,hull,at:now}:null;
   return false
  }
  const e=this.thrEntry;
  if(!e||e.ship!==ship||e.role!==role||now<e.at||hull<e.hull)return stop();
  e.hull=hull;
  const level=fault(lamps.thr)?lamps.thr.split('_')[0]:null;
  if(q!=='TRAVELING'){
   // Mark only the uninterrupted tail of this very same signal. A fresh
   // reading that clears, changes severity or shows damage ends it instantly.
   if(!level||level!==e.level||q&&q!=='COOLDOWN'&&q!=='IDLE')return stop();
   e.exit??=now;
   if(now-e.exit>=THR_RELEASE_MS)return stop();
   return true
  }
  if(e.exit!=null&&now-e.exit>=135)return stop();
  delete e.exit;
  e.start??=now;
  if(!e.level){
   if(now-e.start>THR_ENTRY_MS)return stop();
   if(clear)return false;
   if(!level)return stop();
   e.level=level
  }else if(level!==e.level)return stop();
  return true
 }
 push(m,raw,now){
  const shard=raw.game?.debug?.shardId;
  if(m.context.game!=='IN_GAME'){this.reset();return m}
  if(now-this.last>=500||shard&&this.shard&&this.shard!==shard)this.reset();
  if(shard)this.shard=shard;
  m.context.epoch=this.epoch;
  const seq=m.frameSeq;
  if(seq!=null&&this.seq!=null&&BigInt(seq)<=BigInt(this.seq))return null;
  this.seq=seq;this.last=now;
  if(this.thrusterTransition(m,raw,now))m.context.qtThrStandby=true;
  const place=String(raw.actor?.state?.location?.hierarchy?.at(-1)?.displayName||'').trim().slice(0,70);
  const enter=(kind)=>{
   this.phase=kind;this.serial++;this.at=now;this.recovery=null;this.zero=false;
  };
  for(const event of raw.events?.events||[]){
   switch(event.type){
    case 'GAME_EVENT_TYPE_ACTOR_DOWNED':
     if(this.phase!=='DEAD'&&this.phase!=='DOWNED')enter('DOWNED');
     break;
    case 'GAME_EVENT_TYPE_ACTOR_DEAD':
     if(this.phase!=='DEAD'){this.place=this.location||place;enter('DEAD')}
     break;
    case 'GAME_EVENT_TYPE_ACTOR_RESPAWN':
     if(this.phase!=='RESPAWN'){enter('RESPAWN');this.location=''}
     break;
    case 'GAME_EVENT_TYPE_ACTOR_SPAWN':
     if(this.phase!=='RESPAWN')enter(null);
     break;
   }
  }
  if(this.phase!=='DEAD'&&place)this.location=place;
  if(this.phase==='DOWNED'){
   // No rescue event in this schema. Require a confirmed zero-to-positive recovery.
   const hp=m.vitals.health;
   if(hp===0)this.zero=true;
   if(this.zero&&hp>0&&['ON_FOOT','EVA'].includes(m.context.motion)){
    this.recovery??=now;
    if(now-this.recovery>=750)enter(null);
   }else this.recovery=null;
  }
  if(this.phase==='RESPAWN'&&now-this.at>=5200)enter(null);
  if(this.phase)m.life={phase:this.phase,serial:this.serial,age:now-this.at,
    place:this.phase==='DEAD'?this.place:this.location};
  return m
 }
}
module.exports={EventStream};
