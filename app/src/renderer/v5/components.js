'use strict';
function span(t,a,b,c,d){return smo(t,a,b)*(1-smo(t,c,d))}
function gradient(x,y,u,v,...stops){
 let g=ctx.createLinearGradient(x,y,u,v);
 for(const [k,c] of stops)g.addColorStop(cl(k),c);
 return g
}
function metricWidth(s,size,track=0,font='I',weight=400){
 ({font,weight}=instrumentStyle(font,weight));
 ctx.save();ctx.letterSpacing=track+'px';ctx.font=weight+' '+size+'px '+font+', "Microsoft YaHei UI", "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif';
 let w=ctx.measureText(s).width;ctx.restore();return w
}
function changeLabel(a,b,x,y,k,col='left',tint=INK,px=27,space=3.3,delta=11,heading=false){
 const fade=soft(k,0,.54),inup=soft(k,.40,1);
 const paint=(text,base)=>heading?pageTitle(text,x,base,tint):label(text,x,base,tint,col,px,space);
 isolate(1-fade,()=>paint(a,y-delta*fade));
 isolate(inup,()=>paint(b,y+delta*(1-inup)))
}
function wave(s,t,k=1){
 if(k<=0)return;
 for(let i=0;i<48;i++){
   let a=form(s,t,i*2);
   if(k<1){
     let prev=a.point,lag=(i/47)*.22;
     let u=soft(k,lag,.78+lag);
     a.point=p=>{let [x,y]=prev(p);return [x,263+(y-263)*u]};
     a.opacity*=u
   }
   paintLine(a)
 }
}

// The same bearing tick becomes either part of the 360 degree compass or the 90 degree arc.
function bearingStroke(s,i){
 const f=s.v.model.flight, a=s.boost||{}, k=a.fan||0, heat=a.on||0;
 if(!finite(f.heading))return segment([718,267],[718,267],MID,1,0);
 const r=159+90*k**3,top=111,cy=top+r,lim=180-135*k;
 const z=mod(i*(360/COUNT)-f.heading+180,360)-180,off=abs(z);
 const density=soft(k,.52,.99);
 const fade=1-soft(off,lim-mix(19,6,k),lim)*soft(k,0,.19);
 const main=i%8===0,sub=i%4===0;
 const h=(main?26:sub?16:8)+heat*5*bell(z,36)+density*(main?3:1);
 const tint=color(main?INK:sub?METAL:themeColor('#77828A','#7E8996'),SIGNAL,cl(.93*heat*bell(z,50)+.93*bell(z,5.7)));
 return lineCircle(718,cy,deg(z),r,r-h,tint,main?3.65:sub?2.6:1.75,fade)
}
function compassFace(s){
 const f=s.v.model.flight, a=s.boost||{},k=a.fan||0,heat=a.on||0;
 const cx=718,r=159+90*k**3,top=111,cy=top+r,lim=180-135*k;
 const density=soft(k,.52,.99);
 if(finite(f.heading)){
   arc(cx,cy,r-1,deg(-90-lim),deg(-90+lim),color(themeColor('#34393F','#B9C1CC'),themeColor('#626B72','#8F969E'),density),1.26);
   for(let b=0;b<360;b+=30){
     let z=mod(b-f.heading+180,360)-180,card=b%90===0;
     if(abs(z)>lim||(!card&&density<.001))continue;
     const [X,Y]=mp(cx,cy,deg(z),r-49);
     const op=(card?1:density)*(1-soft(abs(z),lim-19,lim)*soft(k,0,.25))*mix(1,1-soft(abs(z),28,39),density);
     isolate(op,()=>label(card?'NESW'[b/90]:String(b),X,Y+(card?8:7),card?INK:METAL,'center',card?24:20,.3))
   }
   shape('M -10 0 L 10 0 L 0 14 Z',cx,top-17,1,SIGNAL);
   const glint=heat*.72+(a.full||0)*.28,angle=deg(glint*51);
   isolate(glint,()=>arc(cx,cy,r+3,-PI/2-angle,-PI/2+angle,SIGNAL,2.7))
 }
 nums(headingText(f.heading),cx+4,top+133-28*k,52+8*k,INK,'center',10,8.1)
}
function reserve(t,s){
 if(s.boost?.lock>.001||s.boost?.ready>.001)return detailReserve(t,s);
 const state=s.boost,lev=s.v.model.resources.boost,missing=!finite(lev);
 const amount=missing?0:cl(lev/100),ignition=state?.on||0,regen=state?.regen||0;
 const b=state||{width:0,thick:0,ready:0,on:0,full:0,r:-5,down:-9};
 const A=b.width,R=b.ready,B=b.thick,z=min(1,A+R);
 const x0=155-86*A+62*R,x1=422+280*A+313*R;
 const y=390-2.5*A-3*R;
 let n=41;
 const front=smo(t,b.down,b.down+1.10);
 const sweep=smo(b.r,.16,1.175);
 for(let i=0;i<n;i++){
   const j=i/(n-1),x=mix(x0,x1,j);
   const phase=cl(amount*n-i);
   const el=bell(j-amount+.015,.066);
   const entry=bell(j-mix(-.2,1.22,front),.123)*ignition;
   const done=bell(j-mix(-.23,1.23,sweep),.14)*R;
   const h=10.2+29.8*B+16.7*R*(1-B)+regen*2.7*el;
   const slant=2.22+11.6*B+6.45*R*(1-B);
   const w=4.15+6.15*A+3.95*R;
   const flash=max(.94*entry,done,.88*regen*el,.56*B*el);
   const orange=color(themeColor('#FF571F','#D84B18'),themeColor('#FF7A36','#E14D0E'),.25*B*el);
   const active=color(color(themeColor('#C9D0D2','#45515B'),orange,max(ignition,B,R)),themeColor('#FFF7E2','#232E38'),flash);
   const empty=color(themeColor('#353D42','#C1CAD1'),themeColor('#292F33','#C9D0D8'),B);
   // Cut the blades parallel to the two horizontal rails.
   ctx.beginPath();ctx.moveTo(x-slant-w/2,y+h);ctx.lineTo(x+slant-w/2,y-h);ctx.lineTo(x+slant+w/2,y-h);
   ctx.lineTo(x-slant+w/2,y+h);ctx.closePath();ctx.fillStyle=color(empty,active,phase);ctx.fill()
 }
 isolate(1-soft(A,0,.35),()=>changeLabel('BOOST','REGEN',50-25*A,400-23*R,regen,'left',color(METAL,SIGNAL,ignition),23,2.3,9));
 isolate(soft(R,.65,1)*(1-soft(A,0,.12)),()=>label('READY',49,418+(1-b.full)*7,SIGNAL,'left',39,2.3));
 const h=22+(amount>=.995?31:40)*A+24*R,unit=23+11*A+10*R,tx=mix(510,910,z),sz=missing?'--':String(round(amount*100));
 const sy=y-h/2+1,ratio=unit*.78+5+6*z;
 nums(sz,tx-ratio,sy,h,color(INK,SIGNAL,.87*ignition), 'right',mix(12.8,9.3,z),7.4);
 type('%',tx,sy+h-1,unit,color(color(INK,METAL,z),SIGNAL,.93*ignition),'right',0,500,'M')
}

