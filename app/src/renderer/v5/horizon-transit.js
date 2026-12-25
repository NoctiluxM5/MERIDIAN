'use strict';
// Continue the last trustworthy travel ring. No independent ETA, fake distance,
// or end-of-jump timer is capable of creating a scene here.
const HorizonTransit=(()=>{
 const {path,slide,circle,dashesOn}=hzPaint;
 const pts=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));
 function header(s,sys,u,unconfirmed){
   const m=s.v.model;
   Meridian.emblem(ctx,66,60,18,SIGNAL,1,0);
   pageTitle(sys?'FLIGHT':'QUANTUM',101,69);
   const X=sys?239:289;
   ln(X,71,X+10,49,MID,2.2);
   slide(sys?'SYSTEM ENTRY':unconfirmed?'UNCONFIRMED':'ARRIVED',X+37,69,23.3,2.3,600,SIGNAL,u,'left',280);
   if(sys){
     const v=m.flight?.speedMps;
     if(finite(v)){
       nums(String(round(v)),850,43,27,INK,'right',10,9);
       type('m/s',910,69,23,METAL,'right',-.3,500)
     }
   }else{
     const fuel=m.resources?.qf;
     label(s.v.cabin?'ON FOOT':finite(fuel)?'NAV   /   Q-FUEL  '+numeric(fuel)+'%':'NAV',910,69,INK,'right',25,2.5)
   }
 }
 function stars(t,amount,cx,cy,count){
   isolate(amount,()=>{
     for(let i=0;i<count;i++){
       const w=sample(i+82),scale=(.53+.67*amount)+.047*t*w;
       let x=cx+(sample(i+882)*1080-550)*scale,y=cy+(sample(i+132)*722-360)*scale;
       if(y<91||x<4||x>956||y>636)continue;
       const light=soft(y,91,128)*(.27+.62*sample(i+221));
       dot(x,y,i%17?.56+.51*w:1.56,color(BG,i%7?METAL:SIGNAL,light))
     }
   })
 }
 function typeOn(text,x,y,maxW,base,space,k,alignment='center',drift=0){
   text=String(text||'').toUpperCase().replace(/\s+/g,' ').trim();
   if(!text||!k)return;
   // Choose the face and cap for the widest tracking in the entire reveal.
   // Near the fit limit the animated gap must not trigger a mid-word fallback.
   const peak=alignment==='left'?8:6;
   if(DisplayTheme.light){
     const cap=HorizonFace.fit(text,base*.685,maxW-22,21+peak*.77);
     if(cap>=min(base*.685*.47,31)&&HorizonFace(text,x+(alignment==='left'?8:0),y,cap,maxW-22,INK,alignment,21+drift*.77,7.4,k))return
   }
   const full=metricWidth(text,base,space,'B',500)-space;
   const factor=min(1,maxW/max(1,full+peak*max(0,[...text].length-1)));
   const h=base*factor,g=(space+drift)*factor;
   const words=[...text];
   const widths=words.map(a=>metricWidth(a,h,0,'B',500));
   const width=widths.reduce((a,b)=>a+b,0)+(words.length-1)*g;
   let pos=x-(alignment==='center'?width*.5:0);
   if(h<44||/[^A-Z0-9 ._'-]/.test(text)){
     slide(shorten(text,32),x,y,max(51,h),g,500,INK,k,alignment,maxW);
     return
   }
   for(let i=0;i<words.length;i++){
     const phase=alignment==='center'?abs(i-(words.length-1)/2)/max(1,words.length/2):i/words.length;
     const progress=soft(k,.24*phase,.78+.21*phase);
     slide(words[i],pos,y,h,0,500,INK,progress,'left',widths[i]+7);
     pos+=widths[i]+g
   }
 }
 function horizon(a,s,u,L){
   const ret=smo(u,L-.75,L),grow=smo(u,.083,.85),extent=smo(u,.24,.89);
   const t=smo(u,.09,1.83),X=480;
   const r=mix(187,149,grow)+7*t;
   const y=mix(299,283,grow)-9*t+159*ret;
   const cut=mix(447,287,extent)+115*ret;
   const crest=x=>cut+(x-X)**2/3200*(1-ret)*extent;
   const face=soft(u,.174,.425);
   if(face>0){
     ctx.save();ctx.beginPath();ctx.moveTo(0,88);ctx.lineTo(960,88);
     for(let j=0;j<=160;j++){const x=960-j*6;ctx.lineTo(x,crest(x))}
     ctx.closePath();ctx.clip();
     stars(u,face,X,y,197);
     // Flat engraved body. Parallels bow on the lit limb. No texture or glow.
     isolate(face,()=>{
       dot(X,y,r,BG);
       for(let i=0;i<96;i++){
          const angle=i/96*TAU,side=i%8===0,l=(side?12:i%4===0?6.5:3.2)*grow;
          polar(X,y,r+10,angle,r+10+l,angle,i%8?MID:INK,side?1.9:1.3)
       }
       const h=r-5;
       ctx.save();ctx.beginPath();ctx.arc(X,y,h,0,TAU);ctx.clip();
       ctx.translate(X,y);ctx.rotate(-.19+.074*t);
       const spin=soft(u,.16,1.64);
       for(let j=-14;j<=15;j++){
         const dy=j*12+8.3*spin;

         const z=dy/h;
         const w=1.8+4.2*soft(-z,-.17,.84);
         const line=pts(50,f=>{const x=(2*f-1)*h;return [x,dy+15*(1-z*z)*(1-(x/h)**2)]});
         path(line,SIGNAL,w);
       }
       // A single oblique, negative-space orbital lane.
       ctx.rotate(-.131);
       const orbital=pts(68,f=>{const x=h*(2*f-1);return [x,-44+12*spin+18*(1-(x/h)**2)]});
       path(orbital,BG,14.6);path(orbital,themeColor('#F0EBDE','#2A3846'),2.38);
       ctx.restore()
     });
     ctx.restore();
   }
   // The top of the 187-unit ETA ring becomes the outline of the body.
   const stop=PI*soft(u,.26,.63);
   arc(X,y,r,PI*.5+stop*.5,2.5*PI-stop*.5,color(MID,SIGNAL,grow),1.67+grow);
   const edge=soft(u,.09,.78)*(1-soft(u,L-.56,L-.34));
   isolate(edge,()=>{
     const margin=mix(411,0,edge)+50*ret;
     const curve=pts(144,j=>{let x=mix(margin,960-margin,j);return [x,crest(x)]});
     path(curve,BG,7);path(curve,color(SIGNAL,HAIR,ret),2.2);
     for(let i=-48;i<=48;i++){
       const p=i/48,k=soft(edge,.25*abs(p),.63+.34*abs(p))*(1-ret);
       const X=480+459*p,ang=(X-480)/1600;
       const length=(i%12===0?19:i%4===0?10:5)*k;
       const hot=bell(abs(p)-min(1,1.42*(u-.51)),.165);
       ln(X-ang*7,crest(X)+7,X-ang*(7+length),crest(X)+7+length,color(i%12?MID:INK,SIGNAL,hot),i%4===0?2.25:1.38);
     }
     const q=soft(u,.37,1.82),x=101+q*736;
     dot(x,crest(x),8,BG);dot(x,crest(x),4.3,INK);
   });
   // The first half second contains only the ring and the horizon. A late
   // actor location can confirm the title without jumping back to frame 0.
   const neutral=a.kind==='exit';
   const target=neutral?(a.target||'TRANSIT ENDED'):a.target&&!/^NO (?:JUMP|TARGET)/i.test(a.target)?a.target:'ARRIVED';
   let name=soft(u,neutral ? .54 : a.awaitPlace ? .76 : .41,a.awaitPlace?1.25:1.08)*(1-soft(u,L-.79,L-.35));
   const n=[...target].length;
   typeOn(target,480,466,832,138,n<6?18:6,name,'center',6*t);
   const sub=neutral?'TARGET   /   TRANSIT ENDED':target==='ARRIVED'?'QUANTUM TRAVEL':s.v.model.nav?.system||'QUANTUM TRAVEL';
   const z=soft(u,.64,1.19)*(1-soft(u,L-.87,L-.48));
   isolate(z,()=>{
     const w=metricWidth(sub,23.4,3.81,'B',600)*.5;
     label(sub,480,541+11*(1-z),METAL,'center',23.4,3.81);
     for(let d of [-1,1]){
       const x=480+(w+34)*d;
       ln(x,533,x+d*74*z,533,MID,1.52);dot(x+d*74*z,533,3.1,SIGNAL)
     }
   })
 }
 function satellite(x,y,r,light,ring,spin){
   if(r<.2)return;
   ctx.save();ctx.translate(x,y);ctx.rotate(spin);
   const band=(lo,hi)=>{
      circle(0,0,-.37,r*1.73,r*.34,lo,hi,BG,max(4,r*.17));
      circle(0,0,-.37,r*1.73,r*.34,lo,hi,light,max(1.37,r*.076));
      circle(0,0,-.37,r*1.49,r*.27,lo,hi,METAL,1.16)
   };
   if(ring)band(PI,TAU);
   dot(0,0,r+2.7,BG);dot(0,0,r,light);
   if(r>9){
     ctx.save();ctx.beginPath();ctx.arc(0,0,r-.44,0,TAU);ctx.clip();
     dot(.51*r,.28*r,.96*r,themeColor('#1A2126','#DAE0E6'));
     if(ring)for(let j=1;j<5;j++)ln(-r*.64,r*.137*j,r*.78,r*.12*j,MID,.85);
     ctx.restore();arc(0,0,r,0,TAU,light,1.34)
   }
   if(ring)band(0,PI);
   ctx.restore()
 }
 function system(a,s,u,L){
   const leave=soft(u,L-.99,L),wide=smo(u,.35,1.85);
   const settle=smo(u,1.08,4.54),rise=soft(u,.07,.79);
   const cx=480+113*wide+15*settle,cy=299-46*wide+9*settle;
   const tilt=-.39*wide+.12*settle,fs=mix(1,.432,wide)-.065*settle;
   const point=(r,theta)=>rotPt(cx,cy,r*cos(theta),fs*r*sin(theta),tilt);
   stars(u,rise,cx,cy,308);
   if(u<1.31&&!quiet&&(!a.trip||u>.195)){
     if(!a.trip)launchRings(cx,cy,u);
     fly(u,cx,cy,u+.31,1.8,.92*soft(u,.195,.44)*(1-soft(u,.54,1.31)));
   }
   const birth=smo(u,.27,1.38),glow=bell(u-1.18,.32);
   const orbs=[86,143,198,257,340,414,509];
   const jitter=1-settle;
   // Draw the scale around the original ETA circle before parting the rings.
   for(let j=0;j<orbs.length;j++){
     const rr=orbs[j]*(1+.055*jitter);
     const spread=smo(u,.21+j*.050,1.38+j*.098);
     const r=mix(187,rr,spread);
     const theta=-PI*.88+j*.42+2.24*(1-spread);
     const alpha=j===2?1:soft(spread,0,.31);
     const ink=[themeColor('#8B9291','#697078'),themeColor('#6D7373','#878E96'),themeColor('#BFC6C5','#373E46'),themeColor('#687176','#899098'),themeColor('#A9B5B8','#474E56'),themeColor('#758289','#798088'),themeColor('#414D54','#ACB3BB')][j];
     isolate(alpha,()=>{
       if(j===3)dashesOn(spread,z=>point(r,-PI+TAU*z),1/145,.5,MID,1.57);
       else circle(cx,cy,tilt,r,r*fs,0,TAU,ink,j===2?1.96:j===6?1.23:1.38);
       const front=theta+2*spread;
       isolate((1-spread)*rise,()=>circle(cx,cy,tilt,r,r*fs,front-1.03,front,SIGNAL,2.47));
     })
   }
   const R=42*birth+12*glow;
   isolate(rise,()=>{
     const g=ctx.createRadialGradient(cx,cy,0,cx,cy,165+94*glow);
     g.addColorStop(0,themeColor('#AB3719','#FFC299'));g.addColorStop(.29,themeColor('#B5401965','#FFB08265'));g.addColorStop(1,themeColor('#65221000','#F9B39100'));dot(cx,cy,165+94*glow,g);
     for(let n=0;n<120;n++){
       const a=n*TAU/120+.017*u,ray=(n%5===0?14:5)+10*sample(73+n);
       polar(cx,cy,R+6,a,R+6+ray*birth+glow*62*sample(11+n),a,n%5?'#BC4A23':SIGNAL,n%5?1.29:1.97)
     }
     dot(cx,cy,R+2,BG);dot(cx,cy,R,SIGNAL);
     for(let h=3;h<R;h+=5){const w=sqrt(R**2-h*h);ln(cx-w,cy+h,cx+w,cy+h,'#AD381F',.5+.055*h)}
     arc(cx,cy,R,PI,TAU,'#FFB272',1.9);
     const flash=glow*382;
     if(glow>.01)ln(cx-flash,cy,cx+flash,cy,gradient(cx-flash,cy,cx+flash,cy,[0,'#FF632800'],[.5,'#FFE4AF'],[1,'#FF632800']),3.22*glow);
   });
   const sizes=[5,13,8,12,31,46,18],start=[3.55,4.22,5.31,.24,3.65,1.055,5.34];
   for(let i=0;i<7;i++){
     const k=smo(u,.61+.09*i,1.53+.097*i);
     if(k<=0)continue;
     const a=start[i]+.22*(u-2.1)*pow(101/orbs[i],1.27)-.63*(1-k);
     const r=orbs[i]*(1+.055*jitter);
     const [x,y]=point(r,a);
     satellite(x,y,sizes[i]*k*(1+.14*settle),i===3?'#FF9359':i===4?METAL:INK,i===5,.04*settle);
   }
   // Track the inbound vessel on a single tangent, with a trailing wake.
   const nav=soft(u,.86,2.64);
   const route=a=>[32+452*a,306+76*a-60*a*a+9*settle];
   isolate(soft(u,.8,1.6),()=>{
      dashesOn(1,route,1/60,.4,themeColor('#879294','#697078'),1.65);
      const dots=pts(52,i=>route(mix(max(0,nav-.41),nav,i)));
      path(dots,SIGNAL,2.56);const [x,y]=route(nav);
      dot(x,y,13.5,BG);arc(x,y,10.1,0,TAU,SIGNAL,1.95);dot(x,y,4.1,INK)
   });
   const bottom=soft(u,.69,1.32)*(1-soft(u,L-.99,L-.46));
   const cover=ctx.createRadialGradient(197,530,95,197,530,411);
   cover.addColorStop(0,BG);cover.addColorStop(.41,BG+'DD');cover.addColorStop(1,BG+'00');
   isolate(bottom,()=>{rect(0,346,632,291,gradient(0,346,0,576,[0,BG+'00'],[.47,BG+'BB'],[1,BG+'00']));dot(197,530,411,cover)});
   slide('FROM   '+a.from,51,431,26,3.88,600,METAL,bottom,'left',435);
   typeOn(a.to,42,573,496,169,4,soft(u,.84,1.82)*(1-soft(u,L-1,L-.37)),'left',8*settle);
 }
 // The aircraft has left travel. Finish the actual last countdown on
 // the old radius before the same circumference opens into the horizon.
 function release(a,u){
   const q=a.trip.v,raw=q.model.quantum,eta=raw.etaSeconds;
   const close=smo(u,.135,.485),v=1-close;
   if(v<=0)return;
   const destination=q.transit?.dest||raw.dest||a.target||'IN TRANSIT';
   const lit=q.cue!=null&&finite(eta);
   isolate(v,()=>{
      ctx.translate(480,299-19*close);ctx.scale(1-.145*close,1-.145*close);
      type(shorten(destination,22).toUpperCase(),0,-81,24,METAL,'center',2.5,600,'B',284);
      if(finite(eta)){
        const n=Math.ceil(eta),clock=n=>pad(floor(n/60))+':'+pad(n%60);
        if(n<=1&&a.kind!=='exit')roll(clock(n),'00:00',cl(u/.218),-numw('00:00',84,9.5)/2,-43,84,INK,9.8,9.5,SIGNAL,true);
        else nums(clock(n),0,-43,min(84,29600/numw(clock(n),100,9.5)),INK,'center',9.8,9.5,SIGNAL)
      }else nums('--:--',0,-43,84,MID,'center');
      if(lit)label('ARRIVAL',0,105,SIGNAL,'center',26,2.8)
   })
 }
 return function transit(a,t,s,live,base){
   const L=(a.end-a.start)/1000,sys=a.kind==='system',age=t-a.start/1000;
   const waiting=a.kind==='exit'&&age<=.50;
   const u=quiet?(waiting?0:L*.62):cl(age,0,L);
   const turn=smo(u,L-(sys?.86:.84),L);
   const entry=a.trip?soft(u,.042,.434):soft(u,.01,.279);
   const phase=a.trip?max(0,u-.19*(1-smo(u,.23,1.24))):u;
   if(turn>0||(!a.trip&&entry<1))live();
   else if(a.trip&&entry<1&&!a.nativeExit){
     const q=a.trip,prior={...s,key:'tunnel',at:q.at,v:q.v,horizon:null,overlay:null};
     base({current:prior,old:null,p:1},q.exit/1000-.001,null);
     // Remove the previous distance before the final numeral settles.
     isolate(soft(u,.025,.163),()=>rect(0,478,960,76,BG));
     dot(480,299,191,BG)
   }
   // The departure plane and the returned instruments never share pixels.
   // Sweep out from the bottom; the upper margin is the last thing to return.
   ctx.save();
   const middle=666-720*turn,curve=x=>middle+sin(turn*PI)*((x-480)**2/2740-43);
   if(turn>0){
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(960,0);
      for(let x=960;x>=0;x-=8)ctx.lineTo(x,curve(x));
      ctx.closePath();ctx.clip()
   }
   if(!a.nativeExit)isolate(entry,()=>rect(0,0,W,H,BG));
   if(a.trip&&(!quiet||waiting))release(a,u);
   if(sys)isolate(a.trip?1:entry,()=>system(a,s,phase,L));else if(!waiting||!quiet)horizon(a,s,phase,L);
   if(a.trip?.v.cue!=null&&u<.62){
     const k=1-smo(u,.18,.62),grow=smo(phase,.083,.85),n=smo(phase,.09,1.83);
     if(sys)isolate(1-smo(u,.18,.39),()=>arc(480,299,187,0,TAU,SIGNAL,3.05));
     else isolate(k,()=>arc(480,mix(299,283,grow)-9*n,mix(187,149,grow)+7*n,0,TAU,SIGNAL,3.05))
   }
   const head=a.nativeExit?soft(u,.45,.69):sys&&a.trip?soft(u,.397,.585):a.trip?entry:soft(u,.278,.36);
   isolate(head,()=>{
      rect(0,0,960,99,gradient(0,68,0,99,[0,BG],[1,BG+'00']));
      const delayed=a.kind==='exit'||a.verified;
      header(s,sys,soft(u,delayed ? .52 : .25,delayed ? .87 : .67),a.kind==='exit')
   });
   ctx.restore();
   if(turn>0&&turn<1){
      isolate(sin(PI*turn),()=>{
        const line=pts(120,p=>[p*960,curve(p*960)]);
        path(line,BG,7);path(line,SIGNAL,2.2)
      })
   }
 }
})();
