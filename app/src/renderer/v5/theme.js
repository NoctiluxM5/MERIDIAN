'use strict';
// Shared paint roles. A change updates the palette on the current frame loop.
// Geometry, motion history, transport state and event timers stay intact.
let BG,INK,METAL,DIM,MID,HAIR,GHOST,SIGNAL,WARN,ON_SIGNAL;
const DisplayTheme=(()=>{
 const palettes={
  dark:{BG:'#090B0D',INK:'#F5F4EF',METAL:'#BAC1C4',DIM:'#A0A8AE',MID:'#6C767C',
        HAIR:'#34393D',GHOST:'#202529',SIGNAL:'#FF612D',WARN:'#FF533B',ON_SIGNAL:'#090B0D'},
  light:{BG:'#EFF1F5',INK:'#161C23',METAL:'#485460',DIM:'#56616D',MID:'#737F8D',
         HAIR:'#BCC5CD',GHOST:'#DADFE5',SIGNAL:'#E95420',WARN:'#C5281E',ON_SIGNAL:'#10151B'}
 };
 let active;
 const listeners=[];
 const root=document.documentElement;
 function set(value){
  const name=value==='light'?'light':'dark';
  if(name===active)return;
  active=name;
  ({BG,INK,METAL,DIM,MID,HAIR,GHOST,SIGNAL,WARN,ON_SIGNAL}=palettes[name]);
  if(root?.dataset)root.dataset.theme=name;
  for(const update of listeners)update()
 }
 set(document.body.dataset.device==='mobile'?root?.dataset?.theme:window.monitor?.initialTheme);
 return Object.freeze({get light(){return active==='light'},set,watch(update){listeners.push(update);update()}})
})();
// Local illustration swatches have distinct day and night art direction.
function themeColor(dark,light){return DisplayTheme.light?light:dark}
