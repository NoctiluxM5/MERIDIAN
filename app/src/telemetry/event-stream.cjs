'use strict';
// Reduce one-shot protobuf events before the desktop and mobile latest-frame buffers.
// Only a local epoch, a discrete phase and the last named place leave this reducer.
class EventStream {
 constructor(){this.epoch=0;this.serial=0;this.reset()}
 reset(){
  this.epoch++;this.shard=null;this.last=-Infinity;this.seq=null;
  this.location='';this.phase=null;this.place='';this.recovery=null;this.zero=false;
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