let noFlash=false;
function patch(pts,col){
 ctx.beginPath();for(const p of pts)ctx.lineTo(...p);ctx.closePath();ctx.fillStyle=col;ctx.fill()
}
function endLight(eta){
 if(noFlash||quiet||eta<=0||eta>1.05)return 0;
 const u=mod(1.05-eta,.35);
 return smo(u,.006,.056)*(1-smo(u,.165,.287))
}
function lengthFor(eta){
 let v=norm(4.5-eta,0,3.15);
 return (.75*v+.25*ease(v))*(.36+.64*soft(v,0,.07))
}
function arrivalText(x,y,eta,q){
 const arrive=quiet?1:smo(4.5-eta,0,.46);
 clip(x-180,y-25,360,32,()=>{
   isolate(1-arrive,()=>label('APPROACHING',x,y-32*arrive,SIGNAL,'center',26,2.8));
   isolate(arrive,()=>label('ARRIVAL',x,y+32*(1-arrive),color(SIGNAL,WHITE,q),'center',26,2.8))
 });
 const rim=soft(2.0-eta,0,.72);
 if(rim>.01)arc(x,y-105,187,0,TAU,color(MID,color(SIGNAL,WHITE,q),rim),1.65+rim*(1.4+3*q))
}
// Render both sides from the same snapped device-space interval.
function lampBand(top,height){
 const m=ctx.getTransform?.(),k=m&&(Math.abs(m.b)>Math.abs(m.d)?m.b:m.d),o=m&&(Math.abs(m.b)>Math.abs(m.d)?m.e:m.f);
 if(!finite(k)||!k||!finite(o))return [top,height];
 return [(round(top*k+o)-o)/k,round(height*Math.abs(k))/Math.abs(k)]
}
function quantumStatus(s,t,x,y,w,ink){
 const cue=s.extra?.qFuel,q=s.v.model.quantum;
 const p=cue?min(soft(t*1000-cue.start,0,225),soft(cue.end-t*1000,0,325)):0;
 const txt=content(s,t).status;
 if(!p){type(txt,x,y,25,ink,'right',2.45,600,'B',w);return}
 const a=quiet?1:p;
 isolate(a,()=>rect(x-min(w,363)*a,y-31,min(w,363)*a+7,42,SIGNAL));
 clip(x-w,y-32,w+5,43,()=>{
   isolate(1-a,()=>type(txt,x,y-a*37,25,ink,'right',2.45,600,'B',w));
   isolate(a,()=>type('QUANTUM FUEL   /   '+cue.band+'%',x-9,y+37*(1-a),25,ON_SIGNAL,'right',2,600,'B',min(w-16,342)))
 })
}
function etaCaption(s,t,x,y){
 const at=s.v.transit?.approach,active=at!=null&&finite(s.v.model.quantum.etaSeconds)&&!s.v.arrivalBlocked;
 const a=active?(quiet?1:smo(t*1000-at,150,650)):0;
 clip(x-180,y-25,360,32,()=>{
  isolate(1-a,()=>label('ETA',x,y-32*a,SIGNAL,'center',27,3.1));
  isolate(a,()=>label('APPROACHING',x,y+32*(1-a),SIGNAL,'center',26,2.8))
 })
}
function rollStatus(s,t,txt,x,y,w,ink=INK){
 const h=s.header;
 if(!h||quiet||s.v.stale||s.v.alarms.length||s.extra?.layer||s.overlay)
   return type(txt,x,y,25,ink,'right',2.4,600,'B',w);
 const prev=content({...s,v:h.v,boost:h.boost,extra:{coupled:h.coupled}},t).status;
 const u=smo(t*1000-h.start,0,215);
 if(prev===txt)return type(txt,x,y,25,ink,'right',2.4,600,'B',w);
 clip(x-w-2,y-29,w+5,39,()=>{
  const a=h.offset*(1-u);
  type(prev,x,y+38*(a-u),25,ink,'right',2.4,600,'B',w);
  type(txt,x,y+38*(1-u+a),25,ink,'right',2.4,600,'B',w)
 })
}
function arrivalBar(eta,hot){
 let p=lengthFor(eta);
 if(p<.0002)return;
 let join;
 let level=soft(2.9-eta,0,1.58),locked=soft(1.67-eta,0,.32);
 const [y0,h]=lampBand(8-5*level,14+11*level),shift=5+5*level;
 for(const direction of [1,-1]){
    ctx.save();ctx.translate(480,0);ctx.scale(direction,1);
    const maxlen=433,lead=maxlen*p,n=14,step=maxlen/n;
    clip(0,0,455,35,()=>{
     for(let i=0;i<n;i++){
       const a=i*step;
       let q=cl((lead-a)/step),thick=step-3.7;
       if(q<=0)continue;
       let x=maxlen-a,w=q*thick;
       const tip=bell((x-(maxlen-lead))-.52*step,29)*(1-locked);
       const warmth=.66+.34*level;
       let col=color(color(themeColor('#883118','#E5A185'),'#FF5921',warmth),themeColor('#FFE7BC','#BF5021'),tip*.91);
       if(locked>.001&&!noFlash&&!quiet)col=color(col,'#A4320B',.36*locked*(1-hot));
       col=color(col,themeColor('#FFFCF2','#1E2936'),hot);
       if(i===n-1&&locked>=.999){
         join=col;
         patch([[x+shift*.5,y0],[x-shift*.5,y0+h],[0,y0+h],[0,y0]],col);continue
       }
       if(i===n-1)w+=locked*(shift+4.3);
       patch([[x+shift*.5,y0],[x-shift*.5,y0+h],[x-shift*.5-w,y0+h],[x+shift*.5-w,y0]],col)
     }
    });
    ctx.restore()
 }
 // One continuous centre strip avoids opposing half-pixel clip edges.
 if(join)rect(477,y0,6,h,join)
}
function wings(eta,q){
 let age=2.13-eta;
 if(age<=0||eta<=0)return;
 // Three chiseled blades on each side. Their light and geometry respond to one finite cue.
 for(let dir of [1,-1]){
   ctx.save();ctx.translate(dir===1?0:960,299);ctx.scale(dir,1);
   for(let j=0;j<3;j++){
     const v=smo(age,.104*(2-j),.49+.104*(2-j));
     let x=45+52*j-(1-v)*123+6*q;
     let h=56+j*8,wh=3+j*1.65,d=53;
     let shade=color(color(themeColor('#672B1B','#EBC0AD'),themeColor('#FF6029','#E94F1B'),.28+.34*j),themeColor('#FFEED7','#8D421B'),q);
     const poly=[[x,-h],[x+wh,-h],[x+wh+d,0],[x+wh,h],[x,h],[x+d,0]];
     isolate(v*(.49+.205*j),()=>{
       patch(poly,shade)
     })
   }
   ctx.restore()
 }
}

