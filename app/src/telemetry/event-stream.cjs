'use strict';
const {SolarJourney}=require('./solar-journey.cjs');
const {solarUtc}=require('./context.cjs');
const {navigation}=require('./navigation.cjs');
const SOLAR_HOLD_MS=2000;
// Reduce one-shot protobuf events before the desktop and mobile latest-frame buffers.
// Preserve annunciator values. Presentation is decided by the active instrument.
// Process-local counter only. A new connection or shard can reuse a sequence.
// A pause in one continuous stream cannot.
let sessionSerial=0;
class EventStream {
 constructor(){this.epoch=0;this.serial=0;this.reset()}
 reset(){
  this.session=++sessionSerial;this.shard=null;this.last=-Infinity;this.seq=null;
  this.beginEpoch()
 }
 beginEpoch(){
  this.epoch++;
  this.solar=new SolarJourney();
  this.utcAnchor=null;
  this.location='';this.phase=null;this.place='';this.recovery=null;this.zero=false;
 }
 push(m,raw,now){
  const shard=raw.game?.debug?.shardId;
  if(m.context.game!=='IN_GAME'){this.reset();return m}
  if(shard&&this.shard&&this.shard!==shard)this.reset();
  const seq=m.frameSeq;
  if(seq!=null&&this.seq!=null&&BigInt(seq)<=BigInt(this.seq))return null;
  // Never let a replay advance freshness, clear the last location or fire an
  // event again. Only an accepted packet can start a new epoch after a gap.
  if(this.last!==-Infinity&&now-this.last>=500)this.beginEpoch();
  if(shard)this.shard=shard;
  m.context.epoch=this.epoch;
  m.context.session=this.session;
  if(seq!=null)this.seq=seq;
  this.last=now;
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
  // Only accepted frames can set an anchor. Never extend it with a prediction.
  let utc=solarUtc(raw);
  if(utc!=null)this.utcAnchor={utc,at:now};
  else if(this.utcAnchor){
   const age=now-this.utcAnchor.at;
   if(age>=0&&age<=SOLAR_HOLD_MS){
    utc=this.utcAnchor.utc+age;
    // Re-evaluate the current hierarchy, never reuse an earlier site's clock.
    if(m.nav)Object.assign(m.nav,navigation(raw.actor?.state?.location?.hierarchy,utc))
   }else this.utcAnchor=null
  }
  this.solar.step(m,raw,now,utc);
  return m
 }
}
module.exports={EventStream};
