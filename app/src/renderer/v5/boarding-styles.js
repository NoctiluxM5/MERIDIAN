'use strict';
// Shared by the visit sampler, the demo controller and both display clients.
// Identify editions only after the normal catalogue / manufacturer lookup.
const BoardingStyles=(()=>{
 const regular=Object.freeze(['A','02']),executive=Object.freeze(['A','B','C1','C2','C3']);
 function special(ship){
   return !!ship&&((ship.maker==='Origin'&&ship.model==='600i Executive-Edition')||
     (ship.maker==='Anvil'&&ship.model==='F8C Lightning Executive Edition'))
 }
 const options=ship=>special(ship)?executive:regular;
 const pick=(list,u)=>list[Math.floor(u*list.length)];
 function resolve(ship,ticket,demoIndex){
   const list=options(ship);
   const requested=special(ship)?ticket?.edition??ticket?.style:ticket?.style;
   if(list.includes(requested))return requested;
   if(ticket)return list[0];
   return demoIndex==null?pick(list,Math.random()):list[demoIndex%list.length]
 }
 return Object.freeze({regular,executive,special,options,pick,resolve})
})();
if(typeof module!=='undefined'&&module.exports)module.exports=BoardingStyles;
