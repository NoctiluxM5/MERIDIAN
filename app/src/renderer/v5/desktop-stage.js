'use strict';
let startedInClock=true;
function launchTitle(age,scene,landing){
 if(scene!=='clock'||quiet||age>=1.62)startedInClock=false;
 if(!startedInClock)return;
 // Both palettes draw the same wordmark, with one clock and one path.
 // A responsive dashboard covers the whole screen. Flight uses the 3:2 stage.
 const w=landing?c.width:W,h=landing?c.height:H,s=min(w/W,h/H);
 const mark=landing||{x:66,y:60,scale:1};
 const out=smo(age,1.009,1.46),k=smo(age,.015,.619);
 isolate(1-smo(age,1.266,1.604),()=>rect(0,0,w,h,BG));
 isolate(1-smo(age,.996,1.253),()=>{
   ctx.translate((w-W*s)/2,(h-H*s)/2);ctx.scale(s,s);
   Meridian.word(ctx,480,356,55,INK,soft(age,.09,.76),2+8*(1-smo(age,.12,.72))+8*smo(age,1,1.29));
   isolate(soft(age,.44,.79),()=>label(showcase?'1.6.1-dev   DEMO':'1.6.1-dev',480,454,DIM,'center',18,4.2));
 });
 // Cover the stationary mark while its moving instance is in flight.
 ctx.save();
 ctx.translate(mark.x,mark.y);ctx.scale(mark.scale,mark.scale);
 isolate(1-smo(age,1.432,1.609),()=>rect(23,-36,362,73,BG));
 rect(-22,-18,44,36,BG);
 ctx.restore();
 const scale=mix(s,mark.scale,out);
 ctx.save();
 ctx.translate(mix(w/2,mark.x,out),mix(h/2-103*s,mark.y,out));
 ctx.scale(scale,scale);
 Meridian.emblem(ctx,0,0,mix(74,18,out),SIGNAL,k);
 ctx.restore();
}
// Desktop only. Carry fractional frame time across high refresh rates.
const DesktopQuality=(()=>{
 const limits={eco:2073600,balanced:2560000,high:4096000,native:Infinity};
 let key='balanced',next=-Infinity,period=0;
 let pixels=null;
 function configure(value,output){
  pixels=Array.isArray(output)&&output.length===2&&output.every(v=>Number.isSafeInteger(v)&&v>0)?output:null;
  const choice=Object.hasOwn(limits,value)?value:'balanced';
  if(choice!==key){key=choice;next=-Infinity}
 }
 function due(ms,resting){
  const step=1000/(resting||key==='eco'?30:60);
  if(step!==period||ms-next>=step){next=ms;period=step}
  if(ms+.15<next)return false;
  next+=step;
  return true
 }
 function scale(w,h,dpr){
  const edge=key==='balanced'||key==='eco'?4096:Infinity;
  return Math.min(dpr,Math.sqrt(limits[key]/(w*h)),edge/Math.max(w,h))
 }
 function size(w,h,dpr){
  const [x,y]=pixels||[w*dpr,h*dpr],k=scale(x,y,1);
  return [Math.max(1,Math.round(x*k)),Math.max(1,Math.round(y*k))]
 }
 return {configure,due,scale,size}
})();
// Layout is in logical pixels. Apply the monitor scale once, to the backing store.
function viewport(){
 const w=Math.max(1,window.innerWidth||960),h=Math.max(1,window.innerHeight||640);
 const [width,height]=DesktopQuality.size(w,h,window.devicePixelRatio||1);
 if(c.width!==width||c.height!==height){c.width=width;c.height=height}
 if(viewport.w!==w||viewport.h!==h||viewport.x!==width||viewport.y!==height){
  Object.assign(viewport,{w,h,x:width,y:height});
  window.monitor?.report?.({renderSize:[w,h,width,height]})
 }
 if(c.style){c.style.width='100vw';c.style.height='100vh'}
}
