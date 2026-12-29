// A fixed set of particles is projected along the forward axis. The length of
// each trail is the difference between its projected positions over an exposure.
const flightStars=Array.from({length:400},(_,i)=>{
  const a=(i+sample(51+i)*.85)*TAU/400;
  return {u:cos(a),v:sin(a),z:sample(201+i*3.1),f:sample(i+1414),rho:55+77*sample(i+4.3),amber:i%7===0}
})
const capture=null;
function qProgress(d){return cl(.58*norm(d,0,8)+.42*soft(d,0,8))}
function fly(t,x,y,d,eta,fade,exposureScale=1) {
  const up=soft(d,.04,.7), brake=soft(eta,-.02,.75), pace=up*brake;
  const tunnelMotion=quiet?.26:1;
  const brakeTime=cl(.86-eta,0,1);
  const distance=(d-.25*(1-Math.exp(-d*4))-.5*brakeTime**2-max(0,-eta-.14))*tunnelMotion*.64;
  const emerge=out(d,0,.52);
  const from=150*emerge+1;
  const exposure=(.015+.127*pace+.042*bell(d-.7,.35))*tunnelMotion*exposureScale;
  isolate(fade,()=>{
    // The focal point remains fixed during the cruise. Three bands move in depth.
    for(let j=0;j<4;j++){
      const z=1-frac(distance*.68+j/4);
      const r=110/(z+.075);
      const alpha=soft(r,132,218)*(1-soft(r,460,665))*soft(d,.24,.92);
      if(alpha<=.001)continue;
      isolate(alpha,()=>{
        let k=cl((r-155)/380),tint=j%3===0?SIGNAL:METAL;
        isolate(.25+.25*k,()=>arc(x,y,r,0,TAU,tint,1.1+1.65*k));
        for(let l=0;l<12;l++){
          const a=l*TAU/12;
          isolate(.73,()=>arc(x,y,r,a-.12,a+.12,tint,1.2+k*2));
          polar(x,y,r+2,a,r+7+9*k,a,tint,1.6+k)
        }
      })
    }
    for(let i=0;i<flightStars.length;i++){
      const star=flightStars[i];
      const z=1-frac(star.z+distance*(.8+.25*star.f));
      const r=star.rho/(z+.004);
      if(r<from||r>1800)continue;
      let inner=max(from,star.rho/(z+.004+exposure*(.28+.88*star.f)));
      const head=cl((r-from)/270);
      const hot=star.amber?SIGNAL:INK;
      const amp=(.22+.76*star.f)*soft(r,from,from+90)*(1-soft(inner,480,820));
      const width=.7+2.26*star.f*head;
      const xy=(radius)=>[x+star.u*radius,y+star.v*radius];
      if(r-inner<3){isolate(amp,()=>dot(...xy(r),width*.8,hot));continue}
      const m=inner*.44+r*.56;
      isolate(amp*.44,()=>ln(...xy(inner),...xy(m),hot,width*.7));
      isolate(amp,()=>ln(...xy(m),...xy(r),hot,width));
    }
  });
}
function launchRings(x,y,d){
  for(let i=0;i<7;i++){
    const index=[0,1,6,12,18,24,30][i],r0=150-2.12*index;
    const p=norm(d,i*.046,.72+i*.046);
    const r=r0/(1-p*.91);
    const tint=i===1?SIGNAL:INK;
    isolate((1-soft(r,370,680))*(1-soft(d,.76,1.02)),()=>{
        arc(x,y,r,0,TAU,tint,(index===0?2.9:1.55)*min(2.6,r/r0))
    })
  }
  isolate(1-soft(d,0,.21),()=>{
    for(let k=0;k<4;k++)polar(x,y,164,k*PI/2,144,k*PI/2,SIGNAL,3);
    ln(x-26,y,x+26,y,INK,2.8);ln(x,y-26,x,y+26,INK,2.8);dot(x,y,10,BG);dot(x,y,6,SIGNAL)
  })
}
function zoneShade(y,h,invert=false){
 const g=ctx.createLinearGradient(0,y,0,y+h);
 g.addColorStop(invert?1:0,BG);g.addColorStop(invert?.45:.6,BG);g.addColorStop(invert?0:1,BG+'00');
 rect(0,y,W,h,g);
}
const contoursShip=["M0 -24 L19 -24 L46 -9 L111 -9 L127 -30 L146 -30 L139 -9 L197 -3 L198 3 L131 8 L122 24 L92 24 L84 11 L48 11 L25 28 L0 28 Z", "M0 -16 H17 L31 -7 L21 -2 H0 Z", "M97 6 H124 L119 16 H100 Z"];
function struts(cx,y,t,down,settled){
 ctx.save();ctx.translate(cx,y);
 for(const sign of [1,-1]){
   ctx.save();ctx.scale(sign,1);
   shape(contoursShip[0],0,0,1,INK);
   shape(contoursShip[1],0,0,1,BG);
   shape(contoursShip[2],0,0,1,BG);
   ln(98,11,120,11,down<.99?SIGNAL:METAL,4.2);
   const x=51+26*down,foot=26+39*down-4*settled;
   ln(42,10,x,foot,down===1?INK:SIGNAL,5.2);
   ln(70,10,x,foot-8,down===1?INK:SIGNAL,3.4);
   ln(x-11,foot,x+17,foot,down===1?INK:SIGNAL,6.6);
   ctx.restore();
 }
 ctx.restore()
}
function orbit(x,y,rx,ry,tilt,start,end,col,l=2){
   if(ry<=0||rx<=0||end<=start)return;
   if(capture)capture.push({point:u=>{let a=mix(start,end,u);return [x+rx*cos(a)*cos(tilt)-ry*sin(a)*sin(tilt),y+rx*cos(a)*sin(tilt)+ry*sin(a)*cos(tilt)]},col,width:l});
   ctx.strokeStyle=col;ctx.lineWidth=l;ctx.lineCap='butt';ctx.beginPath();
   ctx.ellipse(x,y,rx,ry,tilt,start,end);ctx.stroke()
}
function tunnelBackdrop(s,t){
 const d=max(0,t-s.at/1000),eta=s.v.model.quantum.etaSeconds??15;
 const p=smo(d,0,.76),x=mix(718,480,p),y=mix(267,299,p);
 if(d<1)launchRings(x,y,d);
 fly(t,x,y,d,eta,soft(d,0,.54)*soft(eta,0,.33));
 zoneShade(0,126);zoneShade(435,149,true);rect(0,584,960,56,BG)
}
// Shared by the desktop and mobile clocks and the frozen interruption frame.
function qtEtaPhase(r,ms){
 return quiet||r?.etaRollAt==null?1:cl((ms-r.etaRollAt)/185)
}
// The clear cap of the existing ETA dial, in dial coordinates on both outputs.
// The forecast follows the dial's own opacity and never starts a travel cue.
const qtSkyMarks={
 DAYLIGHT:'M 5 0 A 5 5 0 1 1 -5 0 A 5 5 0 1 1 5 0 M0 -8V-11 M0 8V11 M-8 0H-11 M8 0H11 M-5.7 -5.7L-7.8 -7.8 M5.7 5.7L7.8 7.8 M5.7 -5.7L7.8 -7.8 M-5.7 5.7L-7.8 7.8',
 NIGHT:'M 1 -9.5 A 9.5 9.5 0 1 0 9.5 1 A 8 8 0 0 1 1 -9.5 Z',
 SUNRISE:'M-11 6H11 M-6 6 A6 6 0 0 1 6 6 M-9 0L-11 -2 M9 0L11 -2 M0 -4V-11 M-3.5 -7.5L0 -11L3.5 -7.5',
 SUNSET:'M-11 6H11 M-6 6 A6 6 0 0 1 6 6 M-9 0L-11 -2 M9 0L11 -2 M0 -11V-4 M-3.5 -7.5L0 -4L3.5 -7.5'
};
function qtDestinationSky(s,x,y){
 const v=s.v,m=v.model,f=m.solarForecast,q=m.quantum;
 if(!f||s.key!=='tunnel'||v.stale||v.arrivalBlocked||s.overlay||s.extra?.layer||s.extra?.ann?.major||
    q.state!=='TRAVELING'||!finite(q.etaSeconds)||q.etaSeconds<0||!(v.transit?.dest||q.dest))return;
 const {minute,phase}=f;
 if(!Number.isInteger(minute)||minute<0||minute>=1440||!Object.hasOwn(qtSkyMarks,phase))return;
 const clock=pad(floor(minute/60))+':'+pad(minute%60);
 const accent=phase==='SUNRISE'||phase==='SUNSET'?SIGNAL:METAL;
 const w=min(115,metricWidth(phase,22,1.8,'B',600)),digitsW=numw(clock,18,10);
 const left=x-(22+10+digitsW+14+w)/2;
 shape(qtSkyMarks[phase],left+11,y-126,1,accent,2);
 nums(clock,left+32,y-135,18,INK,'left',11,10);
 type(phase,left+32+digitsW+14,y-118,22,accent,'left',1.8,600,'B',w)
}
function dialFace(s,t){
 const m=s.v.model,r=s.v.transit,q=m.quantum,d=t-s.at/1000;
 const p=smo(d,0,.76),x=mix(718,480,p),y=mix(267,299,p);
 const prog=r?.first>0&&finite(q.remainingM)?cl(1-q.remainingM/r.first):null;
 const eta=s.key==='closing'?0:q.etaSeconds;
 const cue=ignitionLights(s,t);
 const inside=finite(eta)&&eta<1.35?soft(d,.015,.19):soft(d,.32,.73);
 isolate(inside,()=>{
   dot(x,y,186,BG);
   arc(x,y,187,0,TAU,MID,1.65);
   qtDestinationSky(s,x,y);
   type(shorten(r?.dest||'IN TRANSIT',22).toUpperCase(),x,y-81,24,METAL,'center',2.5,600,'B',284);
   const clock=n=>pad(floor(n/60))+':'+pad(n%60);
   const n=Math.ceil(eta||0),slide=s.key==='closing'?1:qtEtaPhase(r,t*1000);
   if(finite(eta)&&n>=5999){
     const str=clock(n),h=min(76,29600/numw(str,100,9.5));nums(str,x,y-h*.5,h,INK,'center',9.8,9.5,SIGNAL)
   }else if(finite(eta))roll(clock(n+1),clock(n),slide,x-numw('00:00',84,9.5)/2,y-43,84,INK,9.8,9.5,SIGNAL,true);
   else nums('--:--',x,y-43,84,MID,'center');
   if(cue)arrivalText(x,y+105,cue.eta,cue.hot);
   else etaCaption(s,t,x,y+105);
 });
 if(cue&&s.key!=='closing'){
   const a=cue.eta;
   isolate(1-smo(.115-a,0,.145),()=>wings(max(a,.00001),cue.hot));
   arrivalBar(a,cue.hot)
 }
}
// Split the orbit into a far and near half, masking the latitude strokes at the front limb.
function orbital(s,t,p,near){
 const d=t-s.at/1000,tilt=smo(p,0,1),x=mix(480,718,tilt),y=mix(299,267,tilt);
 const rx=187,ry=mix(187,44,tilt),angle=-.43*tilt;
 if(!near){
  orbit(x,y,rx,ry,angle,PI,TAU,color(INK,MID,tilt),2);
  if(tilt>.01)dot(x,y,123*tilt,BG)
 }else {
  orbit(x,y,rx,ry,angle,0,PI,BG,8);
  orbit(x,y,rx,ry,angle,0,PI,INK,2.7);
  const a=PI*(1.03-.81*smo(d,0,1.56));
  const tip=rotPt(x,y,rx*cos(a),ry*sin(a),angle);
  dot(...tip,12,BG);dot(...tip,7.4,WHITE)
 }
}
