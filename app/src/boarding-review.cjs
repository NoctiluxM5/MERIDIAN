'use strict';
const styles=require('./renderer/v5/boarding-styles.js');
// One controller per demo. The PC retains the order and sends only a single
// catalogue record and its local playback age to each read-only renderer.
const roster=require('./renderer/v5/fleet-data.js');
const PERIOD=3800,POSE=1500;
class BoardingReview {
 constructor(notify,{random=Math.random,now=()=>performance.now()}={}){
   this.notify=notify;this.random=random;this.now=now;
   this.choices=roster.map(ship=>styles.pick(styles.options(ship),random()));
   this.decks=[];this.page=-1;this.round=0;this.index=0;
   this.active=false;this.held=false;this.timer=null;
   this.serial=0;this.nextRound();this.reset()
 }
 nextRound(){
   if(this.page===this.decks.length-1){
     const prev=this.decks.at(-1),order=roster.map((_,i)=>i);
     for(let i=order.length-1;i>0;i--){
       const j=Math.floor(this.random()*(i+1));
       [order[i],order[j]]=[order[j],order[i]]
     }
     if(prev&&prev.order.at(-1)===order[0]){
       const j=1+Math.floor(this.random()*(order.length-1));
       [order[0],order[j]]=[order[j],order[0]]
     }
     this.decks.push({order,round:++this.round});
     if(this.decks.length>3){this.decks.shift();this.page--}
   }
   this.page++;this.index=0
 }
 reset(){
   this.serial++;
   const deck=this.decks[this.page];
   this.id=deck.order[this.index];
   const pool=styles.options(roster[this.id]),base=pool.indexOf(this.choices[this.id]);
   this.style=pool[(base+deck.round-1)%pool.length];
   this.offset=this.held?POSE:0;this.at=this.now()
 }
 elapsed(){
   return Math.min(PERIOD,Math.max(0,this.offset+(this.active&&!this.held?this.now()-this.at:0)))
 }
 snapshot(){
   return {...roster[this.id],position:this.index+1,count:roster.length,round:this.decks[this.page].round,
     serial:this.serial,style:this.style,held:this.held,elapsed:Math.round(this.elapsed())}
 }
 arm(){
   clearTimeout(this.timer);this.timer=null;
   if(!this.active||this.held)return;
   this.timer=setTimeout(()=>{if(this.active&&!this.held)this.command('next')},Math.max(1,PERIOD-this.elapsed()));
   this.timer.unref?.()
 }
 visible(yes){
   if(this.active===yes)return;
   this.offset=this.elapsed();this.at=this.now();this.active=yes;this.arm()
 }
 close(){this.visible(false);this.notify=()=>{}}
 command(op,id){
   switch(op){
     case 'next':
       if(this.index+1<roster.length)this.index++;else this.nextRound();
       this.reset();break;
     case 'prev':
       if(this.index>0)this.index--;
       else if(this.page>0){this.page--;this.index=roster.length-1}
       else this.index=roster.length-1;
       this.reset();break;
     case 'pick':{
       const pos=this.decks[this.page].order.indexOf(id);
       if(pos===-1)return;
       this.index=pos;this.held=true;this.reset();break
     }
     case 'hold':
       this.held=!this.held;this.offset=POSE;this.at=this.now();break;
     case 'swap':{
       const pool=styles.options(roster[this.id]);
       this.style=pool[(pool.indexOf(this.style)+1)%pool.length];
       this.serial++;this.offset=this.held?POSE:0;this.at=this.now();break
     }
     case 'replay':
       this.held=false;this.serial++;this.offset=0;this.at=this.now();break;
     default:return
   }
   this.arm();this.notify(this.snapshot())
 }
}
module.exports={BoardingReview,roster,PERIOD,POSE};
