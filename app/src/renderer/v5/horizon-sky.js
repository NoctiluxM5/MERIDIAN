'use strict';
const HorizonSky=(()=>{
const {V,top,slide,pullBoost,speed,path,dashesOn}=hzPaint;
const cx=718,cy=270;
let nav,previous,change,night;
function symbol(x,y,r,k){
 if(night){
   dot(x,y-10*r,19*r,METAL);dot(x+8*r,y-16*r,17*r,BG);
   dot(x+16*r,y+1*r,2.1*r,SIGNAL);return
 }
 if(nav.reference||!['SUNSET','SUNRISE'].includes(nav.phase)){
   dot(x,y-10*r,12*r,SIGNAL);
   for(let j=0;j<12;j++){const a=j*PI/6;polar(x,y-10*r,17*r,a,23*r,a,SIGNAL,2.1)}
   return
 }
 horizonGlyph(x,y,r,nav.phase==='SUNRISE'?1-k:k)
}
function hour(x,y,h,t,amt,mid=true){
  const gap=mid?9:10.5;
  const x0=x-(mid?numw('17:59',h,gap)/2:0);
  const colon=color(SIGNAL,'#FFA269',.62*bell(t-3.32,.38));
  const fmt=n=>pad(floor(n/60))+':'+pad(n%60);
  isolate(amt,()=>roll(fmt(previous),fmt(nav.minute),change,x0,y,h,INK,mid?9.8:8.6,gap,colon));
}
function horizonGlyph(x,y,a,progress){
 ctx.save();ctx.translate(x,y);ctx.scale(a,a);
 const Y=-9+15*progress;
 clip(-46,-50,92,46,()=>{
    dot(0,Y,15.7,SIGNAL);
    for(let n=-3;n<=3;n++){
      let A=n*PI/6;
      ln(...mp(0,Y,A,22),...mp(0,Y,A,n%2?28:31),SIGNAL,2.5);
    }
 });
 const length=36;
 ln(-length,1,length,1,INK,2.25);
 ln(-24-3*progress,8,24+3*progress,8,MID,1.9);
 ln(-11-3*progress,14,11+3*progress,14,HAIR,1.63);
 ctx.restore();
}
function compass(t,f,z,L,now){
 const q=V(f,t,L),p=q(.71,1.82,.07);
 if(!p)return;
 top(f,z,q(.74,1.52,.02),nav.reference?'REFERENCE':'SOLAR TIME',shorten(nav.site,19));
 rect(526,89,414,368,BG);
 const r=158,markR=r+10;
 const travel=soft(t,1.23,2.98),season=soft(t,2.01,4.91);
 const k=q(1.03,1.82,.12);
 const sweep=q(1.04,2.83,.06),angle=m=>(m/1440-.5)*TAU;
 const sunrise=angle(nav.rise??360),sunset=angle(nav.set??1080);
 const theta=mix(-PI,angle(nav.minute),sweep),ref=!!nav.reference;
 const lineAt=(i)=>{
   const angle=i*TAU/96;
   const normA=angle>PI?angle-TAU:angle;const day=!ref&&normA>=sunrise&&normA<=sunset,j=i%4===0,major=i%12===0;
   const d=Math.atan2(sin(angle),cos(angle));
   const wave=bell(d-theta,.21);
   const base=day?(major?INK:j?'#FFD5B8':'#AB836F'):(major?METAL:j?'#839097':'#515D63');
   const height=major?24:j?15:7;
   const col=color(base,SIGNAL,wave*.84);
   return lineCircle(cx,cy,angle,r,r-height-wave*6,col,major?3.3:j?2.15:1.54,1)
 };
 StudioParts.dial(f,now,p,lineAt,null);
 isolate(k,()=>{
   arc(cx,cy,markR,0,TAU,'#323A3E',1.6);
   if(!ref)arc(cx,cy,markR,sunrise-PI*.5,sunset-PI*.5,'#75331F',2.7);
   if(!ref)arc(cx,cy,markR,sunrise-PI*.5,min(theta,sunset)-PI*.5,SIGNAL,3.36);
   for(let a=0;a<4;a++){
     let A=a*PI/2,[x,y]=mp(cx,cy,A,112);
     label(['12','18','00','06'][a],x,y+7,abs(ang(theta,A))<.18?SIGNAL:a===0?INK:METAL,'center',21.5,.7)
   }
   const x0=cx-markR;
   if(!ref)dot(...mp(cx,cy,sunrise,markR),3.35,SIGNAL);
   const [x,y]=mp(cx,cy,theta,markR);
   const pulse=bell(t-3.39,.23);
   dot(x,y,12,BG);arc(x,y,10+4*pulse,0,TAU,SIGNAL,1.8);
   dot(x,y,5.9+1.4*pulse,'#FF9B5B');
 });
 const info=q(.99,1.88,.05);
 isolate(info,()=>symbol(cx,218+13*(1-info),.91,season));
 const clock=q(1.12,1.84,.05);
 clip(cx-92,237,184,58,()=>hour(cx,242+53*(1-clock),47.7,t,clock,true));
 slide(nav.phase,cx,345,nav.phase.length>7?20.5:23.4,2.3,600,SIGNAL,q(1.28,2.01,.06),'center',175);
}
// Layered polar landscape. All edges and skyline lights follow the live panel reveal.
function ridge(points,x){
 if(x<=points[0][0])return points[0][1];
 for(let i=1;i<points.length;i++){
    let a=points[i-1],b=points[i];
    if(x<=b[0])return mix(a[1],b[1],(x-a[0])/(b[0]-a[0]));
 }
 return points.at(-1)[1];
}
const Alps=[
 [[345,344],[416,349],[464,321],[497,324],[533,282],[549,290],[595,236],[611,251],[627,245],[671,290],[692,282],[762,313],[811,287],[826,290],[866,249],[875,258],[902,228],[941,299],[1000,274]],
 [[342,349],[420,350],[465,337],[506,351],[536,308],[562,316],[586,287],[609,298],[628,306],[661,334],[693,327],[750,355],[779,326],[805,329],[828,309],[863,297],[895,273],[917,299],[930,294],[985,330]],
 [[346,391],[423,398],[488,360],[500,366],[524,355],[543,356],[574,331],[629,353],[676,365],[770,368],[798,351],[826,354],[866,326],[887,331],[922,305],[964,310],[1000,332]]
];
function range(x,j,delta=0){
 const X=x+delta;
 return ridge(Alps[j],X)+2.35*cos(.177*X+j*2)+1.12*sin(X*.47)+.78*sin(X*1.13+j)+2.1*cos(X*.054-j);
}
function mountains(t,q,cy,prog,k){
 const slip=soft(t,1.02,5.79),warm=soft(t,1.8,4.96);
 // Frame is integrated into the instrument divider, with no rectangular inset.
 const shift=42*(1-prog);
 for(let j=0;j<3;j++){
   const delta=(slip-.5)*(j+1)*8;
   const lower=shift+(1-prog)*40*j;
   const y=x=>range(x,j,delta)+lower;
   let points=[];for(let x=340;x<=970;x+=2)points.push([x,y(x)]);
   const col=[['#674135','#AE5033','#78402E'],['#30282A','#5C3428','#302323'],['#16191C','#2D201E','#171A1D']][j];
   const paint=gradient(430,0,976,0,[0,col[0]],[.53,col[1]],[1,col[2]]);
   patch([...points,[970,469],[340,469]],paint);
   path(points,gradient(430,0,980,0,[0,'#37343A'],[.42,['#FFB077','#F3875A','#CA643D'][j]],[.68,['#FF9949','#E97342','#683423'][j]],[1,'#3E2C2A']),1.4-j*.18);
   // Short engraved facets, falling away from the last light.
   for(let m=0;m<115;m++){
      const x=458+4.55*m;
      const v=x<725?-1:1;
      if((y(x+1.1)-y(x-1))*v>.05)continue;
      const length=7+24*sample(m*4+74+j);
      const zz=x-3*v,yy=y(x)+1;
      isolate((j?.3:.46)*(.26+.74*sample(m+480)),()=>{
         ln(x,yy,zz-length*v*.44,yy+length,'#FFAE76',1+sample(m+32)*.8)
      })
   }
 }
 // Foreground with a needle-spired city and a moving parallax rim.
 const at=344+shift*2.1;
 for(let back=0;back<2;back++){
   const par=(.5-slip)*[21,39][back];
   const ground=at+back*16;
   for(let j=0;j<63;j++){
    let x=444+8.25*j+par,ht=(7+sample(j+83*back)*32)*(.32+.94*bell(x-708,85));
    const width=3+sample(j+367)*7;
    rect(x,ground-ht,width,ht+28,back?'#131719':'#472423');
    if(j%3===0)rect(x,ground-ht,width,1.6,back?'#B55B35':'#F59859')
   }
   rect(425,ground,550,120,'#14181C');
 }
 function skyscraper(X,h,wd,off,needle){
   let x=X+(.5-slip)*37;
   let y=at+19-h,foot=at+22;
   const tint='#0B0E11';
   const d=wd*.3;
   if(needle){
      const a=x+off*wd*.24;
      ln(a,y-needle,a,y+22,tint,2.3);
      rect(a-2.4,y-5,4.8,12,tint);dot(a,y-needle,1.48,INK)
   }
   patch([[x-wd/2,foot],[x-wd/2,y+d*1.7],[x+off*d*.3,y],[x+wd/2,y+1.5],[x+wd/2,foot]],tint);
   const side=x<724?1:-1;
   ln(x+wd*side/2,y+d*1.5,x+wd*side/2,foot-6,'#C96335',1.4);
   if(wd>14){
      rect(x-wd/2-2,y+12,wd+4,h*.19,tint);
      ln(x-wd/2-2,y+12,x+wd/2+2,y+12,'#FF9557',1.7);
      ln(x-wd*.18,y+22,x-wd*.18,foot-4,'#2A3032',1.45);
   }
   for(let u=18;u<h-6;u+=6.1){if(sample(h*u)<.38)continue;
      rect(x-2+wd*.16,y+u,wd*.23,1.5,color('#512B1D','#FF9F58',sample(u+X)))}
 }
 for(let s of [[565,40,18,1,0],[591,31,11,1,8],[630,59,22,-1,9],[649,42,11,1,19],[666,87,14,1,11],[695,114,20,1,26],[712,82,10,-1,11],[727,54,15,1,0],[763,66,18,-1,17],[781,55,10,1,0],[817,42,20,1,7],[855,27,12,-1,6]])skyscraper(...s);
 // Wind-sheltered water. Keep all reflections in the lower field.
 const shore=at+17;
 rect(411,shore,570,116,gradient(0,shore,0,463,[0,'#2D2421'],[.32,'#17191A'],[1,BG]));
 ln(450,shore,960,shore,'#5F3425',1.2);
 for(let i=0;i<150;i++){
    let u=sample(i+288),x=432+536*sample(i+949),y=shore+3+u*83;
    x+=sin(1.2*t+i*.63)*2.1;
    let s=3+sample(391+i)*15;
    const refl=bell(x-736,28+u*73);
    isolate((1-u)*(.22+.78*sample(983+i)),()=>ln(x-s,y,x+s,y,color('#555C5F','#E26332',refl),.94+refl))
 }
 for(let i=0;i<21;i++){
    const x=736+sin(i+.88*t)*(7+.62*i),y=shore+3.2+3.18*i,w=2+12*sample(i+41)+3*cos(t+i);
    isolate(.91*(1-i/21),()=>ln(x-w,y,x+w,y,'#FC7636',1.55))
 }
}
// Relief studies drawn at run time. Sky, structures and moving traffic are
// independent layers, with no bitmaps, network resources or geographic claims.
function skyline(city,t,k,night){
 const F='#101316',L='#FF9B61',p=soft(t,1.26,5.7),dx=1-p;
 const bar=(x,y,w,col=L,r=1.4)=>ln(x,y,x+w,y,col,r);
 function dash(x,y,w,ink,th=1.3){
   ln(x-w,y,x,y,gradient(x-w,y,x,y,[0,ink+'00'],[1,ink]),th);dot(x,y,1.58,INK)
 }
 function led(x,y,n,w,ink=L){
   for(let a=0;a<n;a++)if(sample(a+17*y)> .31)rect(x+w*a,y,max(1.7,w*.41),1.6,ink)
 }
 function edge(points,ink,light,weight=1.32){
   patch(points,ink);
   path(points.slice(0,-1),light,weight)
 }
 function blocks(y,spread,j,col,shine){
   const stride=j===0?9:14;
   for(let n=0;n<67;n++){
     const x=382+n*stride+dx*(j+1)*7,u=sample(82+j*3+n),v=sample(202+n);
     const w=stride*(.56+.91*u),h=6+spread*v*(.46+.54*sin(.031*x)**2),a=y-h;
     rect(x,a,w,h+79,col);if(n%3)bar(x,a,w,shine,1.32);
     if(n%4===0)ln(x+w/2,a-h*.23,x+w/2,a,shine,1.13);
     for(let z=5;z<h;z+=6)if(sample(n+z*94)>.55)led(x+2,a+z,floor(w/4),3.65,shine)
   }
 }
 function haze(cx,y,w,h,col){
    ctx.save();ctx.translate(cx,y);ctx.scale(w/h,1);
    const g=ctx.createRadialGradient(0,0,0,0,0,h);
    g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');dot(0,0,h,g);ctx.restore()
 }
 function track(y,d,clr,l){
   const point=u=>[425+u*551,y+d*(u-.48)**2];
   const curve=[];for(let i=0;i<=50;i++)curve.push(point(i/50));
   path(curve,clr,l);return point
 }
 ctx.save();ctx.translate(0,(1-k)*52);
 if(city==='LORVILLE'){
   // The industrial plateau. Terraced setbacks catch a continuous raking edge.
   haze(746,310,297,88,'#DD7331CF');
   blocks(339,61,0,'#6C3524','#BD6535');
   for(const s of [-1,1])for(let j=0;j<4;j++){
     const x=694+s*(118+j*24)+9*dx,y=251+j%2*22+25*sample(33+j);
     for(let n=0;n<9;n++){
       const u=frac(n/9+t*.136),m=u*51;
       haze(x+5+m+4*sin(u*5),y-m*.72,7+u*23,6+u*7,color('#743521','#542A1D',u)+Math.round((1-u)*102).toString(16).padStart(2,'0'))
     }
     patch([[x-2,347],[x,y],[x+7,y],[x+13,347]],'#332222');
     bar(x,y,8,L,2);bar(x-1,y+9,9,'#CB6439',3)
   }
   const offset=14*dx-5;ctx.save();ctx.translate(offset,0);
   const box=[[540,368],[574,325],[592,319],[627,235],[651,163],[664,153],[713,153],[777,294],[791,298],[820,361],[820,388],[540,388]];
   patch(box,'#1F1918');
   patch([[540,368],[574,325],[592,319],[627,235],[651,163],[664,153],[683,153],[643,336],[625,368]],'#743523');
   patch([[683,153],[713,153],[777,294],[791,298],[820,361],[748,361]],'#3D251E');
   path(box.slice(1,9),'#FFB46A',2.1);
   for(let j=0;j<16;j++){
      const a=j/16,x=652+a*60,base=587+a*196;
      ln(x,165,base,336,j%4?'#995136':'#FF9955',j%4?1.18:2.22)
   }
   for(let j=0;j<12;j++){
      const h=j*14,y=179+h;
      const left=647-h*.355,right=718+h*.47;
      bar(left,y,right-left,'#1E1717',3.3);
      if(j%3===1)bar(left,y,(right-left)*.44,'#DB773D',1.72)
   }
   patch([[659,209],[709,209],[722,264],[645,264]],'#201A19');
   for(const s of [-1,1])ln(684+s*11,216,684+s*17,257,'#F79A56',4.63);
   bar(671,237,27,'#F79A56',4);
   for(let j=0;j<4;j++)rect(659+j*10,146-j%3*5,5,10+j%3*5,'#2B201A');
   ctx.restore();
   blocks(378,65,1,'#1A191A','#C36E45');
   for(let j=0;j<9;j++){let x=463+j*64+17*dx;rect(x,367,6,56,F);ln(x-12,365,x+3,386,F,3.3)}
   track(366,-37,F,9);track(362,-37,'#CD7445',1.6);
   const r=track(359,-37,'#2D1C17',2);
   for(let n=0;n<6;n++){const [x,y]=r((t-1.24)*.174-.039*n+.19);bar(x-16,y,18,'#E5894B',3);if(n===0)dot(x+2,y,2.1,INK)}
   haze(682,395,260,39,'#AF582334');
 }else if(city==='AREA18'){
   // Stacked city canyons and two levels of traffic.
   haze(734,331,280,122,'#D1543CC0');
   blocks(345,134,0,'#69392E','#D58257');
   const spire=(x,y,w,tip,cool)=>{
     const q=cool?'#B0D5DA':'#FF9260';x+=dx*15;
     const r=w/2;
     rect(x-1.35,y-tip,2.7,tip+7,'#262126');dot(x,y-tip,1.85,q);
     rect(x-r*.53,y-6,w*.52,10,F);
     const shape=[[x-r-5,395],[x-r-5,y+71],[x-r,y+60],[x-r,y+13],[x-r*.43,y],[x+r*.74,y],[x+r,y+16],[x+r,y+52],[x+r+6,y+64],[x+r+6,395]];
     patch(shape,'#101519');path(shape.slice(2,8),q,1.6);
     patch([[x-r,y+17],[x-r*.37,y+8],[x-r*.37,394],[x-r,394]],'#2E2C2F');
     for(let a=y+23;a<371;a+=6){
       const h=sample(a*7);
       if(h>.27)bar(x-r*.9,a,w*(.38+.4*h),h>.75?q:'#67514F',h>.89?1.85:1.02);
     }
     ln(x+r*.57,y+9,x+r*.57,361,'#28272A',4.6);
     ln(x+r*.57,y+9,x+r*.57,y+67,cool?'#D2F2EF':'#FF6A33',2.3);
     if(w>30){
       rect(x-r-3,y+39,w*.39,63,F);rect(x-r,y+41,w*.29,58,cool?'#75A3AC':SIGNAL);
       for(let j=0;j<6;j++)bar(x-r+2,y+48+7*j,w*.18,F,2);
       bar(x-r-3,y+108,w+5,q,1.7)
     }
   };
   for(let v of [[508,280,28,15,1],[550,238,24,9,0],[603,202,36,24,0],[667,156,48,41,1],[697,248,18,26,0],[739,270,28,3,1],[780,208,27,12,0],[836,178,36,37,0],[869,221,15,8,1],[913,238,35,20,0]])spire(...v);
   const color2='#A9CCD3';
   blocks(399,98,1,'#0B1015','#967565');
   track(330,-77,'#131517',13);track(324,-77,'#995B50',2.36);
   track(367,139,F,13);track(363,139,color2,1.48);
   for(let j=0;j<19;j++){
      const s=j%2?1:-1,x=440+frac(.061*j+t*(.061+.013*(j%5))*s)*538;
      const y=193+sample(80+j)*132+.094*(x-740)*s;
      dash(x,y,s*(11+11*sample(j+11)),j%3?L:color2,1.53);
   }
   for(let j=0;j<8;j++){
      const f=frac(.137*j+t*.35),x=425+551*f;dash(x,359+139*(f-.48)**2,22,'#FF8040',2.5)
   }
 }else{
   // Floating platforms, hanging trusses and long, windswept cloud decks.
   function cloud(j,y,col,rate){
     let points=[],u=t*rate;
     for(let x=360;x<=983;x+=2.5){
       let a=x+u+j*36,z=6.0*sin(.031*a)+3.1*sin(a*.063)+1.4*sin(a*.101);
       let low=0;
       for(let n=0;n<9;n++){
         const d=(a-456-94*n)/50;
         low=max(low,(12+sample(81*n+j*53)*20)*Math.sqrt(max(0,1-d*d)))
       }
       points.push([x,y+z-low])
     }
     patch([...points,[982,483],[360,483]],gradient(0,y-40,0,y+39,[0,col],[1,'#261D25']));
     path(points,color(col,'#FFBF90',.52),1.55);
     for(let i=0;i<16;i++){
       const x=386+frac(sample(i+68)+u*.001)*616;
       bar(x-25,y+15*sample(i+43),27+sample(i+191)*90,color(col,'#F4B489',.25),1.45)
     }
   }
   cloud(0,300,'#C46B56',3);
   const pier=(X,Y,r,hot)=>{
     ctx.save();ctx.translate(X+dx*18*r,Y+.6*cos(.93*t+X));ctx.scale(r,r);
     const tint=hot?'#151921':'#522E2A';
     for(let q of [-1,1]){
        ln(0,64,q*84,3,tint,3);ln(q*25,42,q*65,4,'#F18761',2.4);
        ln(q*20,39,q*20,78,tint,4);ln(q*20,61,q*27,51,L,1.7);
        rect(q*19-4,-41,8,39,tint);rect(q*44-4,-22,8,21,tint);
     }
     patch([[-98,0],[-87,9],[-40,16],[-13,40],[-6,87],[0,99],[8,85],[15,41],[37,18],[82,10],[98,0]],tint);
     for(let a=0;a<2;a++){
        const w=a?60:97,z=a?-7:0;
        bar(-w,z,2*w,tint,5);bar(-w,z-3,2*w,hot?INK:L,1.72)
     }
     for(let i=-2;i<=2;i++){let y=-63+12*abs(i);rect(7*i-2,y,4,-y,tint);bar(7*i-2,y,4,L,1.4)}
     ln(0,-61,0,-92,tint,2);dot(0,-92,2,INK);
     for(let a=-86;a<86;a+=14)dot(a,5,1.33,L);
     ctx.restore()
   };
   pier(547,270,.51,false);pier(860,230,.55,false);
   cloud(1,337,'#985957',-5);
   pier(636,267,.96,true);pier(809,323,.72,true);
   const x=507+80*t;dash(x,202+4*sin(t),34,'#FFD6A3',2.35);bar(x-4,201+4*sin(t),12,INK,2.7);
   cloud(2,392,'#45323B',9);cloud(3,441,'#251F2B',14)
 }
 ctx.restore();
}

// Levski is a clock-independent portrait. The disc is an illustration,
// never a readout of Delamar's time, position or solar elevation.
function levski(t,f,z,L,now,bay){
 const q=V(f,t,L),p=q(.65,1.93,.06);
 if(!p)return;
 const land=q(.89,2.14,.06),face=q(1.06,2.29,.05),down=soft(t,2.10,4.98);
 const drift=soft(t,1.04,5.31)-.5;
 const X=724+9*drift,Y=361+(1-p)*18,R=184,W=53;
 const steel='#111416',light='#FFA168',lamp='#FFCA8A',rim='#CE6A3D';
 // Keep the bottom telemetry deck and the live speed. Only the two main bays move.
 if(!bay)top(f,z,q(.78,1.46,.03),'ARRIVAL',nav.body);
 rect(0,88,960,375,BG);
 if(bay!=='left')clip(404,89,556,374,()=>{
   function glow(x,y,r,ink){
     const g=ctx.createRadialGradient(x,y,0,x,y,r);
     g.addColorStop(0,ink);g.addColorStop(1,ink.slice(0,7)+'00');dot(x,y,r,g)
   }
   function ridge(a,col,seam,detail,depth){
     const edge=[];
     for(let j=1;j<a.length;j++){
       const [x,y]=a[j-1],[u,v]=a[j];
       for(let i=0;i<8;i++){
          const r=i/8;
          edge.push([mix(x,u,r)+drift*depth,mix(y,v,r)+(sample(13*j+i+depth)-.5)*4.3])
       }
     }
     patch([...edge,[990,490],[398,490]],col);path(edge,seam,1.21);
     for(let i=2;i<edge.length;i+=5){
       const [x,y]=edge[i],len=11+sample(i)*32;
       path([[x,y+2],[x-len*.33,y+len*.43],[x-len*.43,y+len*.81],[x-len*.6,y+len]],detail,1.03);
     }
   }
   // Backlight, ridges, then the low inhabited rim. Parallax increases toward the shaft.
   isolate(land,()=>{
     const x=768-6*drift,y=232+9*drift+21*(1-land),r=84;
     const g=ctx.createRadialGradient(x,y+53,14,x,y+53,248);
     g.addColorStop(0,'#FA652D');g.addColorStop(.45,'#8E341C');g.addColorStop(.69,'#3D1A13');g.addColorStop(1,BG);
     dot(x,y+53,248,g);
     for(let i=0;i<69;i++){
       const sx=457+sample(i+571)*515,sy=92+sample(i+908)*164;
       dot(sx,sy,i%9?.83:1.23,color(BG,INK,.19+.44*sample(i+165)))
     }
     dot(x,y,r,gradient(x,y-r,x,y+r,[0,'#FFA059'],[.47,'#FF662E'],[1,'#DD421B']));
     for(let i=-15;i<r;i+=5.25){
       const a=sqrt(r*r-i*i);ln(x-a,y+i,x+a,y+i,'#BC411E',.41+1.61*soft(i,-15,r))
     }
     arc(x,y,r,PI,TAU,'#FFDB99',1.58);
     rect(401,89,563,52,gradient(0,89,0,141,[0,BG],[1,'#090B0D00']));
     ctx.save();ctx.translate(0,(1-land)*49);
     ridge([[391,300],[478,224],[511,242],[545,210],[580,241],[620,222],[688,265],[701,260],[747,285],[786,256],[813,265],[854,226],[871,234],[902,204],[932,229],[994,196]],'#75341F','#D8723A','#9A4929',-6);
     ridge([[390,230],[473,199],[514,230],[531,224],[567,261],[590,254],[635,282],[683,276],[730,295],[782,277],[807,281],[854,249],[868,253],[905,225],[943,246],[990,220]],'#38221D','#9F5231','#553222',-12);
     ctx.translate(-6*drift,0);
     for(let j=0;j<43;j++){
       const x=451+12*j,w=9+13*sample(112+j),h=6+(20+37*abs(x-721)/270)*sample(144+j);
       const y=306-h;
       rect(x,y,w,h+27,'#211B19');rect(x,y,w,1.25,'#A45736');
       if(j%4===3){ln(x+6,y,x+6,y-15,steel,2);rect(x+5,y-17,2,2,light)}
       for(let a=0;a<4;a++)if(sample(a+31*j)>.42)rect(x+2+4*a,y+4,2,1.4,rim)
     }
     ctx.restore()
   });
   // Lift headframe, cantilever and a small control tower.
   isolate(face,()=>{
     ctx.save();ctx.translate(7*drift,38*(1-face));
     function lattice(x,y,w,h,n){
       rect(x,y,w,h,steel);
       for(let i=0;i<n;i++){
         const l=x+i*w/n,r=l+w/n;
         patch([[l+2,y+2],[r-1,y+2],[l+w/n*.5,y+h-2]],'#814227');
         ln(l,y+h,l+w/n*.5,y,steel,1.65);
       }
       rect(x,y,w,1.2,rim)
     }
     function beacon(x,y){
       const k=(quiet||noFlash) ? .6 : .42+.58*bell(t-3.24,.47);
       isolate(k,()=>{glow(x,y,12,'#FF582BC9');dot(x,y,2.15,lamp)})
     }
     // Far control tower and apron
     rect(824,228,20,89,steel);rect(829,225,3,80,'#703921');
     patch([[804,210],[859,210],[854,225],[845,234],[818,234],[809,223]],steel);
     rect(807,206,47,6,steel);rect(814,200,28,7,steel);
     rect(805,214,51,3.3,light);rect(810,222,42,1.4,rim);
     for(let i=0;i<5;i++)rect(809+10*i,212,2,9,steel);
     ln(828,202,828,173,steel,2.3);ln(837,202,837,185,steel,1.58);beacon(828,173);
     lattice(771,270,137,12,12);
     for(let i of [783,856,881]){rect(i,276,6,38,steel);ln(i+4,293,i+19,281,steel,3)}
     for(let i of [781,801,839,865,879])rect(i,288,18,22,steel);
     // Near mine head: taper the open steel legs and rake light along their edges.
     for(let side of [-1,1]){
       const x=621+side*11,u=621+side*40;
       ln(x,192,u,322,steel,14);ln(x+6,192,u+6,322,rim,1.8);
       ln(621+side*9,211,621+side*9,310,steel,4)
     }
     for(let j=0;j<4;j++){
       const y=222+j*22,w=17+j*5;
       ln(621-w,y,621+w,y,steel,4);
       ln(621-w,y,621+w+4,y+22,steel,3);ln(621+w,y,621-w-4,y+22,steel,3)
     }
     rect(609,157,23,39,steel);rect(615,149,11,14,steel);
     ln(621,155,621,127,steel,2.9);beacon(621,127);
     ln(611,156,548,204,steel,2.3);ln(631,156,743,201,steel,2.45);
     ln(630,161,691,202,steel,1.9);
     rect(605,171,32,8,steel);rect(611,173,19,2,light);
     lattice(533,199,216,14,18);
     rect(540,211,34,11,steel);rect(545,215,20,1.8,rim);
     rect(591,183,47,36,steel);rect(589,184,52,2,light);rect(595,191,33,4,light);
     for(let a=0;a<3;a++)rect(600+9*a,190,2,7,steel);
     rect(635,186,2,31,rim);rect(599,206,28,3,'#4F2C20');
     rect(713,196,22,21,steel);rect(716,199,16,2,light);beacon(748,199);
     lattice(477,279,194,13,15);rect(564,282,45,36,steel);
     for(let i=0;i<6;i++)rect(568+i*6,288,3,2,light);
     ctx.restore()
   });
   // A cutaway into the stepped mine. Each band is clipped inside the outer lip.
   isolate(land,()=>{
     ctx.save();ctx.translate(X,Y);
     rect(-340,-55,638,166,gradient(0,-56,0,71,[0,'#231811'],[.3,'#2C1D18'],[.75,'#151417'],[1,BG]));
     ln(-287,-55,294,-55,'#9E5230',1.6);
     for(let i=0;i<61;i++){
       const x=-268+i*9;
       rect(x,-52,4,1.7,sample(i+242)>.38?light:'#663926')
     }
     for(let i=0;i<46;i++){
       const x=-281+sample(i+201)*570,y=-41+sample(i+101)*102;
       rect(x,y,6+sample(i+602)*31,1.1,'#583322')
     }
     ctx.beginPath();ctx.ellipse(0,0,R,W,0,0,TAU);ctx.clip();
     rect(-R,-W,R*2,W*2,gradient(0,-W,0,W,[0,'#77351D'],[.54,'#1F1614'],[1,BG]));
     for(let i=0;i<5;i++){
       const y=-W+7+18*i,a=R-6-i*18,b=W-i*3.65;
       const k=soft(t,1.57+.30*i,2.04+.30*i);
       const level=color('#67361F','#F87936',k);
       ctx.save();ctx.translate(0,y+b);
       ctx.beginPath();ctx.ellipse(0,0,a,b,0,0,TAU);ctx.fillStyle=i===4?BG:'#110F10';ctx.fill();
       hzPaint.circle(0,0,0,a,b,PI,TAU,level,1.68);
       if(i!==4)for(let j=0;j<40;j++){
         const th=PI+(j+.5)*PI/40,x=a*cos(th),u=b*sin(th);
         rect(x,u+2,j%4?1.65:3.7,13,j%4?'#39231A':'#61321C');
         if(j%3===0)rect(x+2,u+4,3.5,1.72,color('#56311F',lamp,k))
       }
       ctx.restore()
     }
     ctx.restore();
     hzPaint.circle(X,Y,0,R,W,0,TAU,'#E07B43',2.1);
     hzPaint.circle(X,Y,0,R+12,W+7,0,PI,'#7E4029',1.4)
   });
   // Blend the landscape before laying down the moving marks. The vignette
   // stays opaque during a fade so a rectangular edge cannot appear mid-cut.
   rect(404,386,556,78,gradient(0,391,0,453,[0,'#090B0D00'],[1,BG]));
   rect(404,89,167,374,gradient(464,0,571,0,[0,BG],[.47,'#090B0DA6'],[1,'#090B0D00']));
   rect(897,89,63,374,gradient(897,0,960,0,[0,'#090B0D00'],[1,BG]));
   // The live dial's 96 marks fold into the elliptical steel rim.
   const marks=z.q&&p<1?FlightUI.tickSource(f,z,1-soft(p,0,.42)):null;
   StudioParts.dial(f,now,p,i=>{
     const a=i*TAU/96,s=sin(a),c=cos(a),major=i%4===0;
     const k=(major?15:7),hot=bell(abs(ang(a,PI*soft(t,1.54,3.37))),.42);
     return segment([X+s*(R+k),Y-c*(W+.56*k)],[X+s*(R+2),Y-c*(W+1.5)],
       color(major?light:'#B96238',INK,hot*.93),major?2.24:1.42,.58+.31*hot);
   },null,0,marks);
   isolate(face,()=>{
     const x=724+7*drift,y=247+131*down+38*(1-face);
     for(const d of [-1,1]){
       ln(x+d*4,213+38*(1-face),x+d*4,y,steel,1.72);
       if(y>308)ln(x+d*4+1,308,x+d*4+1,y,rim,.86)
     }
     rect(x-9,y-7,18,17,steel);rect(x-11,y-8,22,3,steel);rect(x-9,y+6,18,3,light);rect(x-9,y-5,18,1.25,rim);
     glow(x,y+9,12,'#FF692455');rect(x-5,y+6,10,2,INK);
   });
 });
 if(bay==='right')return;
 const fold=soft(q(.7,1.23,.05),0,1);
 // Fade the rail on its own. Translating the entire speed block here would
 // leave a second set of digits underneath the shrinking speed.
 clip(25,331,503,116,()=>isolate(1-fold,()=>{
   ctx.translate(0,41*fold);FlightUI.protectedRail(f,z)
 }));
 const kSpeed=q(.76,1.63,.09),value=f.l.value;
 if(value==='--')speed(f,kSpeed,49,352,48,27,12);
 else{
   const live=min(155,37300/max(1,numw(value,100,9.5))),small=min(48,13800/max(1,numw(value,100,9)));
   const x=mix(44,49,kSpeed),height=mix(live,small,kSpeed),baseline=mix(154+live,400,kSpeed);
   const width=nums(value,x,baseline-height,height,INK,'left',mix(8.65,10.4,kSpeed),mix(9.5,9,kSpeed));
   type('m/s',x+width+mix(22,12,kSpeed),baseline-1,mix(49,27,kSpeed),METAL,'left',-.7,500,'B')
 }
 slide('WELCOME TO',50,155,26,3.64,600,METAL,q(1.12,1.83,.07),'left',356);
 const name=q(1.22,2.06,.05);
 slide(nav.city,43,298,134.5,1.16,600,INK,name,'left',417);
 if(nav.system==='NYX'){
   const k=q(1.44,2.23,.07),x=302;
   isolate(k,()=>{
     const y=377+12*(1-k);
     ln(x-49,y-18,x-49,y+18,HAIR,1.54);
     arc(x,y,12.6,0,TAU,SIGNAL,1.9);
     hzPaint.circle(x,y,-.48,23,6.62,0,TAU,SIGNAL,1.8);
     const a=PI*(.95+1.1*down);
     dot(x+20.4*cos(a)+3*sin(a),y-10.5*cos(a)+6*sin(a),3.02,INK)
   });
   slide('NYX',x+40,388,26,2.78,600,SIGNAL,k,'left',100)
 }
}

function sky(t,f,z,L,now,bay){
 const q=V(f,t,L),p=q(.73,1.86,.08);
 if(p===0)return;
 const v=q(.84,1.67,.11),land=q(.91,2.19,.04),tint=q(1.13,2.27,.04),sun=q(1.00,1.83,.03);
 top(f,z,q(.78,1.46,.03),'LOCAL TIME',nav.body);
 rect(0,88,960,375,BG);
 // The 96 marks migrate to the corona. The lower half is occluded by the land.
 const sunMove=soft(t,1.69,5.22),season=night?.08:nav.phase==='SUNSET'?sunMove:nav.phase==='SUNRISE'?1-sunMove:.26-.23*sunMove,x=mix(718,736,p),y=mix(270,224+111*season,p);
 const radius=91+8*season;
 if(bay!=='left')clip(388,89,572,374,()=>{
   if(land>0)isolate(land,()=>{
       const lum=ctx.createRadialGradient(x,y+31,10,x,y+31,273);
       lum.addColorStop(0,'#FC682B');lum.addColorStop(.4,'#7D2B17');lum.addColorStop(.64,'#361811');lum.addColorStop(.83,'#18100F');lum.addColorStop(1,BG);
       isolate(night?.10:1,()=>dot(x,y+31,274,lum));
       for(let j=0;j<70;j++){
         let u=423+sample(191+j)*570,V=88+sample(592+j)*214;
         dot(u,V,(j%6?.84:1.36)*(1+season*.18),color(BG,INK,sample(24+j)*.57*(.24+season*.64)));
       }
       for(let i=0;i<20;i++){
          let w=14+95*sample(i+93),xc=376+570*sample(i+324)+t*6.1,Y=197+130*sample(i+15);
          isolate(.07+.11*sample(i+90),()=>ln(xc-w*.45,Y,xc+w*.55,Y,gradient(xc-w*.45,0,xc+w*.55,0,[0,'#FC5C2200'],[.67,'#F96935'],[1,'#FC5C2200']),.9+1.72*sample(i+810)))
       }
       rect(385,89,580,54,gradient(0,89,0,143,[0,BG],[1,'#090B0D00']));
   });
   StudioParts.dial(f,now,p,(j)=>{
      const a=j/96*TAU;
      const major=j%4===0;
      const size=major?(j%12===0?26:15):5.4;
      const heat=bell(soft(t,1.46,2.84)*TAU-a,.65);
      return lineCircle(x,y,a,radius+10+size+14*heat,radius+10,major?'#FFA15D':'#F57537',major?1.73:1.28,.28+.25*(major?1:0)+.38*heat)
   },null);
   isolate(sun,()=>{
     const r=radius*(.4+.6*sun);
     if(night){arc(x,y,r,0,TAU,MID,1.5);dot(x,y,r*.68,METAL);dot(x+r*.23,y-r*.15,r*.63,BG);return}
     const face=gradient(0,y-r,0,y+r,[0,color('#FFDB94','#FF9148',season)],[.49,color('#FF7837','#FD5325',season)],[1,'#EF431C']);
     dot(x,y,r,face);
     for(let j=-.28*r;j<r;j+=5.4){
       const A=sqrt(r*r-j*j);
       ln(x-A,y+j,x+A,y+j,'#BD441A',.35+1.64*soft(j,-r*.31,r));
     }
     arc(x,y,r,PI,TAU,'#FFE0A7',1.4);
   });
   isolate(land,()=>{
     if(nav.city==='NEW BABBAGE')mountains(t,q,y,land,sun);
     else skyline(nav.city,t,land,night);
     if(night)rect(388,90,572,374,'#0D1B334E');
     rect(384,347,580,117,gradient(0,388,0,460,[0,'#090B0D00'],[1,BG]));
   });
   if(land>0){
     rect(388,89,171,373,gradient(388,0,559,0,[0,BG],[.39,BG],[.70,'#090B0DB8'],[1,'#090B0D00']));
     rect(911,89,49,373,gradient(911,0,960,0,[0,'#090B0D00'],[1,BG]));
   }
 });
 if(bay==='right')return;
 pullBoost(f,z,q(.73,1.24,.05));
 speed(f,v,49,352,48,27,12);
 let sub=q(1.07,1.78,.09);
 slide(nav.city,50,152,27,3.35,600,METAL,sub,'left',392);
 let h=128.5,k=q(1.38,2.08,.06);
 clip(35,164,440,156,()=>hour(44,179+141*(1-k),h,t,k,false));
 let dusk=q(1.32,2.12,.06);
 if(dusk>0){
   isolate(dusk,()=>{
     const rise=10*(1-dusk);
     symbol(282,385+rise,.64,sunMove);
     ln(236,359+rise,236,395+rise,HAIR,1.53)
   });
   slide(nav.phase,322,388,25.5,2.37,600,SIGNAL,dusk,'left',148);
 }
}
return (ev,time,f,z,bay)=>{
  const port=ev.kind==='city'&&HorizonTrack.port(ev.nav);
  nav=port?ev.nav:f.v.model.nav;night=nav.phase==='NIGHT';
  previous=ev.previous??nav.minute;
  change=quiet?1:cl((time*1000-(ev.changed??0))/636);
  const local=quiet?3.92:6.8*cl((time*1000-ev.start)/(ev.end-ev.start));
  (port?levski:ev.kind==='city'?sky:compass)(local,f,z,6.8,time,bay);
};
})();
