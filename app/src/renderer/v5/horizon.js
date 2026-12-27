'use strict';
(()=>{
 const base=stage;
 stage=function horizonPanel(h,t,nav){
   const s=h.current,a=s.horizon;
   if(h.old?.transfer){
     const from=()=>stage({current:h.old,p:1,old:null},h.old.frozen/1000,null);
     const to=()=>stage({current:s,p:1,old:null},t,nav);
     if(nav||s.brief?.life||s.brief?.risk||s.extra?.layer)return to();
     return InstrumentFlow.paint(h,t,from,to)
   }
   if(a?.kind==='interrupt'){
     const view={...s,key:'flight',horizon:null,v:{...s.v,notice:null}};
     return QuantumInterrupt(s,t,{},null,()=>base({current:view,p:1,old:null},t,null))
   }
   if(!a){
     // The old orbital insert must never peek through when a warning interrupts a reveal.
     if(s.key==='planet'&&s.v.home==='pilot'){
       const live={...s,key:s.v.cabin?s.key:'flight',horizon:null,v:{...s.v,notice:null}};
       return base({current:live,old:null,p:1},t,nav)
     }
     if(h.old?.key==='planet'&&s.key==='flight')return base({current:s,old:null,p:1},t,nav);
     return base(h,t,nav)
   }
   if(a.kind==='arrival'||a.kind==='exit'||a.kind==='system'){
     const live={...s,key:s.v.cabin?s.key:'flight',horizon:null,v:{...s.v,notice:null}};
     return HorizonTransit(a,t,s,()=>{
       base({current:live,p:1,old:null},t,null);
       if(a.nextCity&&live.adaptive){
         const f=FlightUI.frame(live,t);
         HorizonSky(a.nextCity,t,f,FlightUI.pilotState(f,t))
       }
     },base)
   }
   base(a.joined&&h.old?.key==='planet'?{current:s,old:null,p:1}:h,t,nav);
   if(!s.adaptive)return;
   const f=FlightUI.frame(s,t),z=FlightUI.pilotState(f,t);
   if(a.kind==='status')HorizonStatus(a,t,f,z);
   else HorizonSky(a,t,f,z);
   // The moving skyline clears part of the divider. Paint the cue on the final layer.
   if(!nav&&!s.extra?.layer&&!s.brief?.risk&&!s.overlay&&s.key==='flight')
    FlightUI.coolRule(t,s.extra?.cooldown)
 };
})();
