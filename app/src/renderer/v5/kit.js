'use strict';
// Artboard is the monitor's actual pixel grid.
const W=960,H=640, PI=Math.PI,TAU=PI*2, sin=Math.sin,cos=Math.cos,abs=Math.abs,min=Math.min,max=Math.max,pow=Math.pow,floor=Math.floor, round=Math.round,sqrt=Math.sqrt;
const c=document.getElementById?.('preview')||document.createElement('canvas');
c.width=960;c.height=640;if(!c.parentNode)document.body.append(c);
const ctx=c.getContext('2d',{alpha:false});
const cl=(x,a=0,b=1)=>min(b,max(x,a)), mix=(a,b,p)=>a+(b-a)*p,
  norm=(x,a,b)=>cl((x-a)/(b-a)), ease=t=>t*t*(3-2*t), smoother=t=>t*t*t*(t*(6*t-15)+10),
  soft=(x,a,b)=>ease(norm(x,a,b)),smo=(x,a,b)=>smoother(norm(x,a,b)),out=(x,a,b)=>1-pow(1-norm(x,a,b),4),
  bell=(a,w)=>Math.exp(-a*a/(w*w)),pad=(n,k=2)=>String(n).padStart(k,'0'),mod=(x,n)=>((x%n)+n)%n,frac=x=>mod(x,1),
  deg=a=>a*PI/180, ang=(a,b)=>mod(a-b+PI,TAU)-PI;
function color(a,b,p){p=cl(p);if(p===0)return a;if(p===1)return b;const i=parseInt(a.slice(1),16),j=parseInt(b.slice(1),16);return '#'+[16,8,0].map(n=>round(mix((i>>n)&255,(j>>n)&255,p)).toString(16).padStart(2,'0')).join('')}
function isolate(op,fn){if(op<=.0001)return;ctx.save();ctx.globalAlpha*=cl(op);fn();ctx.restore()}
function clip(x,y,w,h,fn){ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();fn();ctx.restore()}
function rect(x,y,w,h,col=INK){ctx.fillStyle=col;ctx.fillRect(x,y,w,h)}
function dot(x,y,r,col=INK){if(r<=0)return;ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill()}
function ln(x1,y1,x2,y2,col=INK,l=2,cap='butt'){ctx.lineWidth=l;ctx.strokeStyle=col;ctx.lineCap=cap;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()}
function arc(x,y,r,a=0,b=TAU,col=INK,l=2,cap='butt'){if(r<=0||b<=a)return;ctx.lineWidth=l;ctx.strokeStyle=col;ctx.lineCap=cap;ctx.beginPath();ctx.arc(x,y,r,a,b);ctx.stroke()}
function polar(x,y,r,a,rr,b,col,l=2,cap='butt'){if(capture&&capture.length<144){const x1=x+r*sin(a),y1=y-r*cos(a),x2=x+rr*sin(b),y2=y-rr*cos(b);capture.push({point:u=>[mix(x1,x2,u),mix(y1,y2,u)],col,width:l})}ln(x+r*sin(a),y-r*cos(a),x+rr*sin(b),y-rr*cos(b),col,l,cap)}
function shape(commands,x,y,scale,col,w=0,rot=0){ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.rotate(rot);let path=new Path2D(commands);if(w){ctx.lineWidth=w;ctx.strokeStyle=col;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke(path)}else{ctx.fillStyle=col;ctx.fill(path)}ctx.restore()}
// Resolve both measurement and paint through the same weight, including during
// motion. A changing size or baseline must never switch the typeface.
function instrumentStyle(font,weight){
  if(font==='M'||font==='I')return {font:'B',weight:500};
  if(DisplayTheme.light&&font==='B'&&weight===600)weight=500;
  return {font,weight}
}
function type(t,x,y,px=24,col=INK,align='left',track=0,weight=500,font='B',width=1500){
  if(DisplayTheme.light&&px<=29&&col===SIGNAL)col='#C94010';
  ({font,weight}=instrumentStyle(font,weight));
  ctx.save();ctx.font=weight+' '+px+'px '+font+', "Microsoft YaHei UI", "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif';ctx.letterSpacing=track+'px';ctx.textBaseline='alphabetic';ctx.textAlign=align;ctx.fillStyle=col;
  const fit=min(1,width/max(ctx.measureText(t).width,1));
  ctx.translate(x,y);if(fit<1)ctx.scale(fit,fit);
  ctx.fillText(t,align==='right'?track:align==='center'?track/2:0,0);ctx.restore()
}
function label(t,x,y,col=DIM,align='left',px=24,track=2.6){type(t,x,y,px,col,align,track,600)}

