'use strict';
// A measured, interrupted leg has its own exit. Sample the old projection
// from the last accepted transit, and the instrument from the *current* frame.
const QuantumInterrupt=(()=>{
 const put=(x,y,k,draw)=>{ctx.save();ctx.translate(x,y);ctx.scale(k,k);draw();ctx.restore()};
 const dash=(x,y,len,w,tint)=>ln(x-len*.19,y+len*.5,x+len*.19,y-len*.5,tint,w);
 let ash;
 DisplayTheme.watch(()=>{ash=themeColor('#65717A','#899098')});
 const dust=Array.from({length:58},(_,i)=>({a:TAU*sample(i+800),v:sample(73+i),g:sample(i+523)}));
 function dustField(u,x,y,scale,alpha){
   isolate(alpha,()=>put(x,y,scale,()=>{
     for(const p of dust){
       const r=146+p.g*87+8*u*p.v;
       dot(r*cos(p.a),r*sin(p.a),.54+1.12*p.v,p.g>.83?SIGNAL:color(HAIR,METAL,p.g))
     }
   }))
 }
 // Rotate the axis of the tunnel into the plane of the panel. Each end
 // remains a stack of projected circular sections, split at its throat.
 function throat(k,u,phase){
   const a=k*(1.241+.028*sin(4*u)),cx=sin(a),depth=cos(a);
   const tilt=-.365*k+.039*sin(3.6*u)*k;
   const gap=phase*(39+7*bell(u-.66,.13));
   const scale=1-.055*phase;
   ctx.save();ctx.rotate(tilt);ctx.scale(scale,scale);
   const point=(side,f,theta)=>{
      const axis=side*(gap+f*(151-gap));
      const R=mix(187,42+85*pow(f,1.92),k);
      const c=R*cos(theta),z=axis*depth-c*cx;
      const zScale=1320/(1320+z*k);
      return [(axis*cx+c*depth)*zScale,R*sin(theta)*zScale]
   };
   const trace=(n,start,end,get,tint,l,opacity)=>{
     if(opacity<.001)return;
     const old=ctx.globalAlpha;ctx.globalAlpha=old*cl(opacity);
     ctx.lineWidth=l;ctx.lineCap='butt';ctx.lineJoin='round';ctx.strokeStyle=tint;
     ctx.beginPath();
     for(let i=0;i<=n;i++){const p=get(mix(start,end,i/n));ctx.lineTo(p[0],p[1])}
     ctx.stroke();ctx.globalAlpha=old
   };
   const form=soft(k,.01,.52);
   for(const side of [1,-1]){
     // Hidden walls are deliberately thinner and dimmer.
     for(let j=0;j<14;j++){
       const theta=j*TAU/14+.14*u;
       const front=cos(theta)>0;
       trace(16,0,1,f=>point(side,f,theta),front?themeColor('#ABB8BD','#444B53'):ash,front?1.26:1,form*(front?.68:.32))
     }
     for(let j=0;j<=9;j++){
       const f=j/9,isMouth=j===9,lip=!j;
       const active=bell(f-(1.22-.94*u),.16);
       const col=lip?SIGNAL:isMouth?INK:color(themeColor('#88969D','#656C74'),INK,active);
       const wide=lip?4.4:isMouth?2.5:1.42+active*.76;
       const op=form*(lip||isMouth?1:.71+active*.27);
       trace(58,PI/2,PI*1.5,a=>point(side,f,a),col,wide*.74,op*(lip?.86:.52));
       trace(58,-PI/2,PI/2,a=>point(side,f,a),col,wide,op);
     }
     // Thin packets of light trace the outer surface once as it parts.
     for(let j=0;j<9;j++){
       const f=cl((u-.44)*1.33-j*.049),theta=j*TAU/9+.14*u;
       if(f>0&&f<1)trace(6,max(0,f-.18),f,t=>point(side,t,theta),j%3?INK:SIGNAL,2.2,form*sin(PI*f))
     }
     for(let j=0;j<11;j++){
       const t=sample(77+j)*2-1,l=soft(u,.36+j*.023,.87+j*.027);
       const x=side*(11+26*l)*cos(j*.37),y=t*(30+59*l);
       isolate(phase*(1-l),()=>ln(x,y,x+side*(2.4+6*l),y+t*5,SIGNAL,2))
     }
   }
   // The two hot edges never meet to suggest a completed crossing.
   ctx.restore()
 }
 // The tunnel perimeter turns into the 96 live compass bearings.
 function iris(s,u,open,shut,t){
   const f=s.v.model.flight;
   // The decorative scale must stay still with motion disabled, even
   // if the pilot is turning. Live readouts resume with the flight page.
   const heading=quiet?s.horizon.trip?.v.model.flight.heading:f.heading;
   const h=finite(heading)?heading:0;
   const dock=smo(shut,0,.91);
   const tick=soft(open,.03,.67);
   const depth=1-shut;
   const rollIn=smo(u,.089,.792);
   const cut=soft(u,.22,.65)*(1-smo(shut,.015,.88));
   const mark=quiet||noFlash?0:bell(u-.18,.094);
   const r=mix(mix(187,176,open),159,dock);
   const transform=rollIn*(1-smo(shut,.02,.85));
   const aligned={...s,boost:{},v:{...s.v,model:{...s.v.model,flight:{...f,heading:s.adaptive?s.adaptive.bearing:f.heading}}}};
   if(depth>0){
     dot(0,0,r-1,BG);
     const gap=1.15*cut;
     for(const a of [.89,PI+.89]){
       arc(0,0,r,a+gap,a+PI-gap,color(MID,HAIR,open),1.65);
       const amount=(.26+mark*.37)*soft(u,.02,.15)*(1-dock);
       if(amount>.001)arc(0,0,r,a+gap,a+gap+amount,SIGNAL,2.45+mark*1.75)
     }
     isolate(transform>.998?1:soft(transform,0,.20),()=>throat(transform,u,cut))
   }
   // A low-altitude dial or backup tape may already have opened during
   // the exit. In that case land each tick directly on its live position.
   let marks;
   if(shut>0&&s.adaptive&&FlightUI.adaptiveDeck(s,t)){
     const frame=FlightUI.frame(s,t),state=FlightUI.pilotState(frame,t);
     if(state.q){
       ctx.save();ctx.translate(-718,-270);
       marks=FlightUI.tickSource(frame,{...state,anchored:true},smo(shut,.48,.98));
       ctx.restore()
     }
   }
   for(let j=0;j<COUNT;j++){
     const theta=deg(j*3.75-h),hot=bell((mod(theta+PI,TAU)-PI),.28);
     const settle=smo(shut,hot*.11,.77+.13*hot);
     const a=theta+(1-settle)*(.36*(1-open)-.045);
     const bright=quiet||noFlash?0:bell(abs(mod(theta+PI,TAU)-PI)/PI-(u-.19)*2.47,.125)*tick;
     const tail=(j%8?4.2:10)+bright*22;
     const B=marks?.[j]||bearingStroke(aligned,j);
     const tip=mp(0,0,a,r+tail*(1-settle)),inside=mp(0,0,a,r);
     const blend=(p,v)=>[mix(p[0],v[0]-718,settle),mix(p[1],v[1]-270,settle)];
     const A=blend(tip,B.point(0)),E=blend(inside,B.point(1));
     const tint=color(color(j%8?ash:METAL,SIGNAL,bright),B.tint,settle);
     const opacity=mix((j%8?.62:.93)*tick,B.opacity,settle);
     isolate(opacity,()=>ln(...A,...E,tint,mix(j%8?1.35:2.55,B.width,settle)))
   }
   if(!marks)isolate(smo(shut,.45,.98),()=>{ctx.translate(-718,-270);compassFace(aligned)})
 }
 function clock(s,u,x,y,zoom){
   if(u>=.32||!s.horizon.trip)return;
   const {v,exit}=s.horizon.trip,n=v.model.quantum.etaSeconds;
   const clock=m=>pad(floor(m/60))+':'+pad(m%60);
   const seconds=Math.ceil(n||0),time=finite(n)?clock(seconds):'--:--';
   const h=min(seconds>=5999?76:84,29600/numw(time,100,9.5));
   const phase=cl((seconds-n+(exit-(v.transit?.etaAt??exit))/1000)/.185);
   const part=smo(u,.018,.306);
   put(x,y,zoom,()=>{
     for(const sign of [-1,1]){
       // The sloping split travels through the old colon, without rolling to zero.
       isolate(1-soft(part,.035,.976),()=>{
         const dx=sign*54*part;
         ctx.translate(dx,-dx*.22);
         ctx.beginPath();ctx.moveTo(43,-135);ctx.lineTo(-43,135);ctx.lineTo(sign*280,135);
         ctx.lineTo(sign*280,-135);ctx.closePath();ctx.clip();
         if(finite(n)&&seconds<5999&&phase<1)
           roll(clock(seconds+1),time,phase,-numw('00:00',84,9.5)/2,-43,84,INK,9.8,9.5,SIGNAL,true);
         else nums(time,0,-h/2-1,h,finite(n)?INK:MID,'center',9.8,9.5,SIGNAL)
       });
     }
     if(!s.horizon.trip.v.cue)isolate(1-soft(u,0,.137),()=>label('ETA',0,105,SIGNAL,'center',27,3.1))
   })
 }
 function route(a,u,g){
   const {left,fraction:p}=a.interruption;
   const fade=smo(u,1.44,1.843);
   const move=smo(u,1.545,2.075),split=soft(u,.035,.296);
   const x=mix(g.left,g.fx,move),right=mix(g.w-g.left,g.fr,move);
   const y=mix(g.h-(g.mobile?49:63),g.rule,move);
   const base=g.h-(g.mobile?91:118);
   const value=!finite(left)?'--':left<1000?round(left)+' m':round(left/1000).toLocaleString('en-US')+' km';
   isolate(1-fade,()=>{
     const a=base-21*fade;
     label('REMAINING',g.left,a,DIM,'left',25,2.35);
     type(value,g.left+(g.mobile?193:198),a+3,g.mobile?44:37,INK,'left',-.45,500,'B',g.w-2*g.left-355);
     if(finite(p)){
       const n=min(99,floor(100*p));
       if(g.percent)g.percent(n,a);
       else type(n+'%',g.w-g.left,a+3,43,INK,'right',.3,500)
     }
   });
   if(!finite(p)){
     isolate(move,()=>ln(x,y,right,y,HAIR,1.6));return
   }
   const at=mix(x,right,p),lift=split*(1-move);
   const seam=lift*18;
   ln(x,y,right,y,HAIR,mix(4,1.6,move));
   if(lift>0){
     ctx.save();ctx.setLineDash([8,7]);ctx.lineDashOffset=-move*14;
     isolate(lift,()=>ln(at,y,right,y,BG,5));ctx.restore()
   }
   ln(x,y,max(x,at-seam),y,color(SIGNAL,HAIR,move),mix(4,1.6,move));
   isolate(1-move,()=>{
     dot(x,y,5.6,SIGNAL);dot(right,y,5.6,MID);
     dot(at,y,12+5*lift,BG);
     dot(at,y,8*(1-lift),SIGNAL);
     isolate(lift,()=>{for(const side of [-1,1])dash(at+side*5,y,21,4.2,SIGNAL)})
   })
 }
 function title(a,u,g,ox,oy,oz){
   const {w,h,left,tall}=g,align=tall?'center':'left';
   const home=tall?w/2:left;
   const width=tall?w-2*left:min(w*.494,g.mx-left-218*g.scale);
   const size=min(tall?min(137,(g.my-197*g.scale-129)/2.36):101*g.textScale,100*width/metricWidth('INTERRUPTED',100,.24,'C',600));
   const cap=DisplayTheme.light?HorizonFace.fit('INTERRUPTED',size*.64,width-8,16):undefined;
   const y=tall?min(h*.19,g.my-197*g.scale-size*1.36):g.my-16*g.textScale;
   const rise=smo(u,.073,.560),hide=smo(u,1.461,1.768);
   const tx=home+(tall?0:155),ty=y-.99*size;
   if(a.target){
     const x=mix(ox,tx,rise),base=mix(oy-81*oz,ty,rise);
     const avail=mix(284*oz,tall?width-68:width-155,rise);
     const name=shorten(a.target,26).toUpperCase(),cap=mix(24*oz,tall?32:26,rise);
     const sz=min(cap,avail*100/metricWidth(name,100,7,'B',600));
     const off=tall?0:rise*avail/2;
     isolate(1-hide,()=>{
       const wide=metricWidth(name,max(19,sz),2.4,'B',600);
       const anchor=tall?x:x-rise*(avail-min(wide,avail))*.5+off;
       type(name,anchor,base-20*hide,max(19,sz),color(METAL,SIGNAL,rise),'center',2.4,600,'B',avail)
     });
     if(!tall)isolate(soft(u,.483,.687)*(1-hide),()=>{
       label('TARGET',left,ty-20*hide,DIM,'left',24,2.55);
       dash(left+125,ty-8-20*hide,21,2.2,MID)
     })
   }
   for(let i=0;i<2;i++){
     const k=smo(u,.264+i*.128,.694+i*.107),out=smo(u,1.5+.056*i,1.817+.056*i);
     const base=y+i*size*.98+(a.target?0:-size*.23);
     const text=i?'INTERRUPTED':'QT';
     const y0=base-size*.776;
     clip(0,y0,tall?w:g.mx-179*g.scale,size*1.01,()=>isolate(soft(k,0,.83)*(1-soft(out,.12,.94)),()=>{
       eventTitle(text,home,base+((1-k)-out)*size,size,INK,align,(i?.0024:.016)*size,600,'C',width,cap)
     }))
   }
 }
 // One pass through the real instruments. Soft shutters uncover each
 // group on its own beat, in the same coordinate system as the live UI.
 function restore(g,u,live){
   if(u<1.615)return;
   const {w,h,tall,rule,rx,ry,rz}=g;
   const top=tall?98:g.ty+92*g.k,side=g.side??w;
   const hi=tall?ry-180*rz:rule;
   const split=tall?w:rx-192*rz;
   live();
   const uncover=(x,y,width,height,start,end,down=false)=>{
     const a=soft(u,start,end);
     if(a>=1||width<=0||height<=0)return;
     if(a<=0){rect(x,y,width,height,BG);return}
     const from=down?y:y+height,delta=down?height:-height;
     const front=from+delta*(1.78*a-.78);
     const shade=ctx.createLinearGradient(0,front,0,front+.78*delta);
     shade.addColorStop(0,BG+'00');shade.addColorStop(1,BG);
     rect(x,y,width,height,shade)
   };
   uncover(0,0,side,top,1.65,1.921,true);
   uncover(0,top,split,hi-top,1.681,2.011);
   if(tall)uncover(0,hi,w,rule-hi,1.866,1.983);
   else uncover(split,top,side-split,hi-top,1.866,1.983);
   if(side<w)uncover(side,0,w-side,h,1.837,2.226,true);
   const cells=tall?2:4;
   for(let i=0;i<cells;i++){
     const lag=.042*i;
     uncover(side*i/cells,rule,side/cells+.35,h-rule,1.799+lag,2.109+lag)
   }
 }
 return function interrupt(s,t,geometry,sky,live){
   const a=s.horizon,q=a.trip?.v.model.quantum;
   const u=quiet?1.075:max(0,t-a.start*.001);
   if(u>=2.248){live();return}
   const g={w:960,h:640,left:50,ox:480,oy:299,oz:1,mx:718,my:270,scale:1,
            textScale:1,fx:50,fr:910,rule:465.8,ty:0,k:1,rx:718,ry:270,rz:1,...geometry};
   const open=smo(u,.118,.863),land=smo(u,1.497,1.964);
   const d=a.trip?max(0,(a.trip.exit-a.trip.at)*.001):2;
   const initial=smo(d,0,g.mobile?.885:.76);
   const ox=mix(g.mobile?g.origin:718,g.ox,initial),oy=mix(g.mobile?g.oy:267,g.oy,initial);
   const x=mix(mix(ox,g.mx,open),g.rx,land),y=mix(mix(oy,g.my,open),g.ry,land);
   const k=mix(mix(g.oz,g.scale,open),g.rz,land);
   rect(0,0,g.w,g.h,BG);
   restore(g,u,live);
   const cue=a.trip&&u<.21?ignitionLights({v:a.trip.v},a.trip.exit/1000):null;
   if(u<.71&&a.trip){
     const coast=.143*(1-Math.exp(-u/.143)),fade=1-smo(u,.042,.695);
     const exposure=1-smo(u,.015,.42);
     if(sky)sky(ox,oy,d+coast,q?.etaSeconds??15,fade,exposure);
     else{
       fly(t,ox,oy,d+coast,q?.etaSeconds??15,fade*soft(d,0,.54),exposure);
       zoneShade(0,126);zoneShade(435,149,true);rect(0,584,960,56,BG)
     }
   }
   if(cue)isolate(1-soft(u,0,.191),()=>{
      if(g.lights)g.lights(cue);
      else {wings(cue.eta,0);arrivalBar(cue.eta,0)}
   });
   const liveText=content({...s,key:'flight'},t);
   const labelAt=(g.mobile?65:69)+(cue?14*smo(4.5-cue.eta,0,.29)*(1-soft(u,0,.17)):0);
   const out=soft(u,1.535,1.792);
   isolate(1-out,()=>{
     Meridian.emblem(ctx,g.left+(g.mobile?19:16),labelAt-(g.mobile?10:9),g.mobile?19:18,SIGNAL,1,0);
     pageTitle('QUANTUM',g.left+(g.mobile?55:51),labelAt-19*out,INK,g.mobile?265:304,g.mobile);
     const old=content({...s,v:a.trip?.v||s.v,key:'tunnel'},t).status;
     changeLabel(old,liveText.status,g.w-g.left,labelAt,soft(u,.25,.638),'right',INK,25,2.5)
   });
   const fade=soft(u,1.94,2.12);
   isolate(1-fade,()=>route(a,u,g));
   dustField(u,x,y,k,open*(1-land)*.75);
   if(u<1.983)isolate(1-soft(u,1.863,1.983),()=>put(x,y,k,()=>iris(s,u,open,land,t)));
   isolate(soft(d,g.mobile?.34:.32,g.mobile?.79:.73),()=>clock(s,u,x,y,k));
   // Carry the split in the clock through the rotated section and into the track.
   isolate(soft(u,0,.083)*(1-smo(u,1.566,1.753)),()=>put(x,y,k,()=>{
     const pulse=bell(u-.242,.102);
     for(const sign of [-1,1])dash(sign*(7+11*pulse),0,43+107*pulse,4.5+open,SIGNAL)
   }));
   title(a,u,g,ox,oy,g.oz)
 }
})();
