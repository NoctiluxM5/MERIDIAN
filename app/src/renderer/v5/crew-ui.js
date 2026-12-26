'use strict';
// Shared crew instruments for the desktop canvas and paired displays.
const CrewUI=(()=>{
const {word}=StudioParts,{swapDeck}=FlightUI;
let EC;
DisplayTheme.watch(()=>{
 EC=SIGNAL;
});
const combine=(a,b,p)=>[mix(a[0],b[0],p),mix(a[1],b[1],p)];
function actorPicture(t,life){
 const dt=quiet?10:max(0,t-life.at*.001);
 const down=life.phase==='DOWNED',respawn=life.phase==='RESPAWN';
 const d=down?dt:10,e=down?-10:respawn?10:dt,r=respawn?dt:-10;
 const toAid=smo(d,.024,.971);
 const signalOff=smo(e,.064,1.225);
 const returnWave=smo(r,.092,1.185);
 const home=smo(r,1.645,2.866);
 const a=cl(toAid-signalOff);
 const stopped=cl(signalOff-returnWave);
 const born=cl(returnWave-home);
 const alive=1-a-stopped-born;
 return {t,d,e,r,toAid,signalOff,returnWave,home,a,stopped,born,alive}
}
function lifeHeader(s,z){
 const {t,d,e,r,toAid,signalOff,returnWave,home}=z;
 const status=s.l.status;
 const a=smo(d,0,.641)*(1-smo(r,2.15,2.96));
 const vanish=smo(e,.013,.704)*(1-smo(r,1.955,2.817));
 Meridian.emblem(ctx,66,60,18,EC,1,sin(PI*a)**2);
 word('ON FOOT','MEDICAL',101,69,a,'left',INK,INK,27,3.3,348,42,true);
 isolate(1-vanish,()=>type(status,910,69-32*vanish,25,INK,'right',2.5,600,'B',420))
}
function lifeDeck(s,z){
 const {t,d,e,r,home}=z;
 const m=s.v.model;
 const downed=cl(smo(d,.23,.826)*(1-smo(e,1.20,2.01)));
 const f=smo(e,.015,.868)*(1-smo(r,1.873,2.576));
 const bottom=1-f;
 if(bottom>.0001){
   const p=f*430;
   rect(50+p,465,860-2*p,1.5,color(HAIR,EC,sin(PI*f)*.96));
   for(let j=0;j<4;j++){
      // Remove each obsolete measurement at the death event. Only a new character
      // frame is allowed to start updating them after respawn.
      const k=smo(e,.066*j,.532+.066*j)*(1-smo(r,1.884+.11*j,2.526+.11*j));
      const x=[34,267,479,699][j];
      clip(x,483,j===3?237:219,132,()=>isolate(1-k,()=>{
        ctx.translate(0,-104*k);
        if(j===2)swapDeck(s.l.base[2],meter('HEALTH',numeric(m.vitals.health),'%',true),2,downed,t);
        else footSlot(s.l,j,t,0)
      }));
   }
 }
 const note=smo(e,.612,1.419)*(1-smo(r,.035,.558));
 if(note>0&&z.last){
   isolate(note,()=>{
     const y=452+(1-note)*27;
     label('LAST LOCATION',480,y,DIM,'center',22,2.5+(1-note)*3);
     type(z.last,480,y+56,39,INK,'center',3.2+(1-note)*3.6,500,'B',824)
   })
 }
 const location=smo(r,.428,1.03)*(1-smo(r,1.714,2.19));
 isolate(location,()=>{
    const y=497+(1-location)*26;
    type(s.l.status,480,y,36,INK,'center',3.1+(1-location)*4,500,'B',824)
 })
}
function lifeWords(s,z){
 const {t,d,e,r}=z;
 const living=(1-smo(d,0,.447))+smo(r,2.291,2.984);
 if(living>0){
   // The left hand numeral block folds away at its own top baseline.
   const q=1-living;
   clip(29,111,438,331,()=>isolate(living,()=>{
      ctx.translate(50,157-q*116);ctx.scale(1-.12*q,1-.12*q);
      ctx.translate(-50,-157);primary(s,s.l,t,0)
   }));
 }
 const need=z.direct?0:smo(d,.279,.919)*(1-smo(e,.023,.481)),aid=z.direct?0:smo(d,.15,.654)*(1-smo(e,.0,.485));
 const nx=50;
 if(need+aid>0){
   clip(35,156,510,62,()=>isolate(aid,()=>{
     label('MEDICAL AID REQUIRED',50,211+(1-aid)*47,EC,'left',24,2.46)
   }));
   clip(34,223,622,153,()=>{
     isolate(need,()=>eventTitle('INCAPACITATED',nx-4+11*(1-need),325+(1-need)*(e>0?-107:118),112,INK,'left',.24+2.75*(1-need),600,'C',602))
   })
 }
 const missing=smo(e,.402,1.123)*(1-smo(r,.018,.481));
 const born=smo(r,.394,.953)*(1-smo(r,1.767,2.257));
 clip(23,118,914,186,()=>{
    isolate(missing,()=>{
       const size=129+5*smo(e,.50,4.65);
       eventTitle('DECEASED',480,277+(e>1.223?-121:-65)*(1-missing),size,INK,'center',.7+5*(1-missing),500,'B',808)
    });
    isolate(born,()=>{
       eventTitle('REGENERATED',480,250+(r>1?-139:94)*(1-born),122,INK,'center',.45+5*(1-born),500,'B',833)
    })
 });
}
function lifeLines(s,z){
 const {t,d,e,r,toAid,signalOff,returnWave,home}=z;
 const phase=s.beats;
 const beat=bell(ang(TAU*phase,1.23),.89)+.33*bell(ang(TAU*phase,2.65),.64);
 const advance=frac(phase*.5);
 const contraction=smo(e,.0,.628),dead=smo(e,.303,1.226);
 // On the death event a flat line emerges from the rule of the medical symbol.
 // It does not assume pulse has reached zero. On respawn the flat line opens into a wave.
 for(let k=0;k<48;k++){
   const w=k/47,v=2*w-1,edge=abs(v);
   const native=form(s,t,k*2);
   const x=786,y=266;
   const delay=.183*(1-w);
   const gather=z.direct?smo(e,0,.72):smo(d,.028+delay,.802+delay);
   const crush=smo(e,.014+.158*edge,.694+.193*edge);
   const track=smo(e,.083+.078*edge,1.087-.175*edge);
   const up=smo(r,.005+.24*w,1.11+.161*w);
   const fall=smo(r,1.701+.087*(1-edge),2.559+.065*(1-w));
   const warm=abs(v)<.321;
   const sweep=bell(w-.5-.47*ang(TAU*phase,1.49),.154);
   const cast=108+5.6*beat;
   const breadth=warm?cast:cast*.319;
   const yHere=y+v*cast;
   const fromX=mix(x-breadth,713-.75*142,crush);
   const toX=mix(x+breadth,713+.75*142,crush);
   const tintDown=color(color(EC,themeColor('#FF9A62','#D74D15'),.19*(1-v)+.19*beat),WHITE,.702*sweep);
   const edgeInk=color(native.tint,z.direct?EC:tintDown,gather);
   const distance=mix(.86,2.3,w);
   const thick=mix(mix(native.width,3.44+.422*sweep+.335*beat,gather),1.54,crush);
   let alpha=mix(1,edge<.027?1:0,soft(crush,.485,.998));
   const ramp=soft(up,0,.675);
   const clipfade=smo(up,.04,.96);
   const main=k===23||k===24;
   let lineInk=color(edgeInk,EC,crush);
   lineInk=color(lineInk,native.tint,up);
   const spread=sin(PI*gather);
   const baseA=mix(fromX,50,track),baseB=mix(toX,910,track);
   const alive=soft(up,.04,.96);
   const yBase=mix(mix(yHere,y+.4*v,crush),357+v*15.4,smo(e,.156,.792));

   let body=stroke(u=>{
        const original=native.point(u);
        const xHome=original[0],yHome=original[1];
        let ax=mix(xHome,mix(baseA,baseB,u),gather);
        let ay=mix(yHome,yBase,gather)+22*spread*sin(PI*u)*sin(TAU*u+PI*w);
        const swing=bell(u-.439,.105)*bell(track-.616,.298)*sin(PI*track);
        ay+=sin((u-.43)*32)*swing*24;
        const xNew=mix(90+780*u+13*v,xHome,smo(fall,0,.82));
        const yNew=mix(374+(yHome-263)*.424,yHome,fall);
        return [mix(ax,xNew,up),mix(ay,yNew,up)]
   },lineInk,mix(thick,native.width,up),mix(alpha,1,ramp),100);
   paintLine(body)
 }
 const terminal=smo(e,.835,1.402)*(1-smo(r,0,.388));
 if(terminal>.0001){
    const sweep=smo(e,1.18,4.62);
    const gap=terminal*(18+7*sweep);
    rect(480-gap,350,gap*2,14,BG);
    ln(477.6,357+11*terminal,482.4,357-11*terminal,INK,2.5);
    // A pair of short dashes draws inward, fading once it reaches the break.
    for(let dir of [-1,1]){
       const px=480+dir*(gap+4+(420-gap)*(1-sweep));
       isolate(.86*terminal*(1-sweep),()=>ln(px,357,px+dir*min(46,sweep*520),357,WHITE,3.34))
    }
 }
}

function medical(base,t,life){
 const s={...base,key:'pulse'},z=actorPicture(t,life);
 s.l=content(s,t);s.l.status=life.place||'';
 z.last=life.phase==='RESPAWN'?life.oldPlace:life.place;
 z.direct=life.phase==='DEAD'&&life.previous!=='DOWNED';
 lifeHeader(s,z);lifeDeck(s,z);lifeLines(s,z);lifeWords(s,z)
}
// Rotate every point in model space; each flight tick becomes part of a great or small circle.
// The rings visualize activity only. They do not imply HUD bearing, range or physical location.
const ORBX=718,ORBY=266;
let orange,paper,darkGrey;
DisplayTheme.watch(()=>{
 orange=SIGNAL;
 paper='#FFFDF5';
 darkGrey=themeColor('#41494F','#B0B7BF');
});
function globePoint(psi,phi,inc,tilt,r){
 const xp=cos(psi)*cos(phi),yp=sin(phi)*cos(inc)-cos(phi)*sin(psi)*sin(inc),z=sin(phi)*sin(inc)+cos(phi)*sin(psi)*cos(inc);
 return [ORBX+r*(xp*cos(tilt)-yp*sin(tilt)),ORBY+r*(yp*cos(tilt)+xp*sin(tilt)),z]
}
function locus(a,shift,r,alpha,elev){
 const x=cos(a),y=sin(a)*elev;
 return [ORBX+shift[0]+r*(x*cos(alpha)-y*sin(alpha)),ORBY+shift[1]+r*(x*sin(alpha)+y*cos(alpha)),sin(a)]
}
function progressCase(t,e) {
 let d=t-e.start,life=e.end-e.start,exit=e.end-t;
 const adv=e.kind==='advance',done=e.kind==='finish',newC=e.kind==='track';
 const to=smo(d,0,.95),from=smo(exit,0,.874),pose=to*from;
 const pulse=smo(d,.3,1.57);
 const next=adv?smo(d,.48,1.69):+done,prior=adv?0:done?1:0;
 const landed=done?smo(d,.509,1.687):0,unfurl=done?smo(d,.85,1.85)*(1-smo(d,life-1,life-.29)):0;
 const close=done?landed:0;
 const rise=adv?smo(d,.27,1.99):+done;
 const rollup=smo(d,0,.78)*smo(exit,0,.76);
 const tilt=.40-.7*rise+sin(d*.69-.65)*.118-.98*(1-pose)+.175*pulse;
 let inc=.438+.104*sin((d-.55)*.68)+(1-to)*.94+.91*(1-from);
 if(adv)inc+=.54*sin(next*PI);
 const collapse=smo(close,.02,.981);
 const wide=mix(132,142,close);
 const punch=bell(d-1.41,.21)*adv;
 const r=(wide+4.5*punch+3.6*sin(d*1.22-1))*mix(1,.98,1-pose);
 const angle=mix(-.454,-.667,next)+.052*sin(d*1.04)+.42*(1-to)-.47*collapse;
 const slant=.30+.036*sin(d*1.27)+.05*next;
 const radius=mix(192,151,collapse);
 const pinFrom=2.35-.063*(d-1),pinTo=.68-.063*(d-1);
 const trail=newC?smo(d,.306,1.774):adv?smo(d,.587,1.754):smo(d,.28,1.3);
 const theta=newC?mix(PI,pinFrom,trail):adv?mix(pinFrom,pinTo,trail):mix(pinTo,-.731,trail);
 return {d,exit,life,newC,done,adv,to,from,pose,pulse,next,prior,landed,unfurl,close,rise,rollup,tilt,inc,collapse,r,angle,slant,radius,pinFrom,pinTo,theta,trail,punch}
}
function planet(s,z){
 const {d,exit,r,close,tilt,inc,pose,rollup,collapse}=z;
 const head=s.v.model.flight.heading??0,bend=mix(tilt,0,collapse),powTilt=mix(inc,PI*.5,collapse);
 const count=16,m=6,swirl=(1-pose)*1.19;
 const rot=deg(head);
 if(pose<.99999&&s.key==='flight'){
   const face=1-soft(pose,.095,.51);
   isolate(face,()=>clip(522,110,391,344,()=>compassFace(s)));
   isolate(1-soft(pose,.022,.291),()=>clip(560,84,315,26,()=>compassFace(s)));
 }
 // Link 16 meridian contours × 6 segments to all 96 existing compass ticks.
 const f=mod(head,360);
 if(pose>=.999)dot(ORBX,ORBY,r-.25,BG);
 const back=[],front=[];
 for(let i=0;i<96;i++){
    const k=i%count,j=floor(i/count),u=(k+.5)/count;
    const lat=mix(-PI/2+.064,PI/2-.064,u);
    const w=1.69-abs(u-.5)*.83;
    const slide=.10*(.58*sin(u*PI)+.42*(1-cos(j*TAU/6))*.5);
    const h=smo(d,slide,.895+slide)*smo(exit,.005+slide,.744+slide);
    const seg=mod(i+round(head/3.75),96),line=bearingStroke(s,seg);
    if(h<=.00001){paintLine(line);continue}
    const dir=(k%2?1:-1);
    const phi0=j*TAU/m-PI/2+.106-sin(d*.7)*.12;
    let flare=bell(d-(.5+.39*u),.239);
    let th=color(themeColor('#67747B','#868D95'),INK,.15+.67*sin(u*PI));
    const degree=cos(lat)*cos(lat);
    const blank=mix(.998,0,smo(close,.05,.89));
    const rr=mix(r,r*(.63+.37*u),collapse);
    const reach=sin(PI*h);
    let body=stroke(v=>{
       const a=phi0+TAU*v/m;
       let B=globePoint(a,lat,powTilt,bend,rr);
       const v2=mix(0,1,collapse);
       if(v2>0)B=combine(B,[ORBX+rr*cos(a),ORBY+rr*sin(a)],v2);
       if(h>.99999)return B;
       let q=deg(seg*3.75-head),dist=Math.hypot(B[0]-ORBX,B[1]-ORBY);
       let A=line.point(v),f=combine(A,B,h);
       const theta=q+swirl;
       const n=(u-.5)*.27+sin(PI*v)*.084;
       const w=reach*.35,arm=mp(ORBX,ORBY,theta+n,124+q*.25+37*u);
       return combine(f,arm,w);
    },th,w,1,22);
    const face=sin(phi0+PI/m);
    const visibility=.257+.743*soft(face,-.32,.286);
    const scan=z.adv?bell(u-(1.26-1.61*smo(d,.67,1.71)),.083):0;
    const highlight=bell(d-(.53+.525*u),.154)*.7;
    const hot=max(scan,highlight);
    let al=mix(line.opacity,blank*(visibility*(.73+degree*.225)+.036),h)*(1-.22*reach);
    let tn=color(line.tint,color(th,orange,hot),h);
    const thick=mix(line.width,(1.57+.63*degree+hot*.72)*(1-.62*collapse),h);
    Object.assign(body,{width:thick,opacity:al,tint:tn});
    (face<0?back:front).push(body)
 }
 for(let part of [...back,...front])paintLine(part);
 const reveal=soft(rollup,.28,.965);
 isolate(reveal*(1-smo(close,.22,.879)),()=>{
  arc(ORBX,ORBY,r,0,TAU,color(METAL,INK,close),1.89);
 });
}
function journey(s,z){
 const {angle,slant,theta,pinFrom,pinTo,radius,to,pose,exit,d,trail,close,newC,adv,done}=z;
 const elev=mix(slant,1,close);
 const point=a=>locus(a,[0,0],radius,angle,elev);
 const begin=PI*1.5;
 const stab=soft(d,.34,.773)*smo(exit,.075,.73);
 let cut=1-smo(close,.44,.96);
 const travel=smo(d,.347,1.044)*smo(exit,.10,.81);
 // Dim rear pass of a projected track. Only the exposed arcs show around the limb.
 isolate(stab,()=>{
  const run=1-smo(close,.48,1);
  const end=smo(travel,0,.92)*PI;
  const hidden=Math.acos(Math.sqrt(cl(((z.r/radius)**2-elev*elev)/(1-elev*elev+1e-5))));
  if(run>0)for(let k of [1,-1]){
    const start=k===1?0:PI;
    isolate(run,()=>paintLine(stroke(v=>point(start-k*v*hidden*travel),MID,2.1,.91,76)))
  }
  if(run>0&&end>.01){
    isolate(run,()=>paintLine(stroke(v=>point(v*end),BG,10,1,112)));
    isolate(run,()=>paintLine(stroke(v=>point(v*end),color(METAL,INK,travel),2.3,1,112)));
  }
  let arcStart=newC?PI:pinFrom;
  let arcEnd=min(PI,theta);
  if(adv||done)arcStart=PI;
  if(cut>0&&arcStart>arcEnd&&theta<PI&&travel>.03){
   const g=soft(travel,.55,1);
   isolate(g*cut,()=>paintLine(stroke(v=>point(mix(arcStart,arcEnd,v)),orange,3.65,1,122)));
  }
 });
 const lift=smo(d,.791,.973)*smo(exit,.665,.818);
 const touchdown=smo(d,newC?1.23:1.13,newC?1.815:1.65);
 const strength=lift*(1-smo(close,.29,.79));
 const now=point(theta);
 const dotSize=10+bell(d-(newC?1.68:1.61),.157)*4;
 if(!done&&strength>.005){
   let A=point(pinTo);
   isolate(strength*(newC?.94:1-smo(trail,.44,.97)),()=>{
     dot(A[0],A[1],8.3,BG);arc(A[0],A[1],5.2,0,TAU,INK,2.45)
   });
 }
 if(!newC&&strength>.01){
   let A=point(pinFrom);
   isolate(strength*(adv?soft(trail,.065,.6):1),()=>{
     dot(A[0],A[1],8,BG);dot(A[0],A[1],5.65,orange)
   })
 }
 isolate(strength,()=>{
   const X=now[0],Y=now[1];
   const kick=norm(d,newC?1.407:1.4,newC?2.56:2.57);
   if(kick>0&&kick<1)isolate(sin(kick*PI)**1.68,()=>arc(X,Y,21+23*kick,0,TAU,orange,2.1-.9*kick));
   dot(X,Y,dotSize+7.0,BG);dot(X,Y,dotSize,orange);
   const ff=soft(trail,.32,.973);
   if(ff>0)arc(X,Y,18+3*ff,0,TAU,orange,2.25);
 });
}
// The last orbital stroke docks on the leading end of the check.
// An opaque signal-colour field is revealed from the track along a diagonal chord.
function receipt(z){
 const {d,exit,close,r,collapse}=z;
 if(!z.done||d<.692||exit<.08)return;
 const b=smo(d,.692,1.592)*smo(exit,.086,.849);
 const lock=bell(d-1.66,.13);
 const strokeTime=smo(d,1.168,1.884);
 const decay=smo(exit,.368,.698);
 const expand=smo(d,.762,1.539);
 const X=ORBX,bend=1-expand;
 const Y=266;
 const R=(129+2.5*lock)*(.81+.19*expand)*(1-.105*(1-decay));
 const tilt=.60;
 const colorTime=smo(d,.861,1.521)*smo(exit,.242,.626);
 const L=-1.17+2.37*colorTime;
 // Quiet mechanical embossed rings, proportional to the underlying compass.
 const run=smo(d,.749,1.527)*smo(exit,.077,.872);
 const first=-.86-2.24*(1-run)+.8*(1-decay);
 isolate(b,()=>{
   ctx.translate(X,Y);
   ctx.save();
   ctx.beginPath();ctx.arc(0,0,R,0,TAU);ctx.clip();
   const edge=R*L*1.19;
   patch([[-R,-R],[edge+R*.45,-R],[edge-R*.45,R],[-R,R]],orange);
   if(colorTime<.999){ln(edge+R*.45,-R,edge-R*.45,R,INK,2.83)}
   ctx.restore();
   for(let i=0;i<2;i++){
      const col=i?INK:orange;
      const k=i===0?smo(d,.81,1.581):smo(d,.841,1.738);
      const out=smo(exit,.06,.7);
      const len=(PI-.146)*k*out;
      const start=first+PI*i+.14*sin(d*1.2);
      arc(0,0,R+22+12*(1-b),start,start+len,col,2.32);
      dot(...[cos(start+len),sin(start+len)].map(m=>m*(R+22+12*(1-b))),4.52,col)
   }
   const a=strokeTime;
   const p=[[-61,-2],[-17,42],[63,-44]];
   const v=.36;
   const A=p[0],B=combine(A,p[1],cl(a/v)),C=combine(p[1],p[2],cl((a-v)/(1-v)));
   if(a>.001&&decay>0){ctx.save();ctx.globalAlpha*=decay;ctx.scale(.94+.06*decay,.94+.06*decay);
    ctx.lineCap='butt';ctx.lineJoin='miter';ctx.strokeStyle=paper;ctx.lineWidth=9.2;ctx.beginPath();ctx.moveTo(...A);ctx.lineTo(...B);
    if(a>v)ctx.lineTo(...C);
    ctx.stroke();
    const mark=a<=v?B:C;
    const tail=sin(a*PI)**2;
    if(tail>0){
     isolate(tail,()=>dot(...mark,7,INK));
    }
    ctx.restore()
   }
   let ripple=norm(d,1.446,2.539);
   if(ripple>0&&ripple<1){
      isolate(sin(PI*ripple)**1.63,()=>{
        for(let i of [0,PI]){
         const angle=-.78+.26*ripple+i,theta=.062+ripple*.7;
         arc(0,0,156+23*ripple,angle-theta,angle+theta,color(INK,orange,ripple),2.74-1.08*ripple)
        }
      })
   }
 })
}
// A dedicated continuation of the compass pointer tracks the activation edge.
// The marker is the next action, never a reported azimuth.
function activation(z,X,Y){
 const {d,exit,done}=z;
 const enter=smo(d,.234,.992);
 const out=smo(exit,.192,.851);
 if(d<.19||exit<.125||(enter>=1&&out>=1)||done&&exit<1.2)return;
 const h=min(enter,out);
 const angle=-PI/2,move=.5-.5*cos(PI*h);
 const r0=170,r1=Math.hypot(X-718,Y-270);
 const rad=mix(r0,r1,h);
 const start=angle,end=Math.atan2(Y-270,X-718);
 let delta=ang(end,start);
 if(X<718&&delta>0)delta-=TAU;
 if(X>718&&delta<0)delta+=TAU;
 const n=18;
 const slide=p=>{
   const p0=cl(p);
   const a=start+p0*delta,r=mix(r0,r1,p0)+sin(PI*p0)*17;
   return [718+cos(a)*r,270+sin(a)*r]
 };
 const appear=smo(d,.193,.327)*smo(exit,.162,.299);
 const exitAt=1-soft(h,.931,1);
 isolate(appear*exitAt,()=>{
   for(let i=0;i<n;i++){
    const lens=.15*sin(PI*h),span=(i/n-.999);
    ln(...slide(h+lens*span),...slide(h+lens*(span+1/n)),color(themeColor('#673321','#E5C1B2'),orange,i/n),1.55+1.88*i/n);
   }
   const P=slide(h);
   dot(...P,6.9+1.78*sin(PI*h),orange);
 })
}
function flightToOrbit(s,z){
 planet(s,z);journey(s,z);
 const [X,Y]=locus(z.theta,[0,0],z.radius,z.angle,mix(z.slant,1,z.close));
 activation(z,X,Y)
}

// Canvas text is measured in its final font. Keep identifiers and destinations at
// the end of very long labels, with a grapheme fallback for unbroken words.
const cache=new Map(),segments=typeof Intl.Segmenter==='function'?new Intl.Segmenter('en',{granularity:'grapheme'}):null;
const glyphs=str=>segments?Array.from(segments.segment(str),p=>p.segment):Array.from(str);
function fitCopy(str,width,cap,minimum,lines=1,headline=false){
 const original=wording(str)||'--';
 const outlined=headline&&DisplayTheme.light&&Number.isFinite(HorizonFace.width(original.toUpperCase()));
 const text=outlined?original.toUpperCase():original,id=JSON.stringify([text,width,cap,minimum,lines,outlined]);
 if(cache.has(id))return cache.get(id);
 const punctuation=/^[、，。；！？：、）》】」』,.!?;:]/u,open=/[（《【「『(]$/u;
 const units=text.match(/[a-zA-Z0-9_+./'-]+|\s+|./gu)||[];
 let result;
 for(let px=cap;px>=minimum;px=max(minimum,px-3)){
   for(const tr of [0,-.024*px]){
     const gap=tr===0?17:11;
     const widthOf=a=>outlined?HorizonFace.width(a,px*.64,gap)+5:metricWidth(a,px,tr,'B',500);
     const rows=[];let line='',over=false;
     for(let j=0;j<units.length;j++){
       let bit=units[j];
       if(!line)bit=bit.trimStart();
       if(!bit)continue;
       const whole=line+bit;
       if(widthOf(whole)<=width){line=whole;continue}
       if(line){
         let moved='';
         if(punctuation.test(bit)||open.test(line)){
           const chars=glyphs(line);moved=chars.pop();line=chars.join('')
         }
         if(line.trim())rows.push(line.trim());
         line=moved;
         if(rows.length>=lines){over=true;break}
       }
       if(widthOf(line+bit)<=width){line=(line+bit).trimStart();continue}
       for(const ch of glyphs(bit)){
         if(widthOf(line+ch)>width){rows.push(line);line='';if(rows.length>=lines){over=true;break}}
         line+=ch
       }
       if(over)break
     }
     if(!over&&line.trim())rows.push(line.trim());
     // Prefer the complete original copy over an unnecessarily cut call sign.
     if(over&&outlined&&px===minimum&&tr<0){
       result=fitCopy(original,width,cap,minimum,lines);
       break
     }
     if(over&&px===minimum&&tr<0){
       const tail=glyphs(text);let end='';
       while(tail.length&&widthOf(tail.at(-1)+end)<width*.49)end=tail.pop()+end;
       const left=glyphs(rows.at(-1)||'');
       while(left.length&&widthOf(left.join('')+'…'+end)>width)left.pop();
       rows[rows.length-1]=left.join('').trimEnd()+'…'+end;over=false
     }
     if(!over){result={rows,px,tr,width,outlined,gap,step:px*1.055};break}
   }
   if(result||px===minimum)break
 }
 if(cache.size>144)cache.clear();
 cache.set(id,result);return result
}
function linesAt(l,x,top,col=INK){
 for(const [i,row] of l.rows.entries()){
   const y=top+l.px*.82+i*l.step;
   if(l.outlined&&HorizonFace(row,x+2,y,l.px*.64,l.width-5,col,'left',l.gap,8.75))continue;
   type(row,x,y,l.px,col,'left',l.tr,500,'B',l.width)
 }
}
function plan(c,kind){
 const finish=kind==='finish',adv=kind==='advance';
 const a=finish?'OBJECTIVES COMPLETE':adv?c.objective:c.title||c.objective;
 const b=finish||adv?c.title:c.title?c.objective:'';
 const long=metricWidth(a,42,0,'B',500)>890||metricWidth(b,32,0,'B',500)>1300;
 const width=long?559:459;
 const main=fitCopy(a,width,finish?95:adv?76:97,adv?36:39,adv?3:2,true);
 const rest=228-main.step*main.rows.length;
 const second=b?fitCopy(b,width,round(cl(rest,29,48)),27,adv||finish?2:3):null;
 const height=main.step*main.rows.length+(second?second.step*second.rows.length+19:0);
 const factor=min(1,266/height);
 return {main,second,long,width,height,factor}
}
function contract(s,t,e){
 const a=e.data,z=progressCase(quiet?e.start+(e.kind==='finish'?2.02:1.85):t,e);
 const layout=plan(a,e.kind),{main,second,long,width,height,factor}=layout;
 const k=z.rollup,edge=1-k;
 const header=z.done?'OBJECTIVES COMPLETE':z.adv?'OBJECTIVE UPDATED':'TRACKED';
 const from=e.from?plan(e.from,e.kind):layout;
 const narrow=mix(+from.long,+long,soft(z.d,0,.58))*z.pose;
 if(k<1){
   isolate(edge,()=>{primary(s,s.l,t,0);s.l.base.slice(0,4).forEach((m,i)=>footSlot(s.l,i,t,0))})
 }
 Meridian.emblem(ctx,66,60,18,EC,1,sin(PI*k)**2);
 word(s.l.page,'CONTRACT',101,69,k,'left',INK,INK,27,3.3,342,42,true);
 word(s.l.status,header,910,69,k,'right',INK,EC,24,2.32,472);
 ctx.save();ctx.translate(718+53*narrow,266);ctx.scale(1-.29*narrow,1-.29*narrow);ctx.translate(-718,-266);
 flightToOrbit(s,z);receipt(z);ctx.restore();
 isolate(k,()=>{
   const tag=z.adv?'NEXT OBJECTIVE':z.done?'VISIBLE OBJECTIVES':a.objective?'CURRENT ASSIGNMENT':'CONTRACT TRACKED';
   type(tag,50,140+22*edge,23,EC,'left',2.24,600,'B',width);
   const y=299-height*factor*.5+edge*33;
   ctx.save();ctx.translate(50,y);ctx.scale(factor,factor);
   linesAt(main,0,0);
   if(second)linesAt(second,0,main.step*main.rows.length+19,METAL);
   ctx.restore()
 });
 bottomRule();
 isolate(k,()=>{
  const total=a.total>0?a.total:null,n=Number.isInteger(a.completed)?a.completed:null;
  const prev=z.newC?0:e.from?.completed??max(0,(n||0)-1);
  const progress=total&&n!=null?cl(mix(prev,n,soft(z.d,.54,1.54))/total):null;
  label('OBJECTIVES',50,520,DIM,'left',22,2.4);
  type((n??'--')+' / '+(total??'--'),50,588,61,INK,'left',1.2,500,'B',235);
  const note=wording(a.giver);
  if(note){
   label('CONTRACTED BY',315,520,DIM,'left',21,2.1);
   linesAt(fitCopy(note,332,34,25,2),315,539,METAL)
  }
  if(progress!==null){
   const steps=min(10,total),endX=692+211*progress;
   ln(692,559,903,559,HAIR,3);ln(692,559,endX,559,EC,3.6);
   for(let j=0;j<=steps;j++){
    const x=692+211*j/steps;dot(x,559,8,BG);dot(x,559,4.5,x<=endX?EC:MID)
   }
   dot(endX,559,7.5,INK)
  }
 })
}

const CX=711,CY=266,tup=combine;
let CHALK,ASHES;
DisplayTheme.watch(()=>{
 CHALK=themeColor('#D9DFDF','#313B47');
 ASHES=themeColor('#758087','#6C7B8A');
});
const band=(x,y,r,a,b,paint,w)=>arc(x,y,r,a-PI*.5,b-PI*.5,paint,w);
function inkPoly(pt,w,ink){ctx.lineJoin='miter';ctx.lineCap='butt';ctx.beginPath();for(let v of pt)ctx.lineTo(...v);ctx.lineWidth=w;ctx.strokeStyle=ink;ctx.stroke()}
const half=[[0,-77],[11,-55],[22,-8],[66,29],[69,44],[26,35],[13,58],[0,58]];
const signSide=(a,s=1)=>a.map(([x,y])=>[x*s,y]);
const whole=half.concat(signSide(half,-1).reverse().slice(1));
const outline=new Path2D('M0 -77 L11 -55 L22 -8 L66 29 L69 44 L26 35 L13 58 L-13 58 L-26 35 L-69 44 L-66 29 L-22 -8 L-11 -55Z');
function pathSample(pts,n){
 const l=[0];
 for(let i=1;i<pts.length;i++)l.push(l.at(-1)+Math.hypot(...pts[i].map((x,j)=>x-pts[i-1][j])));
 return k=>{let d=cl(k)*l.at(-1);let index=l.findIndex(x=>x>=d);if(index<=0)return pts[0];return tup(pts[index-1],pts[index],norm(d,l[index-1],l[index]))}
}
const side=pathSample(half);
function shipLine(k,s,z,scale,origin){
 let point=side(z),p=point[0],q=point[1];
 return [origin[0]+p*k*scale*s,origin[1]+((q+13)*(.53+.47*k))*scale]
}
// The morph, silhouette and ring travel together into the fire-control dial.
function turretPose(t,plan,entry,zoom){
 const approach=smo(t,1.22,2.08);
 return {x:CX-10*(1-entry),y:mix(mix(CY,plan?312:287,entry),CY,zoom),
   r:mix(166+34*approach,78,zoom),z:mix(2.215+.435*approach,1.18,zoom),
   ring:mix(215,114,zoom)}
}
function foldWaves(t,m,s){
 if(t>=3.88)return;
 const {x,y,r,z}=m.pose;
 const s0=smo(t,1.46,1.98)*(1-smo(t,3.29,3.88));
 const gain=smo(t,1.71,2.23);
 const sh=1-smo(t,3.31,3.94);
 // 48 independent velocity-preserving wave traces settle onto the two sides of the ship.
 for(let j=0;j<48;j++){
  const sign=j<24?-1:1, u=abs((j-23.5)/23.5);
  let collapse=smo(t,.93+.167*u,1.54+.165*u),turn=smo(t,1.18+.10*(1-u),1.89+.10*(1-u));
  let newK=.043+.957*u;
  const w=form(s,m.now,j*2);
  if(!collapse){paintLine(w); continue}
  if(turn>=1)continue;
  const vel=sin(PI*collapse),spread=sin(PI*turn);
  const col=color(w.tint,color(HAIR,INK,u),turn);
  const y0=268+86*(j/47-.5);
  paintLine(stroke(f=>{
   let src=w.point(f);
   let q=(collapse*PI/2),k=f-.5,x1=361*k,y1=77*(.5-j/47)*(1-.32*sin(f*PI));
   const mid=[690+24*collapse+x1*cos(q)+y1*sin(q),266+9*collapse+x1*sin(q)-y1*cos(q)];
   const seat=m.plan?Fleet.point(m.plan,newK,sign,f,0,0):shipLine(newK,sign,f,z,[x,y]);
   // Fleet.point samples a profile at a fixed reference radius of 166.
   if(m.plan){seat[0]=x+seat[0]*r/166;seat[1]=y+seat[1]*r/166}
   const u1=tup(src,mid,collapse);
   const d=tup(u1,seat,turn);
   return [d[0]+sign*11*spread*sin(f*PI),d[1]+18*vel*sin(f*TAU+u*.8)];
  },col,mix(w.width,j===0||j===47?2.2:1.08,turn),mix(1,(.12+.54*u**2.3)*(.2+.8*(1-gain))*(1-soft(turn,.943,1)),turn),88))
 }
 if(m.plan){
  Fleet.wire(m.plan,x,y,r,s0,norm(t,1.56,2.55));return
 }
 if(s0>0){
  isolate(s0,()=>{
   ctx.translate(x,y);ctx.scale(z,z);ctx.translate(0,13);
   ctx.clip(outline);
   ctx.fillStyle=color(themeColor('#14191D','#DEE5EC'),themeColor('#181D21','#DAE1E9'),gain);ctx.fillRect(-90,-85,180,165);
   for(let i=1;i<24;i++){
     let k=.043+.957*i/23;
     let shine=bell(t-(1.69+.024*i),.143);
     for(let side of [-1,1]){
      const pts=half.map(([X,Y])=>[k*side*X,(Y+13)*(.53+.47*k)-13]);
      inkPoly(pts,(1.07+.42*shine)/z,color(color(themeColor('#242A2F','#CDD4DC'),themeColor('#465055','#A9B0B8'),k**1.5),INK,shine*.54))
     }
   }
   // Canopy, upper deck and wing seams are cut from the same flat outline.
   isolate(gain,()=>{
    patch([[0,-58],[5.5,-43],[3.2,-33],[0,-30],[-3.2,-33],[-5.5,-43]],BG);
    inkPoly([[-5.5,-43],[-3.2,-33],[0,-30],[3.2,-33],[5.5,-43]],.68,CHALK);
    for(let sign of [-1,1]){
      inkPoly(signSide([[8.2,-44],[13,-19],[12,5],[7,30],[2,43]],sign),.66,ASHES);
      inkPoly(signSide([[13,4],[32,11],[56,32]],sign),.6,CHALK);
      inkPoly(signSide([[7,30],[18,23],[45,29]],sign),.64,ASHES);
      inkPoly(signSide([[20,33],[10,47],[5,47]],sign),1.4,INK);
      inkPoly(signSide([[19,-3],[24,11]],sign),1.08,INK);
    }
    ln(0,11,0,33,CHALK,.65)
   })
  });
  isolate(s0,()=>{
   ctx.translate(x,y+13*z);ctx.scale(z,z);ctx.lineJoin='miter';ctx.lineWidth=2.6/z;ctx.strokeStyle=INK;ctx.stroke(outline)
  })
 }
}

// Slant of the boarding livery settles onto the slash of the fraction.
function edge(t,m) {
 const inju=smo(t,.924,1.747),reel=smo(t,3.12,4.17);
 let x=mix(mix(-167,465,inju),169.8,reel),tilt=mix(.336,.359,reel);
 const span=mix(809,3.45,smo(t,3.09,4.015));
 const up=mix(-2,368,smo(t,3.355,4.08)),bt=mix(642,426,smo(t,3.355,4.08));
 const px=y=>x-(y-267)*tilt;
 const wedge=(offset,u,y,v)=>[[px(y)+offset,y],[px(v)+offset,v],[px(v)+offset-u,v],[px(y)+offset-u,y]];
 const amt=1;
 if(t<4.3){
  const k=sin(PI*smo(t,.9,1.84))**2,foil=sin(PI*smo(t,3.13,4.14))**2;
  for(let j=0;j<3;j++){
   if(k>.02)patch(wedge([34,54,67][j]*k,[22,12,5][j]*k,up,bt),SIGNAL);
   if(foil>.01)isolate(foil,()=>patch(wedge(-span-(13+j*16)*foil,(14-4*j)*foil,up,bt),SIGNAL))
  }
 }
 if(amt){
  const lev=bell(m.groupAge-.31,.14);
  const paint=color(themeColor(SIGNAL,'#DEE4EB'),color(SIGNAL,themeColor('#FFD5B9','#F4C2AB'),lev),smo(t,3.91,4.89));
  patch(wedge(0,span,up+(1-amt)*29,bt-(1-amt)*29),paint)
 }
 return {px,span,reel,wedge,up,bt}
}
const lampBounds = new Map();
function centerFigures(s,x,y,h,col,w=8.6,gap=9){
 if(!/^\d+$/.test(String(s))){nums('--',x,y-h*.4,h*.8,MID,'center');return}
 const key=String(w);
 if(!lampBounds.has(key)){
    const mask=document.createElement('canvas'),r=4;
    mask.width=88*r;mask.height=120*r;
    const pen=mask.getContext('2d',{willReadFrequently:true});
    pen.setTransform(r,0,0,r,10*r,10*r);
    pen.lineWidth=w;pen.lineCap='butt';pen.lineJoin='round';
    lampBounds.set(key,digits.map(path=>{
      pen.clearRect(-10,-10,88,120);pen.stroke(path);
      const a=pen.getImageData(0,0,mask.width,mask.height).data;
      let L=1e9,R=-1,U=1e9,D=-1;
      for(let i=3;i<a.length;i+=4)if(a[i]>115){
        let q=i>>2,xx=q%mask.width, yy=floor(q/mask.width);
        L=min(L,xx);R=max(R,xx+1);U=min(U,yy);D=max(D,yy+1);
      }
      return [L/r-10,R/r-10,U/r-10,D/r-10]
    }))
 }
 const b=lampBounds.get(key);
 const run=Array.from(String(s),k=>b[+k]);
 const xL=run[0][0],xR=run.at(-1)[1]+(run.length-1)*(66+gap);
 const yT=min(...run.map(e=>e[2])),yB=max(...run.map(e=>e[3]));
 const step=min(h/100,(h>=50?145:56)/(xR-xL));
 nums(String(s),x-(xL+xR)*step*.5,y-(yT+yB)*step*.5,100*step,col,'left',w,gap)
}

function drawMedallion(m){
 const {index,hit,faces,hull}=m;
 const face=['FWD','R','AFT','L'][index];
 const name=index<0?'HULL':faces.length===1?'SHIELD':face+' SHIELD';
 const focus=sin(PI*hit)**2;
 type(name,0,-55,23,index<0?METAL:EC,'center',1.9,600,'B',142);
 const n=index<0?hull:faces[index];
 centerFigures(String(FlightDisplay.readPct(n)),0,0,69-2*focus,color(INK,METAL,focus*.65),8.55,10);
 type('%',0,73,24,METAL,'center',0,500);
 for(let side of [-1,1])ln(side*26,64,side*(46+11*hit),64,color(HAIR,SIGNAL,hit),1.75)
}
function shield(t,m){
 if(t<=2.052)return;
 const deploy=m.zoom;
 const flash0=bell(t-2.299,.138),passing=sin(deploy*PI);
 const kick=bell(m.impact-.11,.126),hit=m.hit,shield=m.faces;
 const RR=(m.plan?m.pose.ring:23+deploy*91)+2.3*flash0;
 const x=m.pose.x,y=m.plan?m.pose.y:mix(244,CY,deploy);
 const s=m.exit;
 if(t>3.11&&t<4.4){
  for(let i=0;i<3;i++){
    let k=norm(t,3.095+.104*i,4.12+.079*i);
    let r=m.plan?RR+9+(24+14*i)*k*k:20+(115+102*i)*k*k;
    let opacity=sin(PI*k)**1.25*(1-soft(t,3.86,4.138));
    isolate(opacity*(i==0?.78:.35),()=>{arc(x,y,r,0,TAU,i==0?SIGNAL:METAL,1.86-i*.24)})
  }
 }
 if(t<4.45)for(let j=0;j<4;j++){
    let k=soft(t,2.074+.024*j,2.404+.024*j)*(1-smo(t,3.493,4.207));
    const a=PI*.5*j-.706+.48*passing, b=a+1.413*k;
    if(k>0)band(x,y,RR+(1-deploy)*2.4,a,b,color(SIGNAL,INK,passing*.38),3.55-1.5*deploy)
 }
 // Shield quarters and indicators are in ship coordinates.
 for(let i=0;i<4;i++){
   let side=i*PI/2,g=i===m.index?hit:0,b=i===m.index?kick:0;
   const raw=shield.length===1?shield[0]:shield.length===2?shield[i===2?1:0]:shield[i];
   let count=(raw||0)*.24;
   const tickGate=smo(t,2.241,2.759);
   for(let j=0;j<24;j++){
    let w=(j+.5)/24,k=i*24+j,local=smo(t,3.127+.186*w,4.142+.191*w);
    let a=side+(w-.5)*1.422+(1-local)*-.06+sin(PI*local)*.355;
    const flo=cl(count-j);
    const lit=soft(t,3.507+.205*(1-w),4.138+.205*(1-w));
    const tr=bell(t-(3.696+w*.54+i*.02),.126);
    const h=j===11||j===12?24.4:14.81;
    let sz=mix((j%3===0?6.4:2.4),h,local)+tr*9.4+15*b*bell(w-.49,.22);
    let rad=RR+(1-local)*8+passing*(4.12+sin(w*PI)*3)-2.6*b;
    let width=mix(.91,3.54,local);
    let dark=color(SIGNAL,INK,lit);
    let tone=color(color(themeColor('#51595D','#8E9BA7'),BG,.44*local),color(dark,SIGNAL,max(g,tr*.93)),.27*(1-lit)+.73*(1-lit)*tr+flo*lit);
    if(t<3.575)tone=color(METAL,tone,smo(t,3.12,3.575));
    const opacity=mix((j%3===0?.89:.18)*tickGate,1,local);
    const A=mp(x,y,a,rad),B=mp(x,y,a,rad+sz);
    if(opacity>.0001)isolate(opacity,()=>ln(...A,...B,tone,width))
   }
   const power=smo(t,3.958+.038*i,4.459+.038*i);
   const A=mp(x,y,side,(i%2?172:163)-11*(1-power)+2*b);
   if(finite(shield[i]))isolate(power*(i===0?1-m.alert:1),()=>{
     centerFigures(String(FlightDisplay.readPct(shield[i])),A[0],A[1],26,color(METAL,SIGNAL,g),10,8.5)
   })
 }
 let core=smo(t,3.669,4.286)*(1-m.alert);
 const opens=norm(m.nightAge,0,.94);
 if(opens>0 && opens<1){
  // A single opening iris for turret light amplification. It encodes no range.
  const flare=sin(PI*opens)**1.3;
  for(let n=0;n<3;n++){
    const r=80+30*smo(opens,.051*n,1),ag=1.04*flare;
    for(let d of [0,PI]){
      const fr=ang(PI*.51,0)*smo(opens,.06,.963);
      const a=d+PI/2+fr+n*.033;
      isolate(flare*(.96-n*.26),()=>band(x,y,r-5*n,a-ag,a+ag,n===0?SIGNAL:METAL,2.32-.5*n))
    }
  }
 }
 if(core>0){
  isolate(core,()=>{
   ctx.translate(x,y);ctx.scale(.826+.174*core,.826+.174*core);
   drawMedallion(m)
  })
 }
 if(m.alert>.0001){
   const stretch=1+.08*(1-m.alert);
   isolate(soft(m.alert,.018,.30),()=>{
    ctx.translate(x,y);ctx.scale(stretch,stretch);
    FlightDisplay.alertCore(0,0,m.alert,m.now-m.q.incoming,m.inventory)
   })
 }
 if(m.alert>0){
  ctx.save();ctx.translate(960*(1-.83),0);ctx.scale(.83,.83);
  FlightDisplay.upperRight(m.now,1,m.q,m.inventory);ctx.restore()
 }
}
const measurements = new Map();
function typeBox(word,tracking) {
 const key=word+'|'+tracking;
 if(measurements.has(key))return measurements.get(key);
 ctx.save();ctx.font='500 120px B, "Microsoft YaHei UI", sans-serif';ctx.letterSpacing=(120*tracking)+'px';ctx.textAlign='left';ctx.textBaseline='alphabetic';
 const a=ctx.measureText(word);
 ctx.restore();
 const dim={w:(a.actualBoundingBoxRight+a.actualBoundingBoxLeft)/120,left:a.actualBoundingBoxLeft/120,asc:a.actualBoundingBoxAscent/120,desc:a.actualBoundingBoxDescent/120};
 if(measurements.size>96)measurements.clear();
 measurements.set(key,dim);return dim
}
// All sizes are based on visible pixels and a shared line height for mixed groups.
function fitRows(rows){
 const n=rows.length,single=n===1;
 const room=single?337:345,step=single?0:158/n;
 let pref=single?133:step*.71,track=single?-.044:-.032;
 const ratio=max(...rows.map(row=>typeBox(row.name,track).w))*pref/room;
 if(ratio>1)track-=min(.005,.031*(ratio-1));
 const measured=rows.map(row=>typeBox(row.name,track));
 const px=min(pref,room/max(1,...measured.map(m=>m.w)));
 return rows.map((row,i)=>{
    const met=measured[i],cy=single?232:171+step*(i+.5);
    return {...row,x:50+px*met.left,y:cy+px*(met.asc-met.desc)*.5,px,track,cy,inkw:met.w*px}
 })
}
function drawName(a,b,k,offset=0,emerge=1){
  const px=mix(a.px,b.px,k);
  const track=mix(a.track,b.track,k);
  const x=mix(a.x,b.x,k);
  const y=mix(a.y,b.y,k)+offset;
  // A micro expansion settles out of the slot. No independent zoom of the frame.
  isolate(emerge,()=>{ctx.translate(x,y);ctx.scale(px/120,px/120);
    type(a.name,0,0,120,INK,'left',track*120,500,'B',9999)});
}
function groups(bank){
 const rows=WeaponNames.group(bank).map(row=>{
   const text=wording(row.name);
   return {...row,name:text==='UNNAMED WEAPON'?'WEAPON':text||'WEAPON'}
 });
 return rows.length?fitRows(rows):[]
}
function designation(row){
 if(row.size==null)return null;
 const text=row.name.toUpperCase();
 const laser=text.match(/^(CF-\d+) (.+?) REPEATER$/);
 if(laser)return [laser[1],laser[2]];
 const gatling=text.match(/^(.+?) (GT-\d+) GATLING$/);
 return gatling?[gatling[2],gatling[1]]:null
}
function guns(m,w,gun){
 const {bank,previous:before,ready}=gun;
 const a=bank.length?groups(before):[],b=groups(bank),p=quiet?1:smo(m.groupAge,0,.65);
 const unavailable=w.available===false,unconfirmed=!unavailable&&!bank.length&&w.list?.length;
 const names=new Map(a.map(r=>[r.key,r]));
 const ok=bank.length&&ready===bank.length;
 label('GROUP',50,144,DIM,'left',21,2.1);
 type(unavailable||unconfirmed?'--':finite(w.groupIndex)?pad(w.groupIndex+1):w.preset||'--',152,144,23,INK,'left',1.5,600,'B',126);
 const pip=w.lag==null?'--':w.lag?'LAG':'LEAD';
 type((w.single?'SINGLE ':'')+'PIP  /  '+pip,468,144,21,METAL,'right',1.37,600,'B',179);
 clip(38,154,442,189,()=>{
   if(unconfirmed){
    type('GROUP UNCONFIRMED',50,232,39,INK,'left',1.2,600,'B',410);
    type(w.list.length+(w.list.length===1?' WEAPON':' WEAPONS')+' DETECTED',50,284,25,METAL,'left',1.5,600,'B',410)
   }else if(!b.length)type(unavailable?'NO WEAPON DATA':'NO ACTIVE WEAPONS',50,259,39,METAL,'left',1.2,600,'B',410);
   for(const r of b){
    const old=names.get(r.key),model=b.length===1&&designation(r);
    if(model){
     const [id,name]=model;
     isolate(!a.length||old?1:p,()=>{
      if(!DisplayTheme.light||!HorizonFace(id,50,256,68,315,INK,'left',8,10))
       type(id,47,255,97,INK,'left',-2.3,500,'B',318);
      type('×'+r.count,468,256,63,SIGNAL,'right',0,600,'B',92);
      type(name,50,308,34,METAL,'left',2.2,600,'B',300);
      type('S'+r.size,468,308,30,DIM,'right',1.7,600,'B',78)
     });
     names.delete(r.key);continue
    }
    drawName(old||r,r,p,old?0:34*(1-p),old||!a.length?1:p);
    if(b.length===1)type('×'+r.count,468,r.cy+18,55,SIGNAL,'right',.7,600,'B',68);
    else type('×'+r.count,467,r.cy+min(13,r.px*.34),min(32,113/b.length),EC,'right',.7,600,'B',52);
    names.delete(r.key)
   }
   for(const old of names.values())drawName(old,old,0,-27*p,1-p)
 });
 ln(50,350,468,350,HAIR,1.5);
 const hot=sin(p*PI);ln(50+418*p-49*hot,350,50+418*p,350,SIGNAL,2.1);
 const h=bank.length>=10?33:49;
 const age=m.now-gun.changed/1000;
 if(bank.length&&!quiet&&gun.was!=null&&age<.22&&h===49)
  roll(String(gun.was),String(ready),cl(age/.22),79-numw('0',h,8)/2,398-h/2,h,INK,9,8,INK,ready<gun.was);
 else nums(bank.length?String(ready):'--',79,398-h/2,h,INK,'center',9,8);
 nums(bank.length?String(bank.length):'--',157,398-h/2,h,METAL,'center',9,8);
 label(unavailable||unconfirmed?'NO DATA':ok?'READY':ready?'PARTIAL':'STANDBY',204,384,ok?INK:ready?EC:METAL,'left',22,2.22);
 const step=273/max(1,bank.length);
 bank.forEach((w,i)=>{
  const n=max(1,min(8,floor(step/8)));
  for(let j=0;j<n;j++){
    const x=196+i*step+j*step*.78/n;
    const {level,from,at}=gun.bars[i],k=quiet?1:smo(m.now-at/1000-j*.01,0,.165);
    const tones=[MID,SIGNAL,INK],sizes=[5,12,21],height=mix(sizes[from],sizes[level],k);
    ln(x,425,x+5,404,HAIR,2.2);
    ln(x,425,x+height*.24,425-height,color(tones[from],tones[level],k),min(3.8,step*.42))
  }
 })
}
// Reserve an inset from the live slant. The lower row is narrower.
const turretNames=new Map();
function turretName(raw){
 const name=String(raw||'').trim().replace(/\s+/g,' ')||'FIRE CONTROL';
 const key=DisplayTheme.light+'|'+name;
 if(turretNames.has(key))return turretNames.get(key);
 const model=HorizonFace.model(name);
 const outlined=DisplayTheme.light&&Number.isFinite(HorizonFace.width(model));
 const cap=60,tracking=.002;
 const measure=(text,font='B')=>outlined?HorizonFace.width(HorizonFace.model(text),38,15)+5:
   metricWidth(text,cap,tracking*cap,font,font==='C'?600:500);
 const full=measure(name);
 let lines=[name];
 if(full>350){
   let cost=Infinity;
   const words=name.split(' ');
   function split(a,b){
     const l=measure(a),r=measure(b);
     const score=max(l/350,r/318)+.12*abs(l-r)/max(l,r);
     if(score<cost){cost=score;lines=[a,b]}
   }
   for(let i=1;i<words.length;i++){
     if(/^mk$/i.test(words[i-1]))continue;
     split(words.slice(0,i).join(' '),words.slice(i).join(' '))
   }
   // Unbroken localized or custom titles can be longer than a whole line.
   if(lines.length===1&&full>475){
     const chars=Array.from(name);
     const mid=Math.round(chars.length*.52);
     if(mid>0&&mid<chars.length)split(chars.slice(0,mid).join(''),chars.slice(mid).join(''))
   }
 }
 const fit=font=>min(1,...lines.map((str,i)=>(i?318:350)/max(1,measure(str,font))));
 let size=fit('B'),font='B';
 if(!outlined&&size<.81){font='C';size=fit(font)}
 const px=cap*size;
 const face=(font==='C'?600:500)+' '+px+'px '+font+', "Microsoft YaHei UI", "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif';
 ctx.save();ctx.font=face;ctx.textBaseline='alphabetic';ctx.textAlign='left';ctx.letterSpacing=(tracking*px)+'px';
 const bounds=lines.map(str=>ctx.measureText(str));
 ctx.restore();
 const gap=lines.length===2?max(62,bounds[0].actualBoundingBoxDescent+bounds[1].actualBoundingBoxAscent+10):0;
 const rows=lines.map((str,i)=>({str,x:50+bounds[i].actualBoundingBoxLeft,y:360+i*gap}));
 const outlineSize=outlined?min(38,...lines.map((s,i)=>HorizonFace.fit(HorizonFace.model(s),38,i?310:342,15))):0;
 const layout={rows,face,tracking:tracking*px,outlineSize};
 if(turretNames.size>=32)turretNames.delete(turretNames.keys().next().value);
 turretNames.set(key,layout);
 return layout
}
function turretIntro(t,panel,ship){
 const fade=smo(t,1.19,1.76)*(1-smo(t,3.105,3.59));
 const shape=panel.wedge(0,panel.span,panel.up,panel.bt);
 ctx.save();
 ctx.beginPath();ctx.moveTo(...shape[0]);
 for(let j=1;j<shape.length;j++)ctx.lineTo(...shape[j]);
 ctx.closePath();ctx.clip();
 isolate(fade,()=>{
   ctx.translate(-21*(1-fade),0);
   if(DisplayTheme.light){
     HorizonFace('GUNNER',52,161,59,388,INK,'left',16,8);
     HorizonFace('TURRET',52,242+22*(1-fade),59,388,SIGNAL,'left',16,8);
     return
   }
   type('GUNNER',44,159,104,BG,'left',-1.56,500,'B',425);
   type('TURRET',47,253+22*(1-fade),104,WHITE,'left',-1.56,500,'B',425)
 });
 if(t>1.59&&t<3.39){
   const entry=Fleet.lookup(ship);
   const {rows,face,tracking,outlineSize}=turretName(entry?.displayName||entry?.model||ship?.name);
   ctx.font=face;ctx.letterSpacing=tracking+'px';
   ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.fillStyle=WHITE;
   rows.forEach(({str,x,y},i)=>{
     const enter=smo(t,1.59+.058*i,2.012+.058*i),exit=smo(t,3.045-.043*i,3.39-.043*i);
     const alpha=enter*(1-exit);
     isolate(alpha,()=>{
       const dx=12*(1-alpha),base=y+10*(1-enter)-9*exit;
       if(outlineSize>=14&&HorizonFace(HorizonFace.model(str),52-dx,base,outlineSize,i?310:342,WHITE,'left',15,9))return;
       ctx.fillText(str,x-dx,base)
     })
   })
 }
 ctx.restore()
}

// Carry the last on-foot readings only through the opening wipe.
function departFoot(foot,now,t){
 const lift=smo(t,.93,1.33);
 isolate(1-lift,()=>{
   ctx.translate(0,-18*lift);
   Meridian.emblem(ctx,66,60,18,SIGNAL,1,0);
   pageTitle(foot.l.page,101,69,INK,327);
   type(foot.l.status,910,69,25,INK,'right',2.5,600,'B',453)
 });
 const drop=smo(t,.97,1.42);
 isolate(1-drop,()=>{
   ctx.translate(0,18*drop);
   rect(50,465,860,1.6,HAIR);
   for(let i=0;i<4;i++)footSlot(foot.l,i,now,0)
 })
}
// The missile panel owns the corner while deployed. Live crew warnings
// replace the seat title, leaving the weapon group and shield ring intact.
function gunnerStatus(s,now){
 const {v,extra}=s,a=extra.ann;
 const vital=v.alarms.find(k=>/^(HP |HULL )/.test(k));
 if(!v.stale&&vital){
   const title=vital.replace(/^HP /,'LOW HEALTH   /   ').replace(/^HULL /,'LOW HULL   /   ');
   StudioParts.warning(title,true,now-v.alarmAt*.001)
 }else if(!v.stale&&a?.major&&!a.until){
   StudioParts.warning(StudioParts.faultCaption(a),true,now-a.since*.001)
 }else label('GUNNER',910,69,EC,'right',25,2.5)
}
function gunner(s,now,b,old){
 const {fc,gun}=b,m=s.v.model,w=m.weapons;
 const ev=fc.threat,q={incoming:(ev?.start??1e14)*.001,clear:(ev?.clear??1e14)*.001};
 const alert=!ev?0:quiet?1:span(now,q.incoming,q.incoming+.36,q.clear,q.clear+.33);
 const hit=fc.hit&&fc.hit.end>now*1000?fc.hit:null;
 const t=quiet||ev||hit||gun.interrupted?5:min(5,.93+now-gun.entered/1000);
 const raw=m.flags.shieldPowered===false?[]:m.defense.faces||[];
 const faces=raw.length===4?FlightDisplay.compassOrder.map(i=>raw[i]):raw.length===2?[raw[0],null,raw[1],null]:raw;
 const index=hit?FlightDisplay.compassOrder.indexOf(hit.index):-1;
 const k=smo(t,3.52,4.33),entry=smo(t,1,1.94),zoom=smo(t,3.12,4.29);
 const u={now,plan:gun.plan,pose:turretPose(t,gun.plan,entry,zoom),zoom,groupAge:now-gun.at*.001,nightAge:now-gun.nightAt*.001,
   q,alert,inventory:FlightDisplay.inventory(m,fc,now),index,hit:+!!hit,
   impact:hit?now-hit.tick/1000:99,hull:m.defense.hull,faces};
 if(t<3.88){
   const carry=old?.key==='pulse'&&old.v?.model&&!old.v.stale;
   const foot=carry?{...old,beats:s.beats}:{...s,key:'pulse'};
   if(t<1.62){
     foot.l=content(foot,now);
     if(carry)departFoot(foot,now,t);
     isolate(1-smo(t,1,1.62),()=>primary(foot,foot.l,now,0))
   }
   foldWaves(t,u,foot)
 }
 const panel=edge(t,u);
 if(t>1.18&&t<3.59)turretIntro(t,panel,m.ship);
 if(k>0)isolate(k,()=>{
   Meridian.emblem(ctx,66,60,18,SIGNAL,1,0);pageTitle('FIRE CONTROL',101,69);
   if(!alert)gunnerStatus(s,now);
   guns(u,w,gun);bottomRule();
   const settings=[['FIRE MODE',w.staggered==null?'--':w.staggered?'STAGGERED':'COMBINED'],
     ['LIGHT AMP',w.night==null?'--':w.night?'ON':'OFF']];
   settings.forEach(([key,val],j)=>{
    const x=50+259*j;type(key,x,520,22,DIM,'left',2.1,600,'B',230);
    type(val,x,584,41,INK,'left',.5,600,'B',228)
   });
   for(let j=0;j<2;j++){
    const x=566+199*j,tag=j?'NOISE':'DECOY';
    label(tag,x,520,DIM,'left',22,2.1);
    const n=numeric(amountOf(m,tag)),h=min(46,12800/max(1,numw(n,100,8.8)));
    nums(n,x,585-h,h,!j&&u.inventory.elapsed<.37?SIGNAL:INK,'left',10,8.8)
   }
 });
 shield(t,u);
 if(b.sync){
   isolate(.54,()=>rect(0,94,960,546,BG));
   type('SYNC',545,67,21,METAL,'center',2.6,600,'B',102)
 }
}
function draw(s,t,old){
 rect(0,0,W,H,BG);
 const b=s.brief;
 if(b.life)medical(s,t,b.life);
 else if(b.gun)gunner(s,t,b,old);
 else if(b.contract)contract({...s,l:content(s,t)},t,b.contract)
}
return {draw,fitCopy,plan,actorPicture,lifeLines,lifeHeader,lifeDeck,lifeWords}
})();