function ignitionLights(s,t){
 const r=s.v.transit,eta=s.v.model.quantum.etaSeconds;
 if(!r||s.v.cue==null||!finite(eta)||s.v.stale||s.v.arrivalBlocked||r.silenced)return null;
 const u=max(0,min(eta,r.minETA??eta)-cl(t-r.etaAt/1000,0,.085));
 // Single timed burst per trip. Repeated/quantised ETA packets cannot restart the pulses.
 const hot=r.fireAt!=null&&eta>0?endLight(1.05-(t-r.fireAt/1000)):0;
 return {eta:u,hot}
}
// Independent typography and line breaking. Measure display glyphs, including mixed scripts.
function tidy(s){return String(s||'').replace(/[\x00-\x1f\x7f]/g,' ').replace(/\s+/g,' ').trim().slice(0,180)}
function craftName(make,rawName){
 let name=tidy(rawName),maker=tidy(make),low=name.toLowerCase();
 const aliases=['Origin Jumpworks','Roberts Space Industries','Aegis Dynamics','Anvil Aerospace','Musashi Industrial and Starflight Concern','Consolidated Outland'];
 const short=['Origin','RSI','Aegis','Anvil','MISC','C.O.'];
 const i=aliases.findIndex((s,i)=>[s.toLowerCase(),short[i].toLowerCase()].includes(maker.toLowerCase()));
 const list=i<0?[maker]:[aliases[i],short[i]];
 for(let item of list)if(item&&low.startsWith(item.toLowerCase()+' ')){
    name=name.slice(item.length).trim();break
 }
 return {name:name||'',maker:maker.toUpperCase()}
}
function fitMark(s,maxW,maxH,minH=22,space=-.046){
 let width=metricWidth(s,100,space*100);
 let size=max(minH,min(maxH,100*maxW/max(width,1)));
 for(let attempts=0;attempts<25&&size>minH&&metricWidth(s,size,space*size)>maxW;attempts++)size=max(minH,size-.38);
 return {size,w:metricWidth(s,size,space*size)};
}
const textMemo=new Map();
function modelLayout(maker,ship){
 const {name, maker:make}=craftName(maker,ship);
 let id=DisplayTheme.light+'|'+name+'\n'+make;
 if(textMemo.has(id))return textMemo.get(id);
 let maxW=832,one=fitMark(name,maxW,384),lines=[name],size=one.size;
 const clusters=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter('en',{granularity:'grapheme'}).segment(name)].map(seg=>seg.segment):Array.from(name);
 if(size<115&&(/\s|[\u3000-\u9fff]/u.test(name)||size<54)){
    let best=Infinity;
    const breaks=typeof Intl.Segmenter==='function'&&/[　-鿿]/u.test(name)?new Set([...new Intl.Segmenter('zh-Hans',{granularity:'word'}).segment(name)].map(r=>r.index)):null;
    for(let i=1;i<clusters.length;i++){
      let a=clusters.slice(0,i).join('').trim(),b=clusters.slice(i).join('').trim();
      if(!a||!b)continue;
      const left=metricWidth(a,100,-4.6),right=metricWidth(b,100,-4.6);
      const ideal=/\s/.test(clusters[i])||/\s/.test(clusters[i-1])||/[\u3000-\u9fff]/u.test(clusters[i])||clusters[i-1]==='-';
      let value=max(left,right)+abs(left-right)*.14+(ideal?0:560)+(breaks&&!breaks.has(clusters.slice(0,i).join('').length)?205:0);
      if(value<best){
       best=value;lines=[a,b];
       size=min(fitMark(a,maxW,151,44).size,fitMark(b,maxW,151,44).size)
      }
    }
 }
 const trim=(s,px,space,font,wt,w)=>{
   if(metricWidth(s,px,space,font,wt)<=w)return s;
   let a=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter('en',{granularity:'grapheme'}).segment(s)].map(r=>r.segment):Array.from(s);
   let left=a.slice(0,-9),right=a.slice(-9);
   while(left.length&&metricWidth(left.join('')+'…'+right.join(''),px,space,font,wt)>w)left.pop();
   return left.join('').trimEnd()+'…'+right.join('').trimStart()
 };
 lines=lines.map(line=>trim(line,size,-.046*size,'I',400,maxW));
 const manufacturer=trim(make,25,4.6,'B',600,833);
 const caps=lines.map(HorizonFace.model);
 const height=DisplayTheme.light?min(...caps.map(s=>HorizonFace.fit(s,size*.64,810,16))):0;
 const result={lines,size,manufacturer,caps,height};
 if(textMemo.size>96)textMemo.clear();
 textMemo.set(id,result);return result;
}
let ORANGE_FIELD,ENAMEL;
DisplayTheme.watch(()=>{
 ORANGE_FIELD=themeColor(SIGNAL,BG);
 ENAMEL=themeColor('#FFFFFF',INK);
});
function quickWing(x,y,w,col,k){
 // Three offset airfoils cut on a common rake.
 ctx.save();ctx.translate(x,y);ctx.scale(w/208,w/208);
 for(let j=0;j<3;j++){
   let p=smo(k,.138*j,.724+.138*j);
   let right=207-j*18,left=0+j*38,h=14,stripY=j*18;
   const a=right-(right-left)*p;
   if(p>.001)patch([[a,stripY],[right,stripY],[right-h,stripY+h],[a+15*p,stripY+h]],col)
 }
 ctx.restore()
}
function shipLetters(layout,e,L){
 const {lines,size,manufacturer}=layout;
 const cy=manufacturer?315:335;
 const bline=cy+size*.353-(lines.length-1)*size*.498;
 const tone=ENAMEL;
 for(let i=0;i<lines.length;i++){
   const text=lines[i],lag=.056*i;
   const a=smo(e,.271+lag,.764+lag),b=smo(e,L-.711+lag,L-.294+lag);
   const yy=bline+i*size*.998;
   const ink=soft(a,.05,.88)*(1-soft(b,.11,1));
   const gap=-.046*size+min(3,size*.011)*(1-a);
   const shift=(1-a)*min(51,size*.283)-b*min(25,size*.156);
   isolate(ink,()=>{
     const base=yy+shift,scale=1-.034*(1-a);
     ctx.translate(480,base);ctx.scale(scale,scale);
     if(layout.height>=17&&HorizonFace(layout.caps[i],0,0,layout.height,810,tone,'center',16,8.5))return;
     type(text,0,0,size,tone,'center',gap,400,'I',848)
   })
 }
 const mk=span(e,.48,.92,L-.718,L-.34);
 isolate(mk,()=>label(manufacturer,480,(581)+15*(1-mk),ENAMEL,'center',25,4.6))
}
function canopy(e,L){
 const cut=246,slug=1520;
 let lead=-347+slug*smo(e,0,.548);
 let rear=-347+slug*smo(e,L-.562,L);
 // The orange field and its leading cuts share a single moving edge.
 function sail(l,r,col){if(r>l)patch([[l+cut,0],[r+cut,0],[r,640],[l,640]],col)}
 sail(rear,lead,ORANGE_FIELD);
 for(let start of [lead,rear]){
   const entering=start===lead;
   const ink=entering?ORANGE_FIELD:BG;
   sail(start+9,start+27,ink);sail(start+36,start+47,ink);sail(start+56,start+62,ink)
 }
 ctx.beginPath();ctx.moveTo(rear+cut,0);ctx.lineTo(lead+cut,0);ctx.lineTo(lead,640);ctx.lineTo(rear,640);ctx.closePath();ctx.clip();
}

