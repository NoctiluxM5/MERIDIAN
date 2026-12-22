'use strict';
// One optional instrument at a time. Only accepted telemetry can create one.
// A link hold discards activity and baselines, retaining the visited city set.
class HorizonTrack {
 constructor(){this.visited=new Set();this.reset()}
 reset(){
   this.last=-Infinity;this.key=null;this.active=this.pending=this.cross=null;
   this.system=this.candidate=this.place=this.here=undefined;
   this.clockAt=-Infinity;this.contact=-Infinity;this.slots={};this.next=null;
   this.tunnel=null;this.trip=null;this.arrivalAt=-Infinity;this.cityGap=0;this.phase=null;
 }
 change(k,value,now,allow){
   const yes=k==='vtol'?'DEPLOYED':'LOCKED',no=k==='vtol'?'RETRACTED':'UNLOCKED';
   if(k==='vtol'&&['DEPLOYING','RETRACTING'].includes(value)){
     const a=this.slots[k];if(a){a.next=null;a.last=now}
     if(this.active?.control===k)this.active=null;
     return
   }
   if(value!==yes&&value!==no){delete this.slots[k];if(this.active?.control===k)this.active=null;return}
   const a=this.slots[k];
   if(!a||now-a.last>=500){this.slots[k]={last:now,value};return}
   a.last=now;
   if(value===a.value){a.next=null;return}
   if(value!==a.next){a.next=value;a.at=now;return}
   if(now-a.at<135)return;
   a.value=value;a.next=null;
   if(!allow)return;
   const cue={kind:'status',control:k,on:value===yes,created:now};
   if(this.active?.control===k)this.active=null;
   if(this.next?.control===k)this.next=null;
   if(!this.active){this.play(cue,now,2770);return}
   this.next=cue
 }
 play(a,now,d){this.active={...a,start:now,end:now+d}}
 systems(nav,now){
   const s=nav?.system;
   if(!s){this.candidate=null;return}
   if(!this.system||now-this.contact>14000){
     this.system=s;this.contact=now;this.candidate=null;this.cross=null;return
   }
   if(this.system===s){this.contact=now;this.candidate=null;return}
   if(this.candidate!==s){this.candidate=s;this.entered=now;return}
   if(now-this.entered<300)return;
   this.cross={kind:'system',from:this.system,to:s,created:now};
   this.system=s;this.contact=now;this.candidate=null;
   this.pending=this.here=this.place=null;this.clockAt=-Infinity
 }
 static port(nav){
   return nav?.city==='LEVSKI'&&nav.site==='LEVSKI'&&nav.body==='DELAMAR'&&(!nav.system||nav.system==='NYX')
 }
 static canShow(mode,nav,m){
   if(!HorizonTrack.port(nav))return mode==='PLANET';
   if(mode!=='PLANET'&&mode!=='DEEP')return false;
   const height=m.flight?.radarAltitude;
   return !m.flags?.landed&&!(height>0&&height<=250)&&!['DEPLOYING','DEPLOYED','RETRACTING'].includes(m.context?.gear)
 }
 locations(nav,now){
   const timed=Number.isFinite(nav?.minute);
   if(!nav?.site||!timed&&!HorizonTrack.port(nav)){
     // A single positive sample followed by empty rows must not satisfy dwell.
     if(this.place==='DELAMAR/LEVSKI'){
       if(nav?.system&&nav.system!=='NYX')this.pending=this.here=this.place=null;
       else if(this.here!==this.place)this.place=null;
     }
     if(now-this.siteAt>=650){this.pending=this.here=this.place=null;this.phase=null}
     return
   }
   this.siteAt=now;
   const id=nav.body+'/'+nav.site;
   if(this.place!==id){this.place=id;this.since=now;this.pending=null;return}
   if(now-this.since<570)return;
   if(this.here!==id){
     this.here=id;this.phase=nav.phase;
     const first=nav.city&&!this.visited.has(nav.city);
     this.pending=first||timed?{kind:first?'city':'solar',id,city:nav.city,created:now}:null
   }else if(nav.phase!==this.phase){
     this.phase=nav.phase;
     if(!this.pending&&['SUNRISE','SUNSET'].includes(nav.phase))this.pending={kind:'solar',id,created:now}
   }
 }
 step(v,now,fresh,key,motion){
   const m=v.model;
   if(!m||v.stale||!['pilot','quantum'].includes(v.home)||m.life){this.reset();return}
   const id=m.ship?.code||m.ship?.name||'';
   if(fresh&&(now-this.last>=500||id!==this.key||m.context?.epoch!==this.epoch)){
     this.reset();this.key=id;this.epoch=m.context?.epoch
   }
   const nowFlying=v.home==='pilot'&&v.dial==='compass';
   const layer=motion.cues.instrument.layer(now)?.id||motion.cues.page?.id;
   const ann=motion.cues.ann;
   const blocked=v.proxBand||v.arrivalBlocked||motion.adaptive?.current?.risk||
     motion.overlay||motion.thrust.down||layer&&!['cool'].includes(layer)||m.flight?.boost?.engaged||
     (v.home==='pilot'&&!nowFlying)||v.alarms.some(a=>/^(MISSILE|HULL |HP )/.test(a));
   const unsafe=blocked||ann?.major;
   // A blocked *pending* welcome may qualify again after a fresh dwell.
   // Never requeue a scene that was already shown or preempted.
   if(this.pending?.city==='LEVSKI'&&(unsafe||key!=='flight'&&key!=='planet'&&key!=='ended')){
     this.here=this.place=this.pending=null
   }
   if(this.active&&now>=this.active.end){
     const next=this.active.nextCity;
     this.active=null;
     if(next&&key==='flight'&&!unsafe&&!layer&&this.pending?.id===next.id&&HorizonTrack.port(m.nav)&&
        HorizonTrack.canShow(motion.adaptive?.current?.mode,m.nav,m)){
       this.active=next;this.pending=null;this.visited.add(next.city)
     }
   }
   if(HorizonTrack.port(this.active?.nav)&&!HorizonTrack.canShow(motion.adaptive?.current?.mode,this.active.nav,m))this.active=null;
   if(unsafe){
     // With no reliable pre-jump baseline, show THR. A brief carry-over
     // from the tunnel need not consume an as-yet unseen exit. Keep the
     // original deadline. No other threat can defer or replay a notice.
     const n=v.notice;
     const wait=!blocked&&n&&this.arrivalAt!==n.start&&now-n.start<1250&&
       ann?.keys.length===1&&ann.keys[0]==='THR'&&(this.tunnel||this.trip)?.v.alarms.includes('THR');
     if(!wait){
       if(n?.id==='planet'||n?.showExit)this.arrivalAt=n.start;
       this.trip=null
     }
     this.active=this.next=this.pending=this.cross=null
   }
   if(!fresh)return;
   this.last=now;
   this.systems(m.nav,now);
   if(unsafe)this.cross=null;
   if(v.home==='quantum'){
     this.tunnel??={at:now};this.tunnel.v=v;this.trip=null;
     this.active=this.next=this.pending=null;this.slots={};return
   }
   if(this.tunnel){this.trip={...this.tunnel,exit:now};this.tunnel=null}
   if(this.trip&&now-this.trip.exit>4200)this.trip=null;
   if(unsafe||!['flight','planet','ended'].includes(key)){
     this.active=this.next=this.pending=this.cross=null;this.slots={};return
   }
   if(this.cross&&now-this.cross.created<12000){
     const recent=this.trip&&now-this.trip.exit<=900;
     this.play({...this.cross,trip:recent?this.trip:null},recent?this.trip.exit:now,5050);
     this.pending=this.cross=this.next=null;
     motion.cues.pendingCool=false;
     if(motion.cues.page?.id==='cool')motion.cues.page=null;
   }
   if(this.active?.kind==='system'){
     if(motion.cues.page?.id==='cool')motion.cues.page=null;
     motion.cues.pendingCool=false;return
   }
   const n=v.notice,checking=key==='ended'&&n?.showExit;
   const confirmed=key==='planet'&&n?.id==='planet';
   if((checking||confirmed)&&this.arrivalAt!==n.start){
     this.arrivalAt=n.start;
     this.play({kind:n.interruption?'interrupt':checking?'exit':'arrival',target:n.target,
       interruption:n.interruption,trip:this.trip},n.start,n.end-n.start-300)
   }else if(confirmed&&n.verified&&this.active?.kind==='exit'&&this.active.start===n.start){
     // Do not reopen an exit after an alert or replay the release animation.
     this.active={...this.active,kind:'arrival',end:n.end-300,verified:true}
   }
   if((!confirmed&&this.active?.kind==='arrival')||(!checking&&['exit','interrupt'].includes(this.active?.kind)))this.active=null;
   // Cooldown remains live in the heading bar. Do not immediately cover
   // the freshly restored flight instruments with another full-screen cue.
   if(this.active?.kind==='interrupt'&&m.quantum?.state==='COOLDOWN')motion.cues.pendingCool=false;
   this.locations(m.nav,now);
   // Reuse the existing exit wipe only when both events are already confirmed.
   // A late site, cooling drive, or unsafe approach uses normal routing.
   const scene=this.active;
   if(scene?.kind==='arrival'&&scene.target==='Levski'&&scene.end-now<=850){
     const ready=this.pending?.kind==='city'&&this.pending.city==='LEVSKI'&&HorizonTrack.port(m.nav)&&
       HorizonTrack.canShow(motion.adaptive?.current?.mode,m.nav,m)&&!layer&&!motion.flash&&
       m.quantum?.state!=='COOLDOWN'&&now-motion.cues.shiftAt>=1800;
     if(!ready)scene.nextCity=null;
     else if(!scene.nextCity&&scene.end-now>=500){
       scene.nextCity={...this.pending,nav:m.nav,joined:true,start:scene.end-1680,end:scene.end+3620}
     }
   }
   if(this.active?.id&&m.nav?.site===this.active.nav.site&&Number.isFinite(m.nav?.minute)&&this.active.nav.minute!==m.nav.minute){this.active.previous=this.active.nav.minute;this.active.nav=m.nav;this.active.changed=now}
   const allow=key==='flight'&&!layer&&v.dial==='compass'&&!motion.flash;
   for(const k of ['vtol','lock'])this.change(k,m.context?.[k],now,allow);
   if(this.next&&(!allow||now-this.next.created>3200||!this.slots[this.next.control]))this.next=null;
   if(this.next&&!this.active){this.play(this.next,now,2770);this.next=null}
   if(this.active?.id&&this.active.id!==this.place)this.active=null;
   if(!allow||this.active||!this.pending||this.here!==this.place||!m.nav?.site)return;
   if(now-this.pending.created>17000){this.pending=null;return}
   const first=this.pending.kind==='city';
   if(!first&&now-this.clockAt<20000)return;
   const a=motion.adaptive?.current;
   if(!HorizonTrack.canShow(a?.mode,m.nav,m)||motion.previous||now-motion.started<750||now-motion.cues.shiftAt<1800)return;
   if(first)this.visited.add(this.pending.city);
   this.play({...this.pending,nav:m.nav},now,first?5300:4480);
   if(!first)this.clockAt=now;this.pending=null
 }
 read(s,now){
   const a=this.active,b=s.brief,e=s.extra;
   if(!a||now<a.start||now>=a.end||s.v.stale||s.overlay||s.v.arrivalBlocked||s.v.home!=='pilot'||b?.risk||b?.life||
     b?.contract||b?.gun||e?.ann?.major||e?.layer||e?.flight?.threat||s.boost?.held)return;
   if(a.id){
     if(s.key!=='flight'||!HorizonTrack.canShow(s.adaptive?.mode,a.nav,s.v.model))return;
     const nav=s.v.model.nav;
     if(HorizonTrack.port(a.nav)){
       // Bridge a missed name sample only while the last confirmed place is valid.
       if(now-this.siteAt>=650||nav?.system&&nav.system!=='NYX'||nav?.site&&!HorizonTrack.port(nav))return
     }else if(!nav?.site)return
   }
   return a
 }
}
if(typeof module!=='undefined'&&module.exports)module.exports={HorizonTrack};