// Called explicitly by both title rollers and static views. Keep the slash and
// subtitle clear in flight, and reserve the same space on either side of a cut.
function pageTitle(text,x,y,ink=INK,limit=304,mobile=false){
  if(!text)return;
  const span=min(limit,mobile?265:text==='FLIGHT'?111:text==='QUANTUM'?165:340);
  if(DisplayTheme.light){
    const cap=mobile?19:17.8;
    const gap=cl(26+(span-4-HorizonFace.width(text,cap,26))*100/(cap*max(1,text.length-1)),12,26);
    if(HorizonFace(text,x+1,y,cap,span-4,ink===SIGNAL?'#C94010':ink,'left',gap,mobile?10:10.3))return
  }
  type(text,x,y,mobile?29:27,ink,'left',mobile?3.55:3.3,600,'B',span)
}

// Large event copy shares the Horizon outline; preserve the original type and
// baseline for the dark scene and for text outside the supplied alphabet.
function eventTitle(text,x,y,px,ink,align,track,weight,font,width,cap=px*.64){
  if(DisplayTheme.light&&HorizonFace(text,x,y,cap,width-8,ink,align,16,8.5))return;
  type(text,x,y,px,ink,align,track,weight,font,width)
}

// Drawn, tabular, monoline figures. 66 by 100, square ends and continuous corners.
const digits=[
'M33 4 C14 4 5.2 16.2 5.2 36.6 L5.2 63.4 C5.2 83.8 14 96 33 96 C52 96 60.8 83.8 60.8 63.4 L60.8 36.6 C60.8 16.2 52 4 33 4 Z',
'M10 22 L37 5.6 L39.6 5.6 L39.6 99',
'M5.8 29.8 C6.9 13.7 18 4 34 4 C50.8 4 60 13.7 60 27 C60 38.1 54.6 45.5 42.2 56.4 L6.6 90 L6.6 94.8 L63 94.8',
'M6 5 L57.5 5 L57.5 8.3 L29 42 L29 43.9 L34.9 43.9 C52.4 43.9 61.2 53.2 61.2 69.3 C61.2 85.5 50.5 96 32.5 96 C15.4 96 5.8 87.3 4 72.2',
'M48 99 L48 5 L42.5 5 L3.9 65.6 L3.9 70.5 L66 70.5',
'M59 5.2 L11.7 5.2 L8.7 51.8 L10.6 51.8 C15.8 44.8 23.2 40.1 34.8 40.1 C51.9 40.1 61.4 51.1 61.4 67.1 C61.4 85 50.3 96 32.4 96 C16.9 96 6.4 87.9 4.7 73.6',
'M58.4 25.5 C56.1 11.2 47.9 4 33.7 4 C14.3 4 5.1 17.6 5.1 44.6 L5.1 61.6 C5.1 84.4 15.3 96 33.1 96 C50.8 96 61.2 84.2 61.2 66.6 C61.2 50.2 51.1 39.1 34.4 39.1 C17.2 39.1 5.6 51.1 5.6 66.6',
'M3 5.3 L60 5.3 L60 9 L18 99',
'M33 47.1 C17 47.1 8.4 38.9 8.4 25.8 C8.4 12.8 17.7 4 33 4 C48.3 4 57.6 12.8 57.6 25.8 C57.6 38.9 49 47.1 33 47.1 C15.2 47.1 4.9 56.7 4.9 71.4 C4.9 86 15.7 96 33 96 C50.3 96 61.1 86 61.1 71.4 C61.1 56.7 50.8 47.1 33 47.1 Z',
'M7.6 74.5 C9.9 88.8 18.1 96 32.3 96 C51.7 96 60.9 82.4 60.9 55.4 L60.9 38.4 C60.9 15.6 50.7 4 32.9 4 C15.2 4 4.8 15.8 4.8 33.4 C4.8 49.8 14.9 60.9 31.6 60.9 C48.8 60.9 60.4 48.9 60.4 33.4'
].map(d=>new Path2D(d))
const adv=k=>k===':'?15:k==='.'?14:k==='°'?29:k==='-'?44:66;
function dig(k,x,y,h,col=INK,w=8.8){
  ctx.save();ctx.translate(x,y);ctx.scale(h/100,h/100);ctx.lineCap='butt';ctx.lineJoin='round';ctx.lineWidth=DisplayTheme.light?w*(.83-.04*soft(h,54,61)-.09*soft(h,94,105)):w;ctx.strokeStyle=col;
  if(k===':'){const r=themeColor(6.7,5.35);dot(7.5,29,r,col);dot(7.5,76,r,col)}
  else if(k==='.')dot(7,92,6.6,col);
  else if(k==='°')arc(14.5,14.5,11.2,0,TAU,col,6.4);
  else if(k==='-')ln(0,50,44,50,col,w);
  else if(digits[+k])ctx.stroke(digits[+k]);ctx.restore()
}
function numw(s,h,gap=10){return ([...s].reduce((a,b)=>a+adv(b)+gap,0)-gap)*h/100}
function nums(s,x,y,h,col=INK,align='left',w=8.8,gap=10,colon=null){
  const width=numw(s,h,gap);x-=align==='center'?width/2:align==='right'?width:0;
  for(let k of s){dig(k,x,y,h,k===':'&&colon?colon:col,w);x+=(adv(k)+gap)*h/100}return width
}
function roll(last,next,p,x,y,h,col=INK,w=8.8,gap=10,colon=null,reverse=false) {
  const sign=reverse?-1:1,n=next.length;
  for(let i=0;i<n;i++){
    let k=next[i],prev=last[i],a=smo(p,(n-1-i)*.045,.84+(n-1-i)*.04);
    if(k===prev||a==1||a==0)dig(a==0?prev:k,x,y,h,k===':'&&colon?colon:col,w)
    else clip(x-4,y-h*.035,(adv(k)+gap*.75)*h/100+5,h*1.07,()=>{
      isolate(1-a**2,()=>dig(prev,x,y-sign*h*1.13*a,h,col,w))
      isolate(1-(1-a)**2,()=>dig(k,x,y+sign*h*1.13*(1-a),h,col,w))
    });
    x+=(adv(k)+gap)*h/100
  }
}
function mark(x,y,r,col=SIGNAL){Meridian.emblem(ctx,x,y,r,col)}
// @flight
function head(page,right,tint=SIGNAL,rightCol=INK){
  section('header',()=>{
if(!cut)mark(66,60,18,tint);pageTitle(page,101,69);
  if(typeof right==='function')right();else label(right,910,69,rightCol,'right',25,2.5)})

}
function metric(x,y,l,v,u,opt={}){
  const h=opt.h||46,w=opt.w||11,gap=opt.gap||10;
  label(l,x,y,opt.label||DIM,'left',opt.px||24,2.4);
  const mw=numw(v,h,gap), yy=y+(opt.dy||20);
  nums(v,x,yy,h,opt.col||INK,'left',w,gap);
  if(u)type(u,x+mw+(opt.sep||10),yy+h-1,opt.unitPx||31,opt.unitCol||METAL,'left',-.3,500,'M');
}
function headerPair(left,right,col=INK){
  const w=metricWidth(right,25,2.5,'B',600);
  label(right,910,69,col,'right',25,2.5);dot(888-w,60.5,3.5,MID);label(left,865-w,69,METAL,'right',25,2.5)
}