function welcomePlate(s,t,o){
 if(o.ship){Boarding.paint(o,t,960,640);return}
 const L=(o.end-o.start)/1000,e=t-o.start/1000;
 if(e<0||e>L)return;
 ctx.save();
 const layout=modelLayout(o.maker,o.name);
 const tm=quiet?1.44:e;
 canopy(tm,L);
 // The three cuts of the instrument mark expand together, then settle into the wing.
 const k=span(tm,.12,.68,L-.72,L-.33),fold=1-k;
 const px=49+fold*3,py=48+fold*9;
 quickWing(px,py,204-148*fold,ENAMEL,k);
 const lab=span(tm,.314,.69,L-.71,L-.321);
 isolate(lab,()=>label('WELCOME ABOARD',910,86+9*(1-lab),ENAMEL,'right',30,4.12));
 const r=smo(tm,.262,.791),last=smo(tm,L-.708,L-.319);
 if(last<r&&layout.manufacturer)ln(50+860*last,515,50+860*r,515,ENAMEL,2.2);
 // The model and maker rise on opposite sides of the same baseline.
 clip(31,108,898,497,()=>shipLetters(layout,tm,L));
 ctx.restore()
}
// The footer rule and external-pressure readout are the only moving instruments.
// Keep the value locked to one pointer while the graduated strip slides beneath it.
function pressureRuler(value,e,p){
 const y=466-24*p;
 const shade=gradient(48,0,912,0,[0,color(HAIR,BG,p)],[.21,color(HAIR,themeColor('#535B61','#9EA5AD'),p)],[.5,color(HAIR,themeColor('#767F84','#7B828A'),p)],[.79,color(HAIR,themeColor('#535B61','#9EA5AD'),p)],[1,color(HAIR,BG,p)]);
 ln(50,y,910,y,shade,1.65);
 if(p<.001)return;
 for(let i=0;i<84;i++){
   const x=480+(i-value*50)*17.5;
   if(x<47||x>913)continue;
   let d=abs(x-480)/433;
   const v=span(e,.125+d*.181,.498+d*.246,1.877-d*.12,2.212-d*.112);
   const major=i%10===0,mid=i%5===0;
   const fade=v*(1-smo(d,.63,1));
   isolate(fade,()=>{
     ln(x,y-2,x,y-2-(major?32:mid?21:11)*v,major?themeColor('#8F999F','#626971'):mid?themeColor('#667279','#888F97'):themeColor('#465055','#A9B0B8'),major?2.45:1.8);
     if(i%20===0)isolate(smo(d,.21,.36),()=>type((i/50).toFixed(1),x,y+32,22,MID,'center',1.3,500))
   })
 }
 isolate(span(e,.19,.5,1.84,2.19),()=>{
  ln(480,y-50*p,480,y+9,SIGNAL,4.5);
  shape('M-8 -7 H8 L0 3 Z',480,y-50*p,1,SIGNAL);
 })
}

