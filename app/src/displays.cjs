'use strict';
// Coordinates passed back to Electron stay in DIPs. Only matching uses the physical pixel grid.
function physical(d) {
  return [Math.round(d.bounds.width*(d.scaleFactor||1)),Math.round(d.bounds.height*(d.scaleFactor||1))];
}
function pick(displays,primary,preference='auto'){
  const secondary=displays.filter(d=>d.id!==primary.id);
  if(preference==='window')return null;
  if(preference!=='auto')return secondary.find(d=>String(d.id)===preference)||null;
  const exact=secondary.filter(d=>{
    const [w,h]=physical(d);
    return Math.abs(w-960)<=2&&Math.abs(h-640)<=2
  });
  return exact.length===1?exact[0]:null;
}
function layout(d,primary){
  if(d)return {...d.bounds};
  const a=primary.workArea;
  const width=Math.max(330,Math.min(960,a.width-40, Math.floor((a.height-80)*1.5)));
  const height=Math.round(width/1.5);
  return {width,height,x:Math.round(a.x+(a.width-width)/2),y:Math.round(a.y+(a.height-height)/2)-10};
}
module.exports={physical,pick,layout};

// CSS reports DIPs. One physical pixel of fractional-DPI rounding is legitimate.
// A 3:2 monitor must also have no letterboxing. Other ratios are fit, never stretched.
function checkViewport(d,s){
 if(!d||!Array.isArray(s)||s.length!==9||s.some(n=>!Number.isFinite(n)||Math.abs(n)>65536))return null;
 const [iw,ih,sw,sh,x,y,w,h,ratio]=s;
 if(Math.min(iw,ih,sw,sh,w,h,ratio)<=0||ratio>8)return null;
 const [pw,ph]=physical(d);
 const near=(x,y)=>Math.abs(x-y)<=1.05;
 const target=near(pw,960)&&near(ph,640);
 const bounds=near(iw*ratio,pw)&&near(ih*ratio,ph)&&near(iw*ratio,sw*ratio)&&near(ih*ratio,sh*ratio);
 const fit=x>=-1&&y>=-1&&x+w<=iw+1&&y+h<=ih+1&&near((x*2+w)*ratio,iw*ratio)&&near((y*2+h)*ratio,ih*ratio);
 const full=!target||near(w*ratio,pw)&&near(h*ratio,ph);
 const result=bounds&&fit&&full?'OK':'CHECK';
 return 'viewport '+result+' / screen '+pw+'x'+ph+' / inner '+iw+'x'+ih+' / canvas '+w+'x'+h+' / DPR '+ratio
}
module.exports.checkViewport=checkViewport;
