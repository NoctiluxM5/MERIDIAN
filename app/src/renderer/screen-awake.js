'use strict';
// One owner per visible, connected display. A playing clip is a best effort,
// not a confirmed OS wake lock. Never reacquire after an OS revocation in a loop.
function createScreenAwake(env){
 let desired=env.preferred,foreground=false,epoch=0,held=null,player=null,phase='off';
 const live=id=>id===epoch&&desired&&foreground;
 function notify(state){
  phase=state;env.change({enabled:desired,state})
 }
 function release(lock){try{Promise.resolve(lock.release()).catch(()=>{})}catch{}}
 function stop(){
  ++epoch;
  if(held){const lock=held;held=null;release(lock)}
  if(player){const v=player;player=null;v.close()}
 }
 function interrupted(id){
  if(!live(id))return;
  stop();notify('interrupted')
 }
 function acquire(gesture){
  if(!desired||!foreground||phase==='pending'||held||player)return;
  const id=++epoch;
  notify('pending');
  if(env.request){
   let request;
   try{request=env.request()}catch{interrupted(id);return}
   Promise.resolve(request).then(lock=>{
    if(!live(id)){release(lock);return}
    if(lock.released){interrupted(id);return}
    held=lock;lock.addEventListener('release',()=>interrupted(id),{once:true});
    notify('system')
   }).catch(()=>interrupted(id));
  }else{
   try{
    if(env.gestureRequired&&!gesture){notify('tap');return}
    player=env.video(()=>interrupted(id));
    Promise.resolve(player.start()).then(()=>{
     if(live(id))notify('compatible')
    }).catch(()=>interrupted(id))
   }catch{interrupted(id)}
  }
 }
 function sync(){
  stop();notify(!desired?'off':foreground?'idle':'paused')
 }
 function visible(value){
  if(foreground===value)return;
  foreground=value;sync();if(value)acquire(false)
 }
 function set(value){
  desired=value;sync();env.save(value);if(value)acquire(true)
 }
 function retry(){
  if(!desired||!foreground||!['tap','interrupted'].includes(phase))return;
  acquire(true)
 }
 notify(desired?'paused':'off');
 return {visible,set,retry,get state(){return phase},get enabled(){return desired}}
}
if(typeof module!=='undefined'&&module.exports)module.exports={createScreenAwake};