function pressureView(current,t,o){
 const m=current.v.model,p=m.vitals.pressure,e=quiet?1.25:t-o.start/1000;
 const s={...current,key:'pulse'},base=content(s,t);
 const swap=span(e,0,.377,1.97,2.426);
 mark(66,60,18,SIGNAL);
 changeLabel('ON FOOT','ENVIRONMENT',101,69,swap,'left',INK,27,3.3,11,true);
 const ext=finite(m.vitals.envTemp)?'EXTERNAL   '+numeric(m.vitals.envTemp).replace('-','−')+' °C':'ATMOSPHERE';
 const caution=valid(p)&&p<.80||!o.unsafe?'LOW PRESSURE':'UNSAFE AIR';
 if(e<1.88)changeLabel(base.status,ext,910,69,swap,'right',INK,25,2.5);
 else changeLabel(ext,'KEEP HELMET ON',910,69,1-swap,'right',color(SIGNAL,INK,swap),25,2.5);
 const home=1-span(e,0,.217,2.003,2.357);
 isolate(home,()=>{ctx.translate(0,-17*(1-home));primary(s,base,t,0)});
 wave(s,t,1-span(e,0,.179,2.023,2.418));
 const plate=span(e,.11,.495,1.79,2.12),text=span(e,.206,.59,1.724,2.03);
 const rise=1-smo(e,.11,.589),lower=smo(e,1.79,2.12);
 isolate(plate,()=>{
   ctx.translate(480,256+27*rise-17*lower);
   if(DisplayTheme.light&&HorizonFace(caution,0,-5,99,850-26*rise,SIGNAL,'center',15,9.1))return;
   let width=metricWidth(caution,162,.5,'C',600);
   ctx.scale(min(1.22,(872-26*rise)/width),1);
   type(caution,0,0,162,SIGNAL,'center',.5,600,'C')
 });
 isolate(text,()=>label('KEEP HELMET ON',480,335+17*(1-text),INK,'center',39,5.2-1.75*(1-text)));
 const rule=span(e,.072,.564,1.827,2.249);
 if(finite(p))pressureRuler(p,e,rule);else bottomRule();
 const f=1-span(e,0,.207,2.053,2.37),a=span(e,.121,.649,1.846,2.294);
 isolate(f,()=>{
    ctx.translate(0,16*(1-f));
    for(let j=0;j<3;j++)footSlot(base,j,t,0);
    label('PRESSURE',718,520,p<.8?SIGNAL:DIM,'left',23,2.3);
 });
 const value=numeric(p,2),h=46+20*a,unit=26+7*a,sep=9+6*a,space=-.3-.6*a;
 const x=mix(718,480-(numw(value,66,9)+15+metricWidth('atm',33,-.9,'M'))/2,a);
 const y=540-43*a-9*sin(a*PI);
 const w=nums(value,x,y,h,color(p<.8?SIGNAL:INK,INK,a),'left',11-1.76*a,9);
 type('atm',x+w+sep,y+h-1,unit,METAL,'left',space,400,'M')
}
// Show temperature directly on an indexed linear scale. There is no icon layer.
function tempTape(temp,a,ink,entry,exit){
 const y=466-76*a;
 const gap=14.1;
 const tbegin=Math.ceil(temp-32);
 const tend=floor(temp+32);
 const opacity=soft(a,0,.64);
 const ramp=l=>cl(1-soft(abs(l),.62,1));
 const scaleColor=(x,tint)=>color(BG,tint,ramp((x-480)/432));
 const grad=gradient(47,0,913,0,[0,color(HAIR,BG,a)],[.18,color(HAIR,themeColor('#717B7F','#7F868E'),a)],[.5,color(HAIR,themeColor('#9AA2A7','#5A6169'),a)],[.82,color(HAIR,themeColor('#717B7F','#7F868E'),a)],[1,color(HAIR,BG,a)]);
 ln(50,y,910,y,grad,1.55);
 if(a<=0)return;
 for(let i=tbegin;i<=tend;i++){
    const x=480+gap*(i-temp);
    const d=(x-480)/435;
    let u=smo(entry,abs(d)*.12,.84+abs(d)*.12)*(1-smo(exit,.13*(1-abs(d)),1-.13*abs(d)));
    if(x<=47||x>=913||u<=0)continue;
    let full=mod(i,10)===0,mid=mod(i,5)===0;
    let col=scaleColor(x,full?INK:mid?themeColor('#B3B9BC','#434A52'):themeColor('#6D777B','#838A92'));
    const height=(full?42:mid?27:14)*u;
    isolate(opacity,()=>{
      ln(x,y-1,x,y-1-height,col,full?3.1:mid?2.15:1.7);
      if(full)isolate(u,()=>type(String(i).replace('-','−'),x,y+40+(1-u)*6,27,scaleColor(x,METAL),'center',.8,500))
    })
 }
 isolate(soft(a,.16,.8),()=>{
    const ytop=y-58*a;
    ln(480,ytop,480,y+6,ink,4.5);
    shape('M-8 -7 H8 L0 3 Z',480,ytop,1,ink)
 })
}

