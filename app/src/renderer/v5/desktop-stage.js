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
   isolate(soft(age,.44,.79),()=>label(showcase?'1.6.0-dev   DEMO':'1.6.0-dev',480,454,DIM,'center',18,4.2));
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
// Layout is in logical pixels. Apply the monitor scale once, to the backing store.
function viewport(){
 const w=Math.max(1,window.innerWidth||960),h=Math.max(1,window.innerHeight||640);
 const density=Math.min(window.devicePixelRatio||1,Math.sqrt(2560000/(w*h)),4096/Math.max(w,h));
 const width=Math.max(1,Math.round(w*density)),height=Math.max(1,Math.round(h*density));
 if(c.width!==width||c.height!==height){c.width=width;c.height=height}
 if(c.style){c.style.width='100vw';c.style.height='100vh'}
}
