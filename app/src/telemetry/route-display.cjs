'use strict';
// Cosmetic only. Never rewrite the quantum measurements, router or arrival evidence.
exports.routeDisplay=function(){
 let prev=null,leg=null;
 function reset(){prev=leg=null}
 function stamp(m,now=performance.now()){
  const q=m.quantum||{},x=m.context||{},ship=m.ship?.code||m.ship?.name;
  if(!ship||!m.flags?.hasVehicle||x.game!=='IN_GAME'){reset();return m}
  const identity=JSON.stringify([x.session,ship,x.role,m.nav?.system]);
  const prior=prev;
  prev={identity,state:q.state,now};
  if(q.state!=='TRAVELING'){
   if(q.state||!leg||now-leg.seen>=500)leg=null;
   return m
  }
  const left=Number.isFinite(q.remainingM)&&q.remainingM>=0&&q.remainingM<=1e16?q.remainingM:null;
  const dest=q.dest?.trim();
  if(leg&&(identity!==leg.identity||now-leg.seen>2500||
    (dest&&leg.dest&&dest!==leg.dest)||(left!=null&&leg.last!=null&&left>leg.last+Math.max(100,leg.last*.005))||
    (now-leg.seen>=500&&(!dest||dest!==leg.dest||left==null||left>leg.last))))leg=null;
  if(!leg&&prior?.identity===identity&&prior.state&&prior.state!=='TRAVELING'&&now-prior.now<500)
   leg={identity,dest,seen:now,at:now,first:null,last:null,valid:-Infinity};
  if(!leg)return m;
  leg.seen=now;
  if(dest)leg.dest=dest;
  if(left!=null){
   if(leg.first==null&&left>0&&now-leg.at<500)leg.first=left;
   leg.last=left;leg.valid=now
  }
  if(!leg.dest||!leg.first||now-leg.valid>750||leg.last>leg.first)return m;
  return {...m,routeFraction:Math.min(1,Math.max(0,1-leg.last/leg.first))}
 }
 return {stamp,reset,get active(){return !!leg?.first&&!!leg.dest}}
};