function thermalView(current,t,o){
 const s={...current,key:'pulse'},m=s.v.model,base=content(s,t),hot=o.hot,old=round(o.from);
 const e=quiet?1:t-o.start/1000,temp=m.vitals.envTemp;
 const G=span(e,.22,.71,1.52,2.022),swap=span(e,.031,.36,1.89,2.24);
 const handoff=span(e,0,.25,2.018,2.31);
 const ink=SIGNAL;
 mark(66,60,18,SIGNAL);
 changeLabel('ON FOOT','EXTERNAL TEMP',101,69,swap,'left',INK,27,3.3,11,true);
 changeLabel(s.v.alarms[0]||base.status,hot?'TEMP RISE':'TEMP DROP',910,69,swap,'right',color(INK,SIGNAL,swap),25,2.5);
 isolate(1-handoff,()=>{ctx.translate(-12*handoff,0);primary(s,base,t,0)});
 wave(s,t,1-span(e,0,.225,2.032,2.35));
 const entry=norm(e,.356,.748),exit=norm(e,1.57,1.966);
 tempTape(temp,G,ink,entry,exit);
 const moving=span(e,.052,.614,1.67,2.277);
 const fade=span(e,.016,.272,2.014,2.288);
 const u=span(e,.32,.64,1.574,1.94);
 const minor=span(e,1.90,2.315,3.41,3.95);
 isolate(1-fade,()=>{
   ctx.translate(0,fade*15);
   for(let j=0;j<4;j++)if(j!==2)footSlot(base,j,t,0);
   isolate(1-soft(moving,.001,.031),()=>label('EXT TEMP',503,520,color(DIM,SIGNAL,minor),'left',23,2.3))
 });
 // The one and only numeric layer anchors to the footer cell, then lifts into the centre.
 const txt=String(round(temp));
 const h=mix(46,144,moving),w=numw(txt,h,9);
 const fs=mix(26,64,moving),sep=mix(9,24,moving);
 const unit=metricWidth('°C',fs,-.3-moving,'M');
 const px=mix(503,480-(numw(txt,144,9)+metricWidth('°C',64,-1.3,'M')+24)/2,moving);
 const py=mix(540,133,moving);
 const hide=soft(moving,.006,.1)*(1-soft(moving,.69,.84));
 isolate(hide,()=>rect(px-20,py-12,w+unit+sep+39,h+25,BG));
 nums(txt,px,py,h,color(INK,SIGNAL,minor),'left',mix(11,8.6,moving),9);
 type('°C',px+w+sep,py+h-(1+2*moving),fs,color(METAL,SIGNAL,minor),'left',-.3-moving,400,'M');
 isolate(u,()=>{
   const v=round(temp-old),difference=(v>0?'+':'')+String(v);
   ctx.translate(0,(1-u)*17);
   ln(50,482,910,482,HAIR,1.6);
   label('BEFORE',50,561,DIM,'left',23,2.6);
   type(String(old).replace('-','−')+' °C',180,567,41,INK,'left',0,500,'B');
   const delta=String(difference).replace('-','−')+' °C';
   label('CHANGE',603,561,DIM,'left',23,2.6);
   type(delta,910,567,41,ink,'right',0,500,'B')
 })
}

