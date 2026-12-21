'use strict';
// Work in the browser's current coordinate space. It already accounts for the
// physical screen angle. An explicit, session-only turn helps locked phones.
function instrumentLayout(wd,ht,requested=0,split=false){
 const turn=!split&&wd<ht&&Math.abs(requested)===1?Number(requested):0;
 if(turn)[wd,ht]=[ht,wd];
 const ratio=Math.max(.345,Math.min(2.82,wd/ht));
 const W=Math.min(1692,Math.max(960,600*ratio));
 return {wd,ht,turn,portrait:wd<ht,tall:ratio<.82,ratio,W,H:W/ratio}
}
if(typeof module!=='undefined'&&module.exports)module.exports={instrumentLayout};
