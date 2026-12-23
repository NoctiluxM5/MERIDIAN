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
   const base=day?(major?INK:j?themeColor('#FFD5B8','#D88D67'):'#AB836F'):(major?METAL:j?themeColor('#839097','#6B727A'):themeColor('#515D63','#9CA3AB'));
   const height=major?24:j?15:7;
   const col=color(base,SIGNAL,wave*.84);
   return lineCircle(cx,cy,angle,r,r-height-wave*6,col,major?3.3:j?2.15:1.54,1)
 };
 StudioParts.dial(f,now,p,lineAt,null);
 isolate(k,()=>{
   arc(cx,cy,markR,0,TAU,themeColor('#323A3E','#BEC5CD'),1.6);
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
   const col=[[themeColor('#674135','#B3BFCD'),themeColor('#AE5033','#D1BEC0'),themeColor('#78402E','#BCC8D4')],[themeColor('#30282A','#8795A7'),themeColor('#5C3428','#A49BA3'),themeColor('#302323','#94A3B1')],[themeColor('#16191C','#5F6E80'),themeColor('#2D201E','#767784'),themeColor('#171A1D','#627180')]][j];
   const paint=gradient(430,0,976,0,[0,col[0]],[.53,col[1]],[1,col[2]]);
   patch([...points,[970,469],[340,469]],paint);
   path(points,gradient(430,0,980,0,[0,themeColor('#37343A','#B4C2D0')],[.42,[themeColor('#FFB077','#ECE0D6'),themeColor('#F3875A','#DFD9D2'),themeColor('#CA643D','#CED5DA')][j]],[.68,[themeColor('#FF9949','#F8D0BD'),themeColor('#E97342','#E8C7B5'),themeColor('#683423','#8F9EAB')][j]],[1,themeColor('#3E2C2A','#B2BBC3')]),1.4-j*.18);
   // Short engraved facets, falling away from the last light.
   for(let m=0;m<115;m++){
      const x=458+4.55*m;
      const v=x<725?-1:1;
      if((y(x+1.1)-y(x-1))*v>.05)continue;
      const length=7+24*sample(m*4+74+j);
      const zz=x-3*v,yy=y(x)+1;
      isolate((j?.3:.46)*(.26+.74*sample(m+480)),()=>{
         ln(x,yy,zz-length*v*.44,yy+length,themeColor('#FFAE76','#F6E7DC'),1+sample(m+32)*.8)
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
    rect(x,ground-ht,width,ht+28,back?themeColor('#131719','#303A4A'):themeColor('#472423','#4D5C6E'));
    if(j%3===0)rect(x,ground-ht,width,1.6,back?'#B55B35':'#F59859')
   }
   rect(425,ground,550,120,themeColor('#14181C','#313C4A'));
 }
 function skyscraper(X,h,wd,off,needle){
   let x=X+(.5-slip)*37;
   let y=at+19-h,foot=at+22;
   const tint=themeColor('#0B0E11','#1C2735');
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
      ln(x-wd*.18,y+22,x-wd*.18,foot-4,themeColor('#2A3032','#505E6F'),1.45);
   }
   for(let u=18;u<h-6;u+=6.1){if(sample(h*u)<.38)continue;
      rect(x-2+wd*.16,y+u,wd*.23,1.5,color('#512B1D','#FF9F58',sample(u+X)))}
 }
 for(let s of [[565,40,18,1,0],[591,31,11,1,8],[630,59,22,-1,9],[649,42,11,1,19],[666,87,14,1,11],[695,114,20,1,26],[712,82,10,-1,11],[727,54,15,1,0],[763,66,18,-1,17],[781,55,10,1,0],[817,42,20,1,7],[855,27,12,-1,6]])skyscraper(...s);
 // Wind-sheltered water. Keep all reflections in the lower field.
 const shore=at+17;
 rect(411,shore,570,116,gradient(0,shore,0,463,[0,themeColor('#2D2421','#7D8997')],[.32,themeColor('#17191A','#B0BBC6')],[1,BG]));
 ln(450,shore,960,shore,themeColor('#5F3425','#4A5867'),1.2);
 for(let i=0;i<150;i++){
    let u=sample(i+288),x=432+536*sample(i+949),y=shore+3+u*83;
    x+=sin(1.2*t+i*.63)*2.1;
    let s=3+sample(391+i)*15;
    const refl=bell(x-736,28+u*73);
    isolate((1-u)*(.22+.78*sample(983+i)),()=>ln(x-s,y,x+s,y,color(themeColor('#555C5F','#56616D'),'#E26332',refl),.94+refl))
 }
 for(let i=0;i<21;i++){
    const x=736+sin(i+.88*t)*(7+.62*i),y=shore+3.2+3.18*i,w=2+12*sample(i+41)+3*cos(t+i);
    isolate(.91*(1-i/21),()=>ln(x-w,y,x+w,y,'#FC7636',1.55))
 }
}
// Helpers shared by the two miniature landscapes, in the 960 x 640 artboard.
function bloom(x,y,rx,ry,ink){
 ctx.save();ctx.translate(x,y);ctx.scale(rx/ry,1);
 const g=ctx.createRadialGradient(0,0,0,0,0,ry);
 g.addColorStop(0,ink);g.addColorStop(1,ink.slice(0,7)+'00');
 dot(0,0,ry,g);ctx.restore()
}
function facet(points,ink,edge,width=1){
 patch(points,ink);
 if(edge)path(points.slice(0,-1),edge,width)
}

// Cloud centres, radii and heights stay fixed as each bank drifts.
const cloudBanks=new Map([31,57,91,11].map(seed=>[seed,Array.from({length:14},(_,i)=>({
  x:i*68-170+42*sample(i+seed),w:34+63*sample(i+seed+109),h:9+42*sample(i+seed*3)
}))]));
// Cloudview: decks recede on a shallow diagonal, with a separate halo and
// open air between islands. The illustration follows local time.
function cloudview(t,night){
 const u=(t-1.60)/3.94,omega=TAU*u;
 const light=DisplayTheme.light;
 const drift=soft(t,1,5.87)-.5;
 const ink=night?'#101827':light?'#18333C':'#10232D',metal=light?'#345962':'#24434F';
 const skin=night?'#7897A7':light?'#FFF1DB':'#FFDEB6',panel=night?'#507385':light?'#A8C2B9':'#81AFAA';
 const glass=light?'#226465':'#245E64',park=light?'#55756A':'#427067',amber='#FFB069';
 const sky=night?'#3A3C61':themeColor('#B8556B','#ED93A7');
 const haze=night?'#80677E':themeColor('#F79072','#FFC4A2');
 const fog=night?'#38495E':themeColor('#6F3846','#C18495');
 const pet=night?'#EF83AC':light?'#BD4262':'#E65F76';
 const blossom=night?'#FFB7BD':'#FFB2B4';
 const oval=(x,y,a,b,col)=>{ctx.beginPath();ctx.ellipse(x,y,a,b,0,0,TAU);ctx.fillStyle=col;ctx.fill()};
 function loc(x,y,k,fn){ctx.save();ctx.translate(x,y);ctx.scale(k,k);fn();ctx.restore()}
 const deck=(p,c=ink,lit=skin,w=1)=>{patch(p,c);if(lit)path(p.slice(0,-2),lit,w)};
 const lightAt=(x,y,a,r=1)=>{
   const v=(noFlash||quiet) ? .41 : .28+.7*pow(.5+.5*cos(2*omega+a),4);
   dot(x,y,r,amber);isolate(v,()=>{bloom(x,y,9*r,9*r,'#FF934FBC');dot(x,y,r*.82,'#FFF6C8')})
 };
 function bank(y,k,high,shade,dx,seed){
    const v=[],d=dx*(u-.52),bank=cloudBanks.get(seed);
    for(let j=0;j<=220;j++){
      const x=-136+j*3.5,a=x+d;
      let m=0;
      for(let i=0;i<bank.length;i++){
        const c=bank[i],dist=(a-c.x)/c.w;
        if(abs(dist)<1)m=max(m,c.h*sqrt(1-dist**2))
      }
      v.push([x,y+k*(3.1*sin(.056*a+.35*seed)+4.3*cos(.017*a)-m)])
    }
    patch([...v,[643,395],[-143,395]],gradient(0,y-k*52,0,y+61,[0,high],[1,shade]));
    path(v,color(high,skin,.32),1.05)
 }
 ctx.save();ctx.translate(480,111);
 const wash=gradient(0,-33,0,241,[0,sky+'00'],[.46,sky+'36'],[1,sky+'B0']);
 rect(-117,-34,667,410,wash);
 // High bands of vapour pass behind the ports.
 for(let i=0;i<14;i++){
    let x=-36+sample(i+361)*554+sin(omega+i)*7,y=18+sample(i+202)*164,w=17+54*sample(i+9);
    isolate(.51,()=>ln(x,y,x+w,y,gradient(x,y,x+w,y,[0,skin+'00'],[.67,skin],[1,skin+'00']),i%4?.66:1.11))
 }
 bank(180,.46,color(sky,haze,.72),sky,16,31);
 // A distant dock seen past the edge of Cloudview.
 function farport(X,Y,K,o){
  loc(X-4*drift,Y,K,()=>{
    const steel=color(fog,metal,o);
    path([[-196,8],[-63,3],[83,-1],[218,-17]],steel,1.85);
    deck([[-79,1],[-42,-3],[52,-5],[88,-4],[78,1],[43,3],[-11,7],[-61,6]],steel,color(haze,skin,.38),1.32);
    for(let i of [-30,-15,4,19,26]){
       const h=12+27*sample(X+i);
       rect(i,-h,6,h-2,steel);rect(i,-h,1.3,h-3,haze);rect(i-1,-h,9,2,steel)
    }
    patch([[-13,4],[12,2],[6,15],[4,16],[2,50],[1,55],[-3,22],[-9,16]],steel);
    for(let j of [-54,-10,45,63])ln(j,2,j,16+29*sample(j+X),steel,1.55)
  })
 }
 farport(-3,153,.73,.28);farport(104,162,.45,.38);
 farport(295,136,.36,.26);farport(429,110,.57,.36);farport(494,153,.62,.26);
 bank(220,.67,color(haze,sky,.15),color(sky,fog,.4),-13,57);
 farport(30,203,.61,.43);farport(420,199,.54,.32);
 // Bridge decks have a slender highlight, recessed channel and bottom rail.
 function bridge(x,y,a,b,h,col){

   ln(x,y+h*.37,a,b+h*.37,col,h);ln(x,y-h*.16,a,b-h*.16,skin,h*.3);
   if(h>3)ln(x,y+h*.50,a,b+h*.50,panel,.67)
 }
 function keel(x,y,l,w){
   loc(x,y,w,()=>{
    const h=l/w;
    patch([[-18,-4],[19,-5],[15,6],[11,9],[9,24],[5,30],[3,h*.61],[1,h*.73],[-1,h*.74],[-3,31],[-7,24],[-8,16],[-15,10]],ink);
    facet([[12,1],[10,14],[5,22],[4,h*.54],[0,h*.64],[2,18],[7,10],[7,1]],metal,panel,.76);
    rect(-11,5,2,16,metal);rect(-7,8,1,h*.37,panel);
    ln(1,h*.36,1,h,ink,2.2);ln(2,h*.48,2,h*.89,panel,.91);lightAt(1,h,x,.97)
   })
 }
 // Green Circle spire. A pale, chamfered housing folds over smoked glass.
 function tower(x,y,w,h,kind,decor=true){
   ctx.save();ctx.translate(x,y);ctx.scale(w/22,h/92);
   if(kind===0){
     patch([[-13,2],[-13,-28],[-8,-36],[-8,-71],[-4,-80],[-4,-86],[3,-94],[9,-88],[9,-32],[16,-21],[16,0]],ink);
     patch([[-4,-86],[3,-94],[3,-29],[-3,-22],[-3,1],[-12,1],[-12,-27],[-5,-35]],skin);
     patch([[-2,-85],[1,-88],[1,-31],[-5,-23],[-5,-2],[-9,-2],[-9,-27],[-3,-34]],glass);
     patch([[4,-92],[8,-87],[8,-33],[13,-25],[8,-27],[4,-36]],metal);
     path([[6,-67],[6,-31],[12,-22],[12,-1]],panel,1.05);
     rect(0,-96,.8,13,ink);rect(-.4,-103,.57,14,metal);
     path([[-10,-27],[-5,-34],[-5,-51]],ink,.83);
     ln(-2,-69,3,-72,panel,.87);
     ln(-2,-65,3,-68,panel,.87);
     rect(6,-75,1.2,8,panel);
     if(decor){
       for(let j=0;j<7;j++)ln(-1,-60+j*1.41,.7,-61+j*1.41,skin,.56);
       for(let j=0;j<8;j++)ln(4,-20+j*2,9,-21+j*2,glass,1);
     }
   }else{
     patch([[-12,1],[-12,-75],[-15,-79],[-15,-83],[10,-90],[13,-86],[13,-23],[18,-17],[18,0]],ink);
     patch([[-12,-78],[-7,-80],[-7,-10],[-1,-4],[-1,-1],[-12,0]],skin);
     patch([[-6,-80],[8,-84],[8,-9],[-6,-6]],glass);
     patch([[-4,-80],[1,-82],[1,-11],[-4,-9]],metal);
     path([[5,-82],[5,-18],[10,-12],[10,-4]],panel,1.23);
     if(decor)for(let j=0;j<9;j++)ln(-5,-49+j*2.4,-2,-50+j*2.4,ink,.9);
     ln(-3,-76,-3,-57,panel,.68);
     ln(-2,-76,3,-77,panel,.68);
     ln(11,-64,11,-31,panel,.66);
     rect(9,-20,1.8,5,amber);
     patch([[-17,-81],[14,-88],[19,-95],[-5,-91],[-17,-86]],ink);
     patch([[-17,-86],[-5,-91],[19,-95],[9,-91],[-16,-84]],skin);
     ln(11,-87,-14,-81,panel,.88)
   }
   ctx.restore()
 }
 // The viewing ring is open facing the pilot. Its two rails do not meet.
 loc(77-drift*9,132,.84,()=>{
   const r=82,h=17,back=night?'#4A546A':themeColor('#693F47','#99747A');
   bridge(-128,19,-57,9,3.8,back);bridge(52,9,167,44,3.2,back);
   for(const [s,e] of [[1,2],[0,.36],[.58,1]]){
      for(let j=0;j<3;j++)hzPaint.circle(0,[3,.7,-1][j],0,r,h,PI*s,PI*e,[back,metal,skin][j],[4.8,3.6,1.55][j])
   }
   for(let a of [.18,.60,.94,1.62]){
     const x=r*cos(PI*a),y=h*sin(PI*a);
     rect(x-3,y-3,6,8,back);ln(x,y+3,x,y+20,back,1.25);
     ln(x-3,y-3,x+3,y-3,skin,1.35)
   }
   tower(-23,-11,10,38,1,false);tower(5,-14,6,15,1,false);
   deck([[-46,-14],[-19,-18],[9,-18],[23,-15],[17,-11],[-38,-10]],back);
   patch([[53,-14],[71,-12],[76,-6],[52,-10]],metal);ln(54,-14,71,-12,skin,1.13)
 });
 // A tiny ferry banks away on the original leftbound route.
 const ferry=frac(u+.016);
 isolate(soft(ferry,0,.11)*(1-soft(ferry,.88,1)),()=>{
   const x=246-314*ferry,y=54+38*ferry+2.41*sin(omega);
   ctx.save();ctx.translate(x,y);ctx.rotate(-.11);
   ln(-2,0,31,0,gradient(0,0,31,0,[0,'#FFFFFFFF'],[1,'#FFFEE800']),1.42);
   patch([[-11,.2],[-2,-2],[2,-1.9],[7,-4],[5,-1],[8,0],[5,1.4],[-7,1.5]],ink);
   patch([[-11,.2],[-2,-2],[3,-1.96],[0,-.62]],skin);
   bloom(7,0,9,6,'#FFFFFFE6');dot(7,0,1.5,'#FFFFFF');ctx.restore()
 });
 // Five planes of the main island. The central lawn forks towards the viewer.
 ctx.save();ctx.translate(-13*drift,1.1*sin(omega));
 bridge(-174,228,115,187,4.4,metal);
 bridge(334,146,602,63,4.7,metal);
 bridge(337,143,612,143,3,metal);
 bridge(336,193,571,242,6.1,ink);
 bridge(-55,279,151,186,3.68,metal);
 bridge(-51,275,151,184,1.24,metal);
 // Vertical stabilisers are offset between the two terraces.
 keel(238,184,78,1.01);keel(174,190,53,.57);keel(319,167,43,.56);
 keel(111,198,25,.32);keel(371,151,38,.38);keel(299,202,44,.54);
 deck([[63,190],[104,173],[164,163],[183,149],[257,140],[272,134],[388,123],[409,131],[399,142],[294,163],[252,184],[194,190],[161,201],[80,201]],ink,skin,1.57);
 patch([[66,188],[179,169],[154,195],[83,199]],metal);
 patch([[64,189],[108,174],[174,163],[183,149],[251,147],[197,173],[76,194]],skin);
 patch([[74,188],[113,175],[192,163],[160,178],[131,182],[81,192]],park);
 path([[106,188],[135,178],[174,174]],skin,.9);
 path([[91,186],[135,177],[151,176],[193,164]],panel,1.56);
 path([[65,191],[83,196],[151,187],[199,180],[263,161],[403,136]],panel,1.8);
 patch([[264,142],[323,130],[392,124],[408,131],[295,151]],skin);
 patch([[283,143],[346,131],[391,126],[399,130],[310,145]],park);
 path([[287,145],[341,138],[370,131],[390,129]],panel,1.28);
 for(let i=0;i<17;i++){
   let x=193+11.5*i;
   if(i%3)ln(x,187-(x-193)*.23,x+6,185.8-(x-193)*.23,i%2?amber:skin,.84)
 }
 // Independent strips of glazed walkways between the towers.
 function gallery(x,y,w,h){
    const h1=y-h;
    patch([[x,y],[x,h1+4],[x+7,h1],[x+w-8,h1-3],[x+w,h1],[x+w,y-3]],ink);
    rect(x+3,h1+4,w-5,h-6,metal);
    for(let j=6;j<h-2;j+=3.5)ln(x+2,h1+j,x+w-1,h1+j-2.9,ink,1.55);
    patch([[x-3,h1+4],[x+8,h1-2],[x+w-9,h1-5],[x+w+3,h1-2],[x+w-4,h1+1],[x+4,h1+5]],skin);
    path([[x+8,h1+1],[x+w-7,h1-2],[x+w-2,h1-1]],park,1.42)
 }
 gallery(207,161,64,45);gallery(226,142,47,40);
 gallery(268,149,51,19);gallery(145,170,32,23);
 tower(348,137,15,54,1);
 tower(278,149,23,86,1);
 tower(184,166,26,127,0);
 path([[193,147],[205,143],[209,124],[233,119],[246,120],[264,113]],ink,9);
 path([[193,144],[203,141],[207,121],[233,116],[246,117],[264,110]],skin,1.6);
 path([[193,147],[205,143],[209,124],[233,119],[246,120],[264,113]],panel,1.84);
 gallery(203,163,43,30);
 gallery(237,153,32,17);
 tower(312,149,12,42,0);
 // Wrap the lower storey onto the broad cantilever.
 patch([[144,175],[183,166],[210,149],[245,144],[257,149],[259,162],[214,168],[186,180],[162,180]],ink);
 patch([[147,174],[184,165],[206,150],[245,143],[256,147],[212,155],[190,169],[160,176]],skin);
 path([[159,177],[185,173],[214,159],[251,153]],panel,1.5);
 for(let j=0;j<3;j++)rect(212+9*j,160-1.35*j,5,1,amber);
 // Garden promenade in front.
 deck([[224,174],[264,154],[290,155],[369,187],[360,197],[330,205],[293,207],[254,191],[227,184]],ink,skin,1.57);
 patch([[227,173],[261,153],[282,154],[371,186],[367,192],[320,199],[270,181]],skin);
 patch([[240,172],[266,157],[283,158],[359,186],[322,195],[284,185]],park);
 patch([[240,172],[270,166],[303,177],[314,188],[280,181]],'#34564E');
 path([[312,194],[311,190],[321,187],[327,183],[330,174]],panel,.85);
 path([[263,159],[264,164],[284,170],[303,173]],skin,1.18);
 path([[259,170],[295,180],[312,186],[326,190],[349,185]],panel,1.85);
 path([[256,177],[282,183],[292,192],[319,202],[364,195]],panel,1.25);
 for(let i=0;i<5;i++)ln(309+i*8,204-i*1.04,313+i*8,203-i*1.04,amber,1);
 // Sculpted crowns, dark trunks and a few windblown petals.
 function tree(x,y,k,j){
    loc(x,y,k,()=>{
      const wind=sin(omega+j)*.83;
      oval(-5,.44,9.5,1.17,'#2F464A');
      path([[-2,0],[-1,-7],[-2,-12],[wind-5,-19]],ink,1.75);
      path([[-1,-6],[5,-12],[wind+12,-16]],ink,1.28);
      path([[-2,-10],[-9,-14],[-11,-18]],ink,1.16);
      ctx.translate(wind,0);
      oval(-1,-16,15,3.7,'#854750');
      for(let n=0;n<23;n++){
        const a=sample(j*2+n*31),b=sample(n+58*j),x=32*(a-.5),y=-17-6*sqrt(1-(x/16)**2)*b;
        const col=n<9?'#A0425D':n<16?pet:'#EE7285';
        oval(x,y,4.28,2.48,col);
        if(n>15)oval(x-1.16,y-1.41,2.75,1.14,blossom)
      }
    })
 }
 for(const [x,y,r,j] of [[110,182,.40,1],[140,175,.50,4],[242,102,.30,6],[378,131,.38,7],[274,167,.53,10],[319,183,1.12,12],[295,175,.43,3]])tree(x,y,r,j);
 for(let i=0;i<10;i++){
    const x= i<4?121+(i-2)*4:i<7?366+(i-4)*3.72:341+(i-7)*5;
    let y=i<4?179-1.1*(i-2):i<7?132:186-.71*(i-7),h=5+8*sample(i+23);
    patch([[x-1.4,y],[x-1,y-h*.56],[x+.36,y-h],[x+1.53,y-h*.28],[x+1.5,y]],ink)
 }
 ctx.restore();
 // Closest distant cloudbank stops short of the hanging keel.
 bank(291,.81,color(haze,sky,.41),color(sky,fog,.9),21,91);
 bank(338,1.15,color(sky,fog,.67),night?'#253347':themeColor('#392735','#DEBEC8'),-29,11);
 for(let i=0;i<24;i++){
   const phase=frac(u+.62173*i),z=sample(1275+i),n=phase,v=TAU*n;
   const sx=317-13*drift+24*(sample(713+i)-.5);
   const x=sx-(78+137*z)*n+17*sin(1.73*v+i*.67)*n+sin(v+3*i)*6;
   const y=162+138*n-7*sin(1.7*v+.94*i)+7*sample(i);
   const a=2.2*v+33*i;
   isolate(soft(n,.018,.14)*(1-soft(n,.79,1)),()=>{
     loc(x,y,(.77+z*.77),()=>{
       ctx.rotate(.44*sin(a)+.56*sin(v+57*i)-.37);
       ctx.scale(1,.25+.76*abs(sin(1.33*a)));
       ctx.beginPath();ctx.moveTo(-2.8,.21);ctx.quadraticCurveTo(-1.5,-2.34,2.77,-.41);ctx.quadraticCurveTo(.4,2.4,-2.8,.21);
       ctx.fillStyle=i%3===0?blossom:i%3===1?pet:'#F88395';ctx.fill();
       if(i%2)ln(-2.3,.35,.3,-.15,'#FFD3C3',.56)
     })
   })
 }
 ctx.restore()
}


// Relief studies drawn at run time. Sky, structures and moving traffic are
// independent layers, with no bitmaps, network resources or geographic claims.
function skyline(city,t,k,night){
 const F=themeColor('#101316','#293541'),L='#FF9B61',p=soft(t,1.26,5.7),dx=1-p;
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
     patch([[x-2,347],[x,y],[x+7,y],[x+13,347]],themeColor('#332222','#D5DCE4'));
     bar(x,y,8,L,2);bar(x-1,y+9,9,'#CB6439',3)
   }
   const offset=14*dx-5;ctx.save();ctx.translate(offset,0);
   const box=[[540,368],[574,325],[592,319],[627,235],[651,163],[664,153],[713,153],[777,294],[791,298],[820,361],[820,388],[540,388]];
   patch(box,themeColor('#1F1918','#DEE5ED'));
   patch([[540,368],[574,325],[592,319],[627,235],[651,163],[664,153],[683,153],[643,336],[625,368]],'#743523');
   patch([[683,153],[713,153],[777,294],[791,298],[820,361],[748,361]],themeColor('#3D251E','#D2D9E1'));
   path(box.slice(1,9),'#FFB46A',2.1);
   for(let j=0;j<16;j++){
      const a=j/16,x=652+a*60,base=587+a*196;
      ln(x,165,base,336,j%4?'#995136':'#FF9955',j%4?1.18:2.22)
   }
   for(let j=0;j<12;j++){
      const h=j*14,y=179+h;
      const left=647-h*.355,right=718+h*.47;
      bar(left,y,right-left,themeColor('#1E1717','#E0E7EF'),3.3);
      if(j%3===1)bar(left,y,(right-left)*.44,'#DB773D',1.72)
   }
   patch([[659,209],[709,209],[722,264],[645,264]],themeColor('#201A19','#DDE4EC'));
   for(const s of [-1,1])ln(684+s*11,216,684+s*17,257,'#F79A56',4.63);
   bar(671,237,27,'#F79A56',4);
   for(let j=0;j<4;j++)rect(659+j*10,146-j%3*5,5,10+j%3*5,themeColor('#2B201A','#D7DEE6'));
   ctx.restore();
   blocks(378,65,1,themeColor('#1A191A','#DEE5ED'),'#C36E45');
   for(let j=0;j<9;j++){let x=463+j*64+17*dx;rect(x,367,6,56,F);ln(x-12,365,x+3,386,F,3.3)}
   track(366,-37,F,9);track(362,-37,'#CD7445',1.6);
   const r=track(359,-37,themeColor('#2D1C17','#DBE2EA'),2);
   for(let n=0;n<6;n++){const [x,y]=r((t-1.24)*.174-.039*n+.19);bar(x-16,y,18,'#E5894B',3);if(n===0)dot(x+2,y,2.1,INK)}
   haze(682,395,260,39,'#AF582334');
 }else if(city==='AREA18'){
   // Stacked city canyons and two levels of traffic.
   haze(734,331,280,122,'#D1543CC0');
   blocks(345,134,0,'#69392E','#D58257');
   const spire=(x,y,w,tip,cool)=>{
     const q=cool?'#B0D5DA':'#FF9260';x+=dx*15;
     const r=w/2;
     rect(x-1.35,y-tip,2.7,tip+7,themeColor('#262126','#D6DDE5'));dot(x,y-tip,1.85,q);
     rect(x-r*.53,y-6,w*.52,10,F);
     const shape=[[x-r-5,395],[x-r-5,y+71],[x-r,y+60],[x-r,y+13],[x-r*.43,y],[x+r*.74,y],[x+r,y+16],[x+r,y+52],[x+r+6,y+64],[x+r+6,395]];
     patch(shape,themeColor('#101519','#2B3C52'));path(shape.slice(2,8),q,1.6);
     patch([[x-r,y+17],[x-r*.37,y+8],[x-r*.37,394],[x-r,394]],themeColor('#2E2C2F','#CCD3DB'));
     for(let a=y+23;a<371;a+=6){
       const h=sample(a*7);
       if(h>.27)bar(x-r*.9,a,w*(.38+.4*h),h>.75?q:themeColor('#67514F','#A8AFB7'),h>.89?1.85:1.02);
     }
     ln(x+r*.57,y+9,x+r*.57,361,themeColor('#28272A','#D0D7DF'),4.6);
     ln(x+r*.57,y+9,x+r*.57,y+67,cool?themeColor('#D2F2EF','#141B23'):'#FF6A33',2.3);
     if(w>30){
       rect(x-r-3,y+39,w*.39,63,F);rect(x-r,y+41,w*.29,58,cool?'#75A3AC':SIGNAL);
       for(let j=0;j<6;j++)bar(x-r+2,y+48+7*j,w*.18,F,2);
       bar(x-r-3,y+108,w+5,q,1.7)
     }
   };
   for(let v of [[508,280,28,15,1],[550,238,24,9,0],[603,202,36,24,0],[667,156,48,41,1],[697,248,18,26,0],[739,270,28,3,1],[780,208,27,12,0],[836,178,36,37,0],[869,221,15,8,1],[913,238,35,20,0]])spire(...v);
   const color2='#A9CCD3';
   blocks(399,98,1,themeColor('#0B1015','#253344'),'#967565');
   track(330,-77,themeColor('#131517','#E2E9F1'),13);track(324,-77,'#995B50',2.36);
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
   cloudview(t,night);
 }
 ctx.restore();
}

