'use strict';
// Coordinates passed back to Electron stay in DIPs. Only matching uses the physical pixel grid.
function physical(d) {
  return [Math.round(d.bounds.width*(d.scaleFactor||1)),Math.round(d.bounds.height*(d.scaleFactor||1))];
}
function pick(displays,primary,preference='auto'){
  const secondary=displays.filter(d=>d.id!==primary.id);
  if(preference==='window')return null;
  if(preference!=='auto')return secondary.find(d=>String(d.id)===preference)||null;
  return secondary.find(d=>{
    const [w,h]=physical(d);
    return Math.abs(w-960)<=2&&Math.abs(h-640)<=2
  })||null;
}
function layout(d,primary){
  if(d)return {...d.bounds};
  const a=primary.workArea;
  const width=Math.max(330,Math.min(960,a.width-40, Math.floor((a.height-80)*1.5)));
  const height=Math.round(width/1.5);
  return {width,height,x:Math.round(a.x+(a.width-width)/2),y:Math.round(a.y+(a.height-height)/2)-10};
}
module.exports={physical,pick,layout};