// @endflight
// Finite accent pulses are disabled when reduced motion is requested.
let quiet=false;
function sample(seed){return frac(sin(seed*74.4317+119.09)*71317.3711)}
function pulseTrain(t,interval,count,span=.55) {
  if(quiet)return 0;
  const i=floor(t/interval),p=(t-i*interval)/span;
  return (t<0||i>=count||p>1)?0:smo(p,0,.30)*(1-soft(p,.48,1))
}
// @flight
function displayLineWidth(text,size,track,outlined){
 return outlined?HorizonFace.width(text.toUpperCase(),size*.65,19):metricWidth(text,size,track)
}
function largeText(s,x,y,size=70,tint=INK,maxWidth=490,align='left',outlined=DisplayTheme.light){
 if(!s)return;
 if(outlined&&HorizonFace(s.toUpperCase(),x+8,y-.09*size,.65*size,maxWidth-18,tint,align,19,8.5))return;
 type(s,x,y,size,tint,align,-size*.044,400,'I',maxWidth)
}
function bottomRule(){rect(50,465,860,1.5,HAIR)}
function progressLine(x,y,w,amount,accent){
 rect(x,y,w,4,HAIR);rect(x,y,cl(amount)*w,4,accent);
}
function hudLights(cx,cy,outer,inner,n,fill,ink,base=HAIR,ht=9,gap=4) {
  let space=(outer-inner)/n;
  for(let j=0;j<n;j++){
    const u=cl(fill*n-j);
    const x=inner+(n-1-j)*space;
    let col=color(base,ink,u);
    rect(cx+x+gap*.5,cy-ht/2,space-gap,ht,col);
    rect(cx-x-space+gap*.5,cy-ht/2,space-gap,ht,col);
  }
}
// @endflight
