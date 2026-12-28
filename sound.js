// Always opt-in. The air and engine effects use locally filtered noise.
export function audio(button){
 const Engine=window.AudioContext||window.webkitAudioContext
 if(!Engine){button.hidden=true;return ()=>{}}
 let context,gain,filter,on=false,busy=false,last=-1,lastPause=false
 function enabled(v){
   on=v
   button.lastElementChild.textContent=v?'Sound on':'Sound off'
   button.setAttribute('aria-pressed',String(v))
   button.title=v?'Mute sound effects':'Enable sound effects'
 }
 async function start(){
   context=new Engine()
   const n=context.sampleRate*4,buf=context.createBuffer(1,n,context.sampleRate),wave=buf.getChannelData(0)
   for(let i=0;i<n;i++)wave[i]=Math.random()*2-1
   const noise=context.createBufferSource()
   noise.buffer=buf;noise.loop=true
   gain=context.createGain();gain.gain.value=0
   filter=context.createBiquadFilter();filter.type='lowpass';filter.Q.value=2
   noise.connect(filter).connect(gain).connect(context.destination);noise.start()
 }
 button.onclick=async()=>{
   if(busy)return
   busy=true
   try{
     if(!context)await start()
     if(on){
       enabled(false)
       gain.gain.setTargetAtTime(0,context.currentTime,.035)
       // Release the device once the fade is complete, including on iOS.
       setTimeout(()=>{if(!on&&context)context.suspend().catch(()=>{})},220)
     }else{
       await context.resume();last=-1
       enabled(true)
       if(!lastPause)gain.gain.setTargetAtTime(.18,context.currentTime,.07)
     }
   }catch{
     enabled(false)
     context?.close().catch(()=>{})
     context=null;button.hidden=true
   }finally{busy=false}
 }
 const suspend=()=>{if(context)context.suspend().catch(()=>{})}
 const resume=()=>{if(on&&!document.hidden)context.resume().catch(()=>enabled(false))}
 document.addEventListener('visibilitychange',()=>document.hidden?suspend():resume())
 window.addEventListener('pagehide',suspend)
 window.addEventListener('pageshow',resume)
 return (push,qt,time,paused)=>{
   const changed=paused!==lastPause
   lastPause=paused
   if(!on||(!changed&&Math.abs(context.currentTime-last)<.03))return
   last=context.currentTime
   filter.frequency.setTargetAtTime(112+qt*380+350*push+20*Math.sin(time),last,.08)
   gain.gain.setTargetAtTime(paused?0:.185+qt*.136+.047*push,last,.075)
 }
}