// A glassy cutaway at the lip, with independent terraces lit from below.
function mineshaft(X,Y,R,W,t){
 const steel=themeColor('#37292A','#455567');
 const bronze=themeColor('#B26A46','#99A3AB');
 const deep=themeColor('#070B12','#142031');
 const warm='#FFA064';
 const led='#FFD49E',rim='#EE7C44';
 ctx.save();ctx.translate(X,Y);ctx.scale(R/177,W/78);
 ctx.beginPath();ctx.ellipse(0,0,177,78,0,0,TAU);ctx.clip();
 rect(-180,-80,360,163,gradient(0,-78,0,60,[0,steel],[.48,deep],[1,'#050A12']));
 const ring=(a,b,y,f,l,col,w)=>hzPaint.circle(0,y,0,a,b,PI*f,PI*l,col,w);
 for(let i=0;i<3;i++){
   const a=[173,154,133][i],b=[76,71,66][i],y=[5,28,52][i],h=i===2?44:26;
   const lift=(quiet||noFlash) ? .32 : bell(t-(2.91-.25*i),.41)*soft(t,1.92,2.38);
   const band=gradient(-a,0,a,0,[0,deep],[.21,color(steel,deep,.16+.19*i)],[.49,color(steel,deep,.49+.11*i)],[.81,color(steel,deep,.26+.19*i)],[1,deep]);
   ctx.beginPath();ctx.ellipse(0,y,a,b,0,PI,TAU);ctx.lineTo(a,128);ctx.lineTo(-a,128);ctx.fillStyle=band;ctx.fill();
   ring(a,b,y,1,2,bronze,1.35);
   ring(a-2,b,y+2.6,1,2,deep,2);
   for(let j=0;j<36;j++){
     const angle=PI*(1+(j+.5)/36),x=a*cos(angle),v=y+b*sin(angle);
     const strong=j%6===2,wide=(strong?5.1:1.15)*abs(sin(angle));
     if(wide>.55){
       ln(x,v+4,x*.973,v+h+6,deep,wide+1.3);
       ln(x+wide*.46,v+4,x*.973+wide*.46,v+h+5,steel,wide);
       if(strong)ln(x+wide*.91,v+4,x*.973+wide*.91,v+h-2,bronze,1.12)
     }
     if(j%3===1){
       const w=(j%2===0?.019:.012);
       ring(a-1,b,y+5.7,angle/PI-w,angle/PI+w,color(rim,led,.34+lift*.62),1.32+.7*lift);
       if(j%2===0)bloom(x,v+6,15,6,'#FF702B77');
     }
     if(j%6===2&&i!==2)rect(x-1,v+11,2,5,bronze)
   }
   if(i===2){
     ring(a-3,b,y+23,1.02,1.98,steel,1.4);
     rect(-181,0,362,80,gradient(0,-3,0,72,[0,'#03091300'],[.57,deep],[1,'#030912']));
   }
 }
 for(let s of [-1,1]){
   const x=s*104,y=-48;
   patch([[x-12,y-7],[x+12,y-7],[x+10,y+18],[x+7,y+21],[x-10,y+21]],deep);
   rect(x-9,y-3,18,13,steel);rect(x-7,y,14,9,deep);
   rect(x-7,y,14,1.6,warm);rect(x-9,y+10,18,1,bronze);
   for(let j=0;j<3;j++)rect(x-6+4*j,y+15,2,1.1,warm)
 }
 ring(176,76.3,0,0,1,steel,4);
 ctx.restore();
 hzPaint.circle(X,Y,0,R,W,0,TAU,themeColor('#F69A5E','#B55936'),2.15);
 hzPaint.circle(X,Y,0,R+8,W+4,0,PI,bronze,1.23)
}
// A distant light craft, drawn at the same scale as the Cloudview shuttle.
// One shallow rising arc, with no course reversal. The same parameter
// steers the tangent and the keel, so the glint never snaps to a new heading.
function departure(X,Y,R,W,u){
 if(u<0||u>1.12)return;
 const t=u*(.70+.30*u);
 const dx=1.95*R,dy=1.095*W+1.35*R;
 const x=X-.36*R+dx*t*(.8+.2*t);
 const y=Y+1.095*W-dy*t*(1.17-.17*t);
 const dir=Math.atan2(-dy*(1.17-.34*t),dx*(.8+.4*t));
 const k=(R/177)*(.53+.40*smo(u,.08,.88));
 ctx.save();ctx.beginPath();ctx.moveTo(X-3*R,Y-5*W);ctx.lineTo(X+3*R,Y-5*W);
 ctx.lineTo(X+3*R,Y);ctx.ellipse(X,Y,R-1,W-3,0,0,PI);ctx.closePath();ctx.clip();
 isolate(soft(u,.002,.056),()=>{
   // The same swept fin and dark keel as Orison. A thin silver edge
   // keeps the shuttle legible even against the unlit galleries.
   ctx.translate(x,y);ctx.rotate(dir);ctx.scale(k,k);
   const ray=gradient(-6,0,-32,0,[0,'#FAFFFF'],[.21,'#C7EDFFE5'],[.53,'#94CFFF80'],[1,'#93D5FF00']);
   ln(-6,0,-32,0,ray,1.26);
   patch([[11,.2],[2,-2],[-2,-1.9],[-7,-4],[-5,-1],[-8,0],[-5,1.4],[7,1.5]],'#10222F');
   patch([[11,.2],[2,-2],[-2,-1.9],[-7,-4],[-5,-.57],[2,-.18]],'#F4F9F8');
   patch([[-5,-.57],[2,-.18],[9,.26],[-4,.64]],'#9FBBC9');
   bloom(-6.8,0,9,6,'#B5E5FFCD');dot(-7,0,1.47,'#FCFFFF')
 });
 ctx.restore()
}