// Generated locally with FFmpeg from the dashboard background (#090B0D).
// 64 x 36, 2 fps. WebM is video only. For WebKit, video-only H.264.
// Compatibility playback is opt-in and may appear in OS media controls.
// No remote URL, captured audio, permissions or synthetic touch events.
function localDisplayVideo(apple,failed){
 const v=document.createElement('video');
 const useMP4=apple||!v.canPlayType('video/webm; codecs="vp8"');
 const bytes=atob(useMP4?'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':'GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAATuEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHWTbuMU6uEElTDZ1OsggEjTbuMU6uEHFO7a1OsggR97AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsCrXsYMPQkBNgIxMYXZmNjEuNy4xMDNXQYxMYXZmNjEuNy4xMDNEiYhAx3AAAAAAABZUrmvIrgEAAAAAAAA/14EBc8WIetobbEVo69KcgQAitZyDdW5kiIEAhoVWX1ZQOIOBASPjg4QdzWUA4JCwgUC6gSSagQJVsIRVuYEBElTDZ/tzc59jwIBnyJlFo4dFTkNPREVSRIeMTGF2ZjYxLjcuMTAzc3PWY8CLY8WIetobbEVo69JnyKFFo4dFTkNPREVSRIeUTGF2YzYxLjE5LjEwMSBsaWJ2cHhnyKFFo4hEVVJBVElPTkSHkzAwOjAwOjEyLjAwMDAwMDAwMAAfQ7Z1QUrngQCjq4EAAIDQAgCdASpAACQAAEcIhYWIhYSIAgICdPJmti5mPN+FgP7/mx5FZBijloEB9ADRAQABEBAAGAAYWC/0AAiMAACjloED6ADRAQABEBAAGAAYWC/0AAiMAACjloEF3ADRAQABEBAAGAAYWC/0AAiMAACjq4EH0IDQAgCdASpAACQAAEcIhYWIhYSIAgICdPJmti5mPN+FgP7/mx5FZBijloEJxADRAQABEBAAGAAYWC/0AAiMAACjloELuADRAQABEBAAGAAYWC/0AAiMAACjloENrADRAQABEBAAGAAYWC/0AAiMAACjq4EPoIDQAgCdASpAACQAAEcIhYWIhYSIAgICdPJmti5mPN+FgP7/mx5FZBijloERlADRAQABEBAAGAAYWC/0AAiMAACjloETiADRAQABEBAAGAAYWC/0AAiMAAAfQ7Z1QUvnghV8o5aBAAAA0QEAARAQABgAGFgv9AAIjAAAo6uBAfSA0AIAnQEqQAAkAABHCIWFiIWEiAICAnTyZrYuZjzfhYD+/5seRWQYo5aBA+gA0QEAARAQABgAGFgv9AAIjAAAo5aBBdwA0QEAARAQABgAGFgv9AAIjAAAo5aBB9AA0QEAARAQABgAGFgv9AAIjAAAo6uBCcSA0AIAnQEqQAAkAABHCIWFiIWEiAICAnTyZrYuZjzfhYD+/5seRWQYo5aBC7gA0QEAARAQABgAGFgv9AAIjAAAo5aBDawA0QEAARAQABgAGFgv9AAIjAAAo5aBD6AA0QEAARAQABgAGFgv9AAIjAAAo6uBEZSA0AIAnQEqQAAkAABHCIWFiIWEiAICAnTyZrYuZjzfhYD+/5seRWQYo5aBE4gA0QEAARAQABgAGFgv9AAIjAAAH0O2dbTngir4o5aBAAAA0QEAARAQABgAGFgv9AAIjAAAo5aBAfQA0QEAARAQABgAGFgv9AAIjAAAHFO7a+y7j7OBALeK94EB8YIBo/CBA7uQs4IH0LeK94EB8YIBo/CBeLuQs4IPoLeK94EB8YIBo/CB7buQs4IXcLeK94EB8YIC8/CBHLuQs4IfQLeK94EB8YIC8/CBkbuRs4InELeL94EB8YIC8/CCAQY=');
 const url=URL.createObjectURL(new Blob([Uint8Array.from(bytes,c=>c.charCodeAt(0))],{type:useMP4?'video/mp4':'video/webm'}));
 let stopped=false,watch=0,last=-1;
 v.id='wake-background';v.setAttribute('aria-hidden','true');
 v.playsInline=true;v.setAttribute('webkit-playsinline','');
 v.setAttribute('x-webkit-airplay','deny');v.disableRemotePlayback=true;v.disablePictureInPicture=true;
 v.defaultMuted=true;v.muted=true;v.controls=false;
 // Some WebKit versions explicitly allow sleep for a looping element.
 // Seek before the end rather than cycling between ended and play states.
 v.ontimeupdate=()=>{if(!stopped&&v.currentTime>=9)v.currentTime=.5};
 v.onpause=v.onerror=v.onended=()=>{if(!stopped)failed()};
 return {
  async start(){
   document.body.prepend(v);v.src=url;
   const check=()=>{if(!stopped){
    if(v.currentTime===last||v.paused||v.ended){failed();return}
    last=v.currentTime;watch=setTimeout(check,4100)
   }};
   watch=setTimeout(check,6500);
   await v.play();
   if(v.paused||v.ended)throw Error('playback not active')
  },
  close(){
   stopped=true;clearTimeout(watch);v.onpause=v.ontimeupdate=v.onerror=v.onended=null;
   v.pause();v.removeAttribute('src');v.load();v.remove();URL.revokeObjectURL(url)
  }
 }
}
