'use strict';
// One physical ship visit, sampled before the desktop / paired-display fan-out.
// The age is relative to the first frame, never an absolute or identifying timestamp.
function createBoarding(random=Math.random){
 let off=null, visit=null, serial=0;
 return function stamp(m,now=performance.now()){
   const f=m.flags,x=m.context||{};
   if(!f||x.game==='LOADING'||x.game==='FRONT_END')return m;
   const aboard=f.hasVehicle&&!f.onFoot&&x.motion!=='ON_FOOT'&&x.motion!=='EVA'&&
     !['GROUND','GRAVLEV','BOAT'].includes(x.kind);
   if(!aboard){
     if(x.motion==='ON_FOOT'||x.motion==='EVA'||f.onFoot||f.hasVehicle){
       off??=now;
       if(now-off>1500)visit=null
     }
     return m
   }
   off=null;
   if(!visit)visit={id:++serial,style:random()<.5?'A':'02',start:now};
   return {...m,boarding:{id:visit.id,style:visit.style,age:Math.min(10000,Math.max(0,Math.round(now-visit.start)))}}
 }
}
module.exports={createBoarding};
