'use strict';
// MERIDIAN • independent, in-memory flight instrumentation. Input is a
// normalized model accepted by the host, not a second telemetry connection.
class AdaptivePilot {
 constructor(){this.reset()}
 reset(){
   this.seq=null;this.last=-Infinity;this.mode=null;this.pending=null;this.start=-Infinity;
   this.hist=[];this.lastHd=null;this.lastHdAt=null;this.hdRef=null;this.bad=false;this.missing=null;this.moving=null;this.fresh=null;
   this.risk=false;this.warnSince=null;this.okSince=null;this.gearInhibit=false;this.upAt=-Infinity;
   this.lastMode=null;this.switched=-Infinity;
   this.g=null;this.rawg=[];this.good=null;this.highAt=null;this.rejected=0;
   this.still=null;this.quiet=false;this.rate=null;this.current=null;this.owner=null;
 }
 load(raw,now,delta){
   const F=Number.isFinite;
   if(!F(raw)||raw<0||raw>1e5){
      this.rawg=[];this.highAt=null;this.g=this.good=null;return null;
   }
   const ref=this.good??0;
   let x=raw;
   if(raw-ref>Math.max(12,ref*1.55)){
      this.highAt??=now;
      if(now-this.highAt<200){this.rejected++;x=this.good;if(x===null)return null}
      else {this.good=raw;this.highAt=null}
   }else {this.highAt=null;this.good=raw}
   this.rawg.push(x);
   if(this.rawg.length>5)this.rawg.shift();
   const n=this.rawg.slice().sort((a,b)=>a-b)[Math.floor((this.rawg.length-1)*.5)];
   this.g=this.g===null?n:this.g+(n-this.g)*(1-Math.exp(-delta/240));
   return this.g
 }
 // Each sample uses milliseconds and scalar speed in m/s. Return a bounded copy.
 speedTrace(){
    return this.hist.filter(([ms])=>ms>=this.last-10000).map(([ms,v])=>[ms-this.last,v])
 }
 trend(x,now,dt){
    if(!Number.isFinite(x)||x<0||x>1e8){this.hist=[];this.rate=null;return}
    const q=this.hist;
    q.push([now,x]);while(q.length>1&&q[1][0]<now-10000)q.shift();
    // Time-based slope for irregular transport; no differences across gaps.
    if(now-q[0][0]<150)return;
    let n=0,sum=0,ss=0,sp=0,st=0;
    for(let i=q.length-1;i>=0;i--){
       const h=(q[i][0]-now)/1000;if(h<-.30)break;
       const y=q[i][1];n++;sum+=h;ss+=h*h;sp+=y;st+=h*y
    }
    let den=n*ss-sum*sum;
    if(n<2||den<1e-7){this.rate=null;return}
    let slope=(n*st-sum*sp)/den;
    this.rate=this.rate===null?slope:this.rate+(slope-this.rate)*(1-Math.exp(-dt/95));
 }
 heading(f,now){
    const h=f.heading,s=f.speedMps;
    if(!Number.isFinite(h)||h<0||h>360){
      this.missing??=now;this.moving=this.fresh=null;
      if(now-this.missing>=500)this.bad=true;
      return
    }
    this.missing=null;
    let moved=this.lastHd==null||Math.abs((h-this.lastHd+540)%360-180)>.12;
    if(moved){
      if(this.bad){
        if(this.fresh==null||now-this.fresh>360)this.moving=now;
        this.fresh=now;
        if(now-this.moving>=1000)this.bad=false;
      }
      this.lastHd=h;this.lastHdAt=now;this.hdRef=s;
    }else if(now-this.lastHdAt>=6000&&Number.isFinite(this.hdRef)&&Number.isFinite(s)&&Math.abs(this.hdRef-s)>40){
      this.bad=true;this.moving=this.fresh=null;
    }
 }
 descent(a,v,now,valid,up){
    // Confirmed gear up: 10 m floor plus 4 s of descent, capped at 120 m.
    // A missing VSI never fabricates a sink rate. Aircraft with no known gear
    // retain the previous positive-AGL, rapid-descent test.
    const usable=Number.isFinite(v)&&Math.abs(v)<1e5;
    if(!valid||(!usable&&(!up||a>15))){
       this.risk=false;this.warnSince=this.okSince=null;return
    }
    const sink=usable?Math.max(0,-v):0;
    const enter=up?a<=Math.max(10,Math.min(120,4*sink)):a<=120&&sink>=15&&a<=4*sink;
    const leave=up?a>Math.max(15,Math.min(149,6*sink)):a>149||sink<=6||(a>25&&a>6*sink);
    if(!this.risk){
       if(enter){
          this.warnSince??=now;
          if(now-this.warnSince>=150){this.risk=true;this.warnSince=null}
       }else this.warnSince=null
    }else if(leave){
       this.okSince??=now;
       if(now-this.okSince>=250){this.risk=false;this.okSince=null}
    }else this.okSince=null
 }
 step(m,now,accepted=true){
    if(!Number.isFinite(now))return this.current;
    if(!accepted||!m){if(now-this.last>=500)this.reset();return this.current}
    const seq=m.frameSeq??m.timestamp;
    const name=[m.ship?.name,m.context?.kind,m.context?.role].join('/');
    if(now<this.last)return this.current;
    if(name!==this.owner)this.reset();
    if(now<=this.last)return this.current;
    if(seq!=null&&this.seq!=null){
      let outOfOrder;
      try{outOfOrder=BigInt(seq)<=BigInt(this.seq)}catch{outOfOrder=String(this.seq)===String(seq)}
      if(outOfOrder){if(now-this.last>=500)this.current=null;return this.current}
    }
    if(now-this.last>=500)this.reset();
    const f=m.flight, F=Number.isFinite, c=m.context;
    if(!f||!m.flags?.hasVehicle||c?.game!=='IN_GAME'||c.role!=='PILOT'||c.motion!=='SEATED'||c.op==='TURRET'||m.flags.onFoot||m.source==='offline'||['GROUND','GRAVLEV','BOAT'].includes(c.kind)||m.quantum?.state==='TRAVELING'){
       this.reset();return null
    }
    const dt=now-this.last;this.seq=seq;this.owner=name;this.last=now;
    this.load(f.gForce,now,dt);this.trend(f.speedMps,now,dt);this.heading(f,now);
    const a=f.radarAltitude,v=f.vsi;
    const good=F(a)&&a>=0&&a<=1e9,ag=good&&a>0,msl=F(f.altitude)&&Math.abs(f.altitude)<1e9;
    const atmo=F(f.atmosphere)&&f.atmosphere>=.001&&f.atmosphere<1e4;
    const low=ag&&(a<=250||(this.mode==='LOW'&&a<=350));
    const terrain=ag||msl||atmo;
    const target=low?'LOW':!terrain?'DEEP':!this.bad?'PLANET':(ag||msl)&&F(v)&&Math.abs(v)<1e5?'ALT':'DEEP';
    // Latch from the first extension packet through retraction. A missing field
    // cannot re-arm terrain, or disable it on craft that never report gear.
    if(c.gear==='RETRACTED'){this.gearInhibit=false;this.upAt=now}
    else if(['DEPLOYING','DEPLOYED','RETRACTING'].includes(c.gear))this.gearInhibit=true;
    const up=!this.gearInhibit&&now-this.upAt<500;
    this.descent(a,v,now,!this.gearInhibit&&ag&&m.flags.landed===false&&c.landingKnown!==false,up);
    if(this.mode===null&&!m.flags.landed){
       this.mode='PLANET';this.start=now
    }
    if(m.flags.landed){
       // A valid barometric height never substitutes for AGL in the terrain warning.
       const next='PARK';
       if(this.mode!==next)this.start=now;
       this.mode=next;this.pending=null;this.lastMode=null;this.switched=-Infinity;
    }else if(this.mode!==target){
       if(this.mode==='PARK'){this.mode='PLANET';this.start=now}
       if(this.pending!==target){this.pending=target;this.since=now}
       let delay=target==='LOW'?350:target==='DEEP'?2000:this.mode==='LOW'||this.mode==='DEEP'?1200:0;
       // Never let a short change of sensor availability reverse an ongoing
       // dial morph. Live figures may become unavailable without moving bays.
       if(this.mode==='LOW'&&!ag)delay=target==='DEEP'?3300:2450;
       if(this.mode==='DEEP'&&target==='LOW')delay=1000;
       const guard=target===this.lastMode?2700:1450;
       // Valid heading recovery already carries a full second of motion evidence.
       const recovered=this.mode==='ALT'&&(target==='LOW'||target==='PLANET'&&!this.bad);
       const settled=recovered||now-this.switched>=guard;
       if(this.risk||settled&&now-this.since>=delay){
          this.lastMode=this.mode;this.switched=now;
          this.mode=target;this.pending=null;this.start=now;
       }
    }else this.pending=null;
    const steady=!terrain&&this.mode==='DEEP'&&F(this.rate)&&Math.abs(this.rate)<.65&&F(this.g)&&this.g<.55&&!f.boost?.engaged&&!String(c.lamps?.misl||'').startsWith('MAJOR');
    if(steady)this.still??=now;else this.still=null;
    this.quiet=steady&&now-this.still>=8000;
    const trustworthy=!this.bad&&this.missing==null;
    const finiteV=F(v)&&Math.abs(v)<1e5;
    return this.current={mode:this.mode,since:this.start,risk:this.risk,gearInhibit:this.gearInhibit,headingValid:trustworthy,
      bearing:trustworthy?((f.heading%360)+360)%360:null,
      altitudeMSL:msl?f.altitude:null,altitudeSource:ag?'RADAR':msl?'MSL':null,
      g:this.g,acceleration:this.rate,quiet:this.quiet,agl:(ag||(good&&m.flags?.landed))?a:null,vertical:finiteV?v:null,historyLength:this.hist.length};
 }
}
if(typeof module!=='undefined'&&module.exports)module.exports={AdaptivePilot};