// Shared calibrated range, live forecast and flight-phase track.
// The annunciator already distinguishes minor faults from warnings. Only share
// its header when every active code is accounted for by that minor annunciator.
function qtForecastVisible(s){
 const {v,key}=s,a=s.extra?.ann,f=v.estimate;
 if(!f||v.stale||v.arrivalBlocked||a?.major||!['align','tunnel'].includes(key))return false;
 if(key==='tunnel'&&f.burn==null)return false;
 return !v.alarms?.length||!!a&&v.alarms.every(k=>Object.hasOwn(systemNames,k)&&a.keys.includes(k)&&
   !/^MAJOR/.test(v.model?.context?.lamps?.[k.toLowerCase()]))
}
// Share the exact moving left edge with JourneyStrip, including at ignition.
function qtHeaderLayout(s,t,right,scale,origin){
 const f=s.v.estimate,a=s.extra?.ann,clock=s.brief?.clock;
 const tagX=origin+(origin===50?229:251),px=min(21,18*scale);
 const marker=f.from==='stock'?'STOCK':(f.from==='history'?'~ ':'')+f.name.toUpperCase();
 const tagW=min(98,metricWidth(marker,px,1,'B',600)+2);
 const code=a?.keys?.length?(a.keys.length>2?a.keys[0]+' +'+(a.keys.length-1):a.keys.join(' / ')):'';
 const warnW=code?min(103,metricWidth(code,19,1,'B',600)+3):0;
 const reserve=code?warnW+26:clock&&!s.v.cue&&!s.extra?.qFuel?(clock.ref||clock.est?111:80):0;
 const gap=s.extra?.qFuel?.band===25?48:20;
 const age=t-s.at/1000,u=s.key==='tunnel'?(quiet?1:smo(age,.03,.68)):0;
 const width=393+155*u;
 const sx=min(scale,(right-tagX-tagW-gap-10-reserve)/width);
 return {u,marker,px,tagX,tagW,code,warnW,sx,edge:right-width*sx}
}
function qtFuelStrip(s,t,right,y,scale,origin=50){
 if(!qtForecastVisible(s))return false;
 const f=s.v.estimate,travel=s.key==='tunnel',fuel=f.level;
 const {u,marker,px,tagX,tagW,code,warnW,sx}=qtHeaderLayout(s,t,right,scale,origin);
 const lock=s.v.transit?.fit?.lockedAt;
 const appear=quiet||lock==null?1:soft(t-s.v.transit.at/1000-lock,0,.35);
 isolate(appear,()=>type(marker,tagX,y+9+7*(1-appear),px,METAL,'left',1,600,'B',tagW));
 if(code){
  const x=tagX+tagW+13;
  type(code,x,y+8,19,themeColor('#FFB265','#C85218'),'left',1,600,'B',warnW);
  for(let j=0;j<2;j++)ln(x+warnW+6+j*9,y+10,x+warnW+14+j*9,y-9,SIGNAL,3.5)
 }
 const age=t-s.at/1000;
 const blend=!quiet&&f.adjust&&!f.low?soft(t*1000-f.adjust.at,0,500):1;
 const x=-393-155*u,burn=blend<1?mix(f.adjust.burn,f.burn,blend):f.burn||0;
 ctx.save();ctx.translate(right,y);ctx.scale(sx,scale);
 const grad=ctx.createLinearGradient(0,20,0,46);
 grad.addColorStop(0,BG);grad.addColorStop(1,BG+'00');rect(x-17,-24,34-x,70,grad);
 const text=(str,xx,width,col=METAL,number=false)=>type(str,xx,5,number?26:18,col,number?'right':'left',0,600,'B',width);
 const unit=v=>v>0&&v<.05?'<0.1%':v.toFixed(1)+'%';
 const cue=s.extra?.qFuel,flash=cue?min(soft(t*1000-cue.start,0,225),soft(cue.end-t*1000,0,325)):0;
 if(flash)isolate(flash,()=>{
   const low=cue.band===25;
   rect(x-6,low?-22:-18,154,low?35:29,SIGNAL);
   if(low){
     // Use the spare space beside Q-FUEL, leaving the burn and arrival numbers unobstructed.
     const cx=x-24;
     for(let j=0;j<4;j++)polar(cx,-4,3,j*PI/2,14,j*PI/2,SIGNAL,3.4);
     dot(cx,-4,2.5,SIGNAL)
   }
 });
 const hot=flash>.52?ON_SIGNAL:null;
 text('Q-FUEL',x,60,hot||METAL);text(unit(fuel),x+143,79,hot||INK,true);
 isolate(1-(travel?(quiet?1:soft(age,0,.31)):0),()=>{
  ctx.translate(0,-12*u);
  text('EST. RANGE',-220,106);
  text(f.range.toFixed(1)+' Gm',0,112,INK,true)
 });
 isolate(travel?(quiet?1:soft(age,.38,.71)):0,()=>{
  ctx.translate(40*(1-u),12*(1-u));
  text('EST. BURN',-357,91);
  text(unit(burn),-181,82,f.low?WARN:SIGNAL,true)
 });
 isolate(travel?(quiet?1:soft(age,.33,.73)):0,()=>{
  ctx.translate(0,12*(1-u));text('ARRIVAL',-155,73);
  text(f.low?'LOW':unit(max(0,fuel-burn)),0,80,f.low?WARN:INK,true)
 });
 rect(x,14,-x,3,HAIR);
 const end=x*(1-fuel/100),edge=end+x*min(fuel,burn)/100*u;
 rect(x,14,edge-x,3,INK);rect(edge,14,end-edge,3,f.low?WARN:SIGNAL);
 if(!quiet&&end-edge>2&&age>.55){
  const p=frac((age-.55)/1.48),k=soft(p,0,.85),a=soft(p,0,.16)*(1-soft(p,.32,.82)),tip=end-8.3*k;
  clip(max(edge,end-12),14,min(12,end-edge),3,()=>{
   isolate(.34*a,()=>rect(tip,14,end-tip,3,'#903017'));
   const line=ctx.createLinearGradient(tip-2.6,0,tip+3.6,0);
   line.addColorStop(0,'#ffbc7700');line.addColorStop(.31,'#ffdeab');line.addColorStop(.56,'#ffcf91');line.addColorStop(1,'#ffaf6800');
   isolate(.94*a,()=>rect(tip-2.6,14,6.2,3,line))
  })
 }
 ctx.restore();return true
}
// Use real instrument data first. Host continuity is for the bottom rail only.
function routeAmount(s){
 const m=s.v.model,left=m.quantum.remainingM,first=s.v.transit?.first;
 if(first>0&&finite(left))return cl(1-left/first);
 return finite(m.routeFraction)&&m.routeFraction>=0&&m.routeFraction<=1?m.routeFraction:null
}
function unknownRoute(x,y,w,t){
 rect(x,y,w,4,HAIR);
 const u=(quiet||noFlash) ? .5 : .5-.5*cos(t*2.4);
 rect(x+w*.86*u,y,w*.14,4,SIGNAL)
}
function qtTrack(s,t,p,left,right,y,baseline,percentY,scale=1){
 const r=s.v.transit,f=s.v.estimate;
 const split=f?.edge??r?.profileEdge;
 if(!r||!split||r.phase==null||s.v.stale||s.v.arrivalBlocked)return false;
 const w=right-left;
 type((min(99.9,floor(1000*p)/10)).toFixed(1)+'%',right,percentY,39*scale,INK,'right',0,600,'B',151*scale);
 progressLine(left,y-2,w,p,SIGNAL);
 // Very short legs have a single apex, no synthetic cruise.
 const edge=!quiet&&f?.adjust?.edge?mix(f.adjust.edge,split,soft(t*1000-f.adjust.at,0,500)):split;
 const markers=edge>=.5?[.5]:[edge,1-edge];
 for(const u of markers){
  const x=left+u*w;rect(x-4,y-10,8,20,BG);rect(x-1.5,y-10,3,20,p>=u?SIGNAL:METAL);
  if(Math.abs(u-.5)*w>146*scale)
   type((u*100).toFixed(1)+'%',cl(x,left+36*scale,right-36*scale),baseline,22*scale,p>=u?INK:METAL,'center',0,600,'B',77*scale)
 }
 dot(left+p*w,y,10,BG);dot(left+p*w,y,7,SIGNAL);
 const phase=quiet?1:soft(t*1000-r.phaseAt,0,460);
 const stamp=r.approach??r.pulses;
 const exit=stamp==null?0:quiet||stamp===r.at?1:soft(t*1000-stamp,0,460);
 const name=['ACCELERATION','CRUISE','APPROACHING'];
 const line=(id,a,offset)=>{
  if(id==null)return;
  isolate(a*(1-exit),()=>label(name[id],(left+right)/2,baseline+offset*scale,INK,'center',23*scale,2*scale))
 };
 clip((left+right)/2-170*scale,baseline-22*scale,340*scale,29*scale,()=>{
  line(r.lastPhase,1-phase,-29*phase);
  line(r.phase,phase,29*(1-phase)-29*exit)
 });
 return true
}
function qtCabinStrip(s,t,w){
 const a=s.v.cabin;
 if(!a||s.horizon||s.overlay||s.brief?.risk||s.brief?.life||s.v.alarms.length||s.v.stale)return;
 const left=(a.due-t*1000)/1000,age=t-a.at/1000;
 if(left<=0)return;
 const u=quiet?1:soft(age,.02,.44),n=Math.ceil(left),padX=w*.055;
 const caption='EST.  '+pad(floor(n/60))+':'+pad(n%60);
 isolate(u*soft(left,0,.22),()=>{
  ctx.translate(0,-25*(1-u));
  rect(padX,2,w-2*padX,26,BG);
  type(caption,w-padX,21,20,INK,'right',1.5,600,'B',196);
  if(a.name)isolate(1-soft(age,3,3.82),()=>type(a.name.toUpperCase(),padX,21,19,METAL,'left',2,600,'B',w*.52));
  const p=a.total>0?cl(1-a.left/a.total*cl(left/max(.001,(a.due-(a.liveAt??a.at))/1000))):null;
  rect(padX,26,w-2*padX,2,HAIR);
  if(p!==null)rect(padX,26,(w-2*padX)*p,2,SIGNAL)
 })
}
