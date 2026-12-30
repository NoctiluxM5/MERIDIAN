'use strict';
// Portable P3 saves only the preferences owned by the setup window.
const {physical, pick, displayKey}=require('./displays.cjs');
function screens(all,primary){
 const rows=all.filter(d=>d.id!==primary.id).map(d=>({
  id:displayKey(d),dimensions:physical(d).join(' × '),label:String(d.label||'').trim().slice(0,60),
  ...(d.number?{number:d.number,side:d.side}:{})
 }));
 const found=pick(all,primary);
 return {rows,auto:found?displayKey(found):''}
}
function accepted(opts,available,previous){
 if(!opts||typeof opts!=='object'||Array.isArray(opts))return null;
 const {language,theme,mode,target,desktop,mobile,steady}=opts;
 const {independent=false,mobileMode='sc'}=opts;
 if(typeof independent!=='boolean'||!require('./outputs.cjs').valid(mobileMode))return null;
 const {renderQuality='balanced'}=opts;
 if(!['eco','balanced','high','native'].includes(renderQuality))return null;
 const changeLogin=Object.hasOwn(opts,'autoStart');
 if(changeLogin&&typeof opts.autoStart!=='boolean')return null;
 if(!['en','zh-CN'].includes(language)||!['dark','light'].includes(theme)||
   !['auto','sc','system','pin','pure'].includes(mode)||
   ![desktop,mobile,steady].every(x=>typeof x==='boolean')||!(desktop||mobile))return null;
 if(typeof target!=='string'||target.length>40||
    !['window','auto'].includes(target)&&!available.rows.some(d=>d.id===target)&&target!==previous)return null;
 return {independent,mobileMode,renderQuality,launcherSetup:1,desktopTheme:theme,trayLanguage:language,fullMode:mode==='pin'?'auto':mode==='pure'?'system':mode,
         fullPin:mode==='pin'||mode==='pure',target,desktop,mobile,steady,...(changeLogin?{autoStart:opts.autoStart}:{})};
}
module.exports={screens,accepted};