// Levski is a clock-independent portrait. The disc is an illustration,
// never a readout of Delamar's time, position or solar elevation.
function levski(t,f,z,L,now,bay){
 const q=V(f,t,L),p=q(.65,1.93,.06);
 if(!p)return;
 const land=q(.89,2.14,.06),face=q(1.06,2.29,.05),down=soft(t,2.10,4.98);
 const drift=soft(t,1.04,5.31)-.5;
 const X=724+9*drift,Y=341+(1-p)*18,R=177,W=78;
 const steel=themeColor('#111416','#263344'),light='#FFA168',lamp='#FFCA8A',rim='#CE6A3D';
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
   ctx.save();ctx.beginPath();ctx.rect(468,96,482,353);ctx.clip();
   // Backlight, ridges, then the low inhabited rim. Parallax increases toward the shaft.
   isolate(land,()=>{
     const x=768-6*drift,y=232+9*drift+21*(1-land),r=84;
     const g=ctx.createRadialGradient(x,y+53,14,x,y+53,248);
     g.addColorStop(0,themeColor('#FA652D','#FEB67B'));g.addColorStop(.45,themeColor('#8E341C','#FFD1B1'));g.addColorStop(.69,themeColor('#3D1A13','#F2E3DD'));g.addColorStop(1,BG);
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
     rect(401,89,563,52,gradient(0,89,0,141,[0,BG],[1,BG+'00']));
     ctx.save();ctx.translate(0,(1-land)*49);
     ridge([[391,300],[478,224],[511,242],[545,210],[580,241],[620,222],[688,265],[701,260],[747,285],[786,256],[813,265],[854,226],[871,234],[902,204],[932,229],[994,196]],themeColor('#75341F','#A7B3C1'),themeColor('#D8723A','#F0C8AB'),themeColor('#9A4929','#D4DFE8'),-6);
     ridge([[390,230],[473,199],[514,230],[531,224],[567,261],[590,254],[635,282],[683,276],[730,295],[782,277],[807,281],[854,249],[868,253],[905,225],[943,246],[990,220]],themeColor('#38221D','#788A9C'),themeColor('#9F5231','#C2C9D1'),themeColor('#553222','#647588'),-12);
     ctx.translate(-6*drift,0);
     for(let j=0;j<43;j++){
       const x=451+12*j,w=9+13*sample(112+j),h=6+(20+37*abs(x-721)/270)*sample(144+j);
       const y=306-h;
       rect(x,y,w,h+27,themeColor('#211B19','#DCE3EB'));rect(x,y,w,1.25,'#A45736');
       if(j%4===3){ln(x+6,y,x+6,y-15,steel,2);rect(x+5,y-17,2,2,light)}
       for(let a=0;a<4;a++)if(sample(a+31*j)>.42)rect(x+2+4*a,y+4,2,1.4,rim)
     }
     ctx.restore()
   });
   // Keep a low inhabited ledge to give the launch a clear sky.
   isolate(face,()=>{
     ctx.save();ctx.translate(7*drift,30*(1-face));
     const shade=themeColor('#342424','#46596A');
     for(const [x,y,w] of [[479,240,51],[522,246,45],[550,259,46],[590,255,43],[800,268,84],[866,242,42],[899,267,56]]){
       rect(x,y,w,320-y,steel);rect(x,y,w,2,rim);rect(x+3,y+6,w-5,4,shade);
       for(let j=6;j<w-4;j+=6)if(sample(x+j)>.27)rect(x+j,y+7,3.9,1.9,light);
       rect(x+4,y+16,w-9,8,shade);rect(x+5,y+16,w-11,1,rim)
     }
     const blink=quiet||noFlash?.7:.56+.44*cos(t*4.2);
     for(const [x,y] of [[560,213],[599,162],[614,177],[891,207]]){
       ln(x,y,x,266,steel,1.9);rect(x-2.3,y+7,4.6,15,steel);
       isolate(blink,()=>{glow(x,y,10,'#FF5F36CB');dot(x,y,1.82,lamp)})
     }
     ctx.save();ctx.translate(-243,0);
     rect(834,204,25,71,steel);rect(852,204,2,60,rim);
     patch([[824,190],[868,190],[873,196],[867,208],[858,215],[832,215],[819,201]],steel);
     rect(832,186,25,9,steel);rect(819,196,53,4,light);rect(825,206,39,1.5,rim);
     for(let i=0;i<5;i++)rect(824+10*i,195,2,8,steel);
     for(let j=0;j<3;j++)rect(837,222+j*7,8.2,2,rim);
     ctx.restore();
     rect(624,279,185,50,shade);ctx.restore()
   });
   isolate(land,()=>{
     const bank=themeColor('#221D1D','#BAAFAB');
     rect(392,303,609,188,gradient(0,303,0,452,[0,bank],[.57,themeColor('#14151B','#DEE2E8')],[1,BG]));
     for(const s of [-1,1]){
       ctx.save();ctx.translate(X,Y);ctx.scale(s,1);
       for(let i=0;i<34;i++){
         const x=80+sample(i+110)*211,y=-34+sample(i+410)*113;
         rect(x,y,4+sample(i+800)*36,1.3,themeColor('#57352A','#A39A9B'))
       }
       path([[115,-16],[174,-39],[284,-39]],rim,1.4);
       path([[126,-12],[178,-32],[284,-32]],steel,3.6);
       for(let j=0;j<17;j++)rect(153+7.5*j,-36,3,1.5,lamp);
       ctx.restore()
     }
     mineshaft(X,Y,R,W,t)
   });

   ctx.restore();
   // Blend the landscape before laying down the moving marks. The vignette
   // stays opaque during a fade so a rectangular edge cannot appear mid-cut.
   rect(404,386,556,78,gradient(0,390,0,445,[0,BG+'00'],[1,BG]));
   rect(404,89,167,374,gradient(472,0,571,0,[0,BG],[.47,BG+'A6'],[1,BG+'00']));
   rect(897,89,63,374,gradient(897,0,946,0,[0,BG+'00'],[1,BG]));
   // The live dial's 96 marks fold into the elliptical steel rim.
   const marks=z.q&&p<1?FlightUI.tickSource(f,z,1-soft(p,0,.42)):null;
   StudioParts.dial(f,now,p,i=>{
     const a=i*TAU/96,s=sin(a),c=cos(a),major=i%4===0;
     const k=(major?15:7),hot=bell(abs(ang(a,PI*soft(t,1.54,3.37))),.42);
     return segment([X+s*(R+k),Y-c*(W+.56*k)],[X+s*(R+2),Y-c*(W+1.5)],
       color(major?light:'#B96238',INK,hot*.93),major?2.24:1.42,.58+.31*hot);
   },null,0,marks);
   isolate(face*(1-soft(t,5.00,5.24)),()=>departure(X,Y,R,W,(t-2.18)/3.10));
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
 if(!DisplayTheme.light||!HorizonFace(nav.city,50,290,83,407,INK,'left',20,8,name))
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
 const sunMove=soft(t,1.69,5.22),season=night?.08:nav.phase==='SUNSET'?sunMove:nav.phase==='SUNRISE'?1-sunMove:.26-.23*sunMove,x=mix(718,nav.city==='ORISON'?799:736,p),y=mix(270,nav.city==='ORISON'?211+88*season:224+111*season,p);
 const radius=91+8*season;
 if(bay!=='left')clip(388,89,572,374,()=>{
   const gardens=nav.city==='ORISON';
   if(gardens){ctx.save();ctx.beginPath();ctx.rect(468,96,482,353);ctx.clip()}
   if(land>0)isolate(land,()=>{
       const lum=ctx.createRadialGradient(x,y+31,10,x,y+31,273);
       lum.addColorStop(0,themeColor('#FC682B','#FFAC72'));lum.addColorStop(.4,themeColor('#7D2B17','#FFD1AB'));lum.addColorStop(.64,themeColor('#361811','#FFEBDB'));lum.addColorStop(.83,themeColor('#18100F','#F6F1F1'));lum.addColorStop(1,BG);
       isolate(night?.10:1,()=>dot(x,y+31,274,lum));
       for(let j=0;j<70;j++){
         let u=423+sample(191+j)*570,V=88+sample(592+j)*214;
         dot(u,V,(j%6?.84:1.36)*(1+season*.18),color(BG,INK,sample(24+j)*.57*(.24+season*.64)));
       }
       for(let i=0;i<20;i++){
          let w=14+95*sample(i+93),xc=376+570*sample(i+324)+t*6.1,Y=197+130*sample(i+15);
          isolate(.07+.11*sample(i+90),()=>ln(xc-w*.45,Y,xc+w*.55,Y,gradient(xc-w*.45,0,xc+w*.55,0,[0,'#FC5C2200'],[.67,'#F96935'],[1,'#FC5C2200']),.9+1.72*sample(i+810)))
       }
       rect(385,89,580,54,gradient(0,89,0,143,[0,BG],[1,BG+'00']));
   });
   StudioParts.dial(f,now,p,(j)=>{
      const a=j/96*TAU;
      const major=j%4===0;
      const size=major?(j%12===0?26:15):5.4;
      const heat=bell(soft(t,1.46,2.84)*TAU-a,.65);
      return lineCircle(x,y,a,radius+10+size+14*heat,radius+10,major?themeColor('#FFA15D','#ED5A1D'):themeColor('#F57537','#DB6330'),major?1.73:1.28,.28+.25*(major?1:0)+.38*heat)
   },null);
   isolate(sun,()=>{
     const r=radius*(.4+.6*sun);
     if(night){arc(x,y,r,0,TAU,MID,1.5);dot(x,y,r*.68,METAL);dot(x+r*.23,y-r*.15,r*.63,BG);return}
     const face=gradient(0,y-r,0,y+r,[0,color(themeColor('#FFDB94','#FF8939'),themeColor('#FF9148','#FF7529'),season)],[.49,color(themeColor('#FF7837','#FF6022'),themeColor('#FD5325','#F3541C'),season)],[1,themeColor('#EF431C','#E64813')]);
     dot(x,y,r,face);
     for(let j=-.28*r;j<r;j+=5.4){
       const A=sqrt(r*r-j*j);
       ln(x-A,y+j,x+A,y+j,themeColor('#BD441A','#F4B28A'),.35+1.64*soft(j,-r*.31,r));
     }
     arc(x,y,r,PI,TAU,themeColor('#FFE0A7','#FF9A56'),1.4);
   });
   isolate(land,()=>{
     if(nav.city==='NEW BABBAGE')mountains(t,q,y,land,sun);
     else skyline(nav.city,t,land,night);
     if(night)rect(388,90,572,374,themeColor('#0D1B334E','#8EA9C74E'));
     rect(384,347,580,117,gradient(0,388,0,460,[0,BG+'00'],[1,BG]));
   });
   if(gardens)ctx.restore();
   if(gardens&&land>0){
     rect(458,89,502,39,gradient(0,101,0,128,[0,BG],[1,BG+'00']));
     rect(458,388,502,69,gradient(0,393,0,445,[0,BG+'00'],[1,BG]));
     rect(458,89,107,371,gradient(472,0,565,0,[0,BG],[1,BG+'00']));
     rect(903,89,57,371,gradient(903,0,946,0,[0,BG+'00'],[1,BG]));
   }else if(land>0){
     rect(388,89,171,373,gradient(388,0,559,0,[0,BG],[.39,BG],[.70,BG+'B8'],[1,BG+'00']));
     rect(911,89,49,373,gradient(911,0,960,0,[0,BG+'00'],[1,BG]));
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
