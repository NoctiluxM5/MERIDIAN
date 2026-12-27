'use strict';
// Frame reader owns only a short-lived child. Launch the OS copy of PowerShell, with
// a fixed program and no externally supplied arguments. Never elevate the dashboard.
const path=require('node:path');
const fs=require('node:fs');
const {spawn}=require('node:child_process');
const value=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max?x:null;
function normalise(x){
 if(!x||typeof x!=='object')return null;
 const src=['RTSS','DXGI / D3D9'].includes(x.source)?x.source:null;
 const fps=value(x.gameFps,.5,9999),ms=value(x.frameMs,.1,2000);
 const trusted=!!(src&&fps&&ms&&Math.abs(ms*fps-1000)<12);
 return {
  gameFps:trusted?fps:null,frameMs:trusted?ms:null,lowFps:trusted&&src!=='RTSS'?value(x.lowFps,.01,9999):null,
  frameSource:trusted?src:null,cpuMHz:value(x.clock,1,20000),gpuLoadPct:value(x.gpu,0,100),ready:x.available===true,
  sc:x.sc===true,focus:Number.isSafeInteger(x.focus)?x.focus:0,
  state:['ready','denied','busy','separate','helper','unavailable'].includes(x.state)?x.state:null
 }
}
class FrameSource{
 constructor(){
   this.started=false;this.child=null;this.fresh=0;this.value=null;this.retry=null;this.failures=0
 }
 get(now){return this.started&&now>=this.fresh&&now-this.fresh<2000?{...this.value,sc:!!this.value?.sc&&now-this.fresh<780}:null}
 start(fallback){
   if(this.started||process.platform!=='win32'||process.arch!=='x64')return;
   this.started=true;this.fallback=!!fallback;this.failures=0;this.launch()
 }
 launch(){
   if(!this.started||this.child)return;
   const cmd=path.resolve(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
   const script=path.resolve(__dirname,'../tools/frames/FrameReader.cs');
   if(!fs.existsSync(script)||!fs.existsSync(cmd))return;
   let buffer='',child;
   const down=()=>{
     if(child&&this.child!==child)return;
     this.child=null;this.value=null;
     if(this.started&&this.failures++<2){
        this.retry=setTimeout(()=>this.launch(),3500);this.retry.unref()
     }
   };
   try{
    child=this.child=spawn(cmd,['-NoLogo','-NoProfile','-NonInteractive','-Command',
      "$ErrorActionPreference='Stop'; Add-Type -LiteralPath $env:MERIDIAN_FRAME_SOURCE; exit [MeridianFrames]::Run([int]$env:MERIDIAN_PARENT,$false)"],
      {windowsHide:true,stdio:['pipe','pipe','ignore'],env:{...process.env,MERIDIAN_FRAME_SOURCE:script,
       MERIDIAN_PARENT:String(process.pid),MERIDIAN_GPU_FALLBACK:this.fallback?'1':'0'}});
    child.once('error',down);child.once('close',down);child.stdin.on('error',()=>{});
    child.stdout.setEncoding('utf8');child.stdout.on('data',chunk=>{
      if(this.child!==child)return;
      buffer+=chunk;
      if(buffer.length>16384){buffer='';return}
      let idx;
      while((idx=buffer.indexOf('\n'))>=0){
         const line=buffer.slice(0,idx).trim();buffer=buffer.slice(idx+1);
         try{const reading=normalise(JSON.parse(line));if(reading){this.value=reading;this.fresh=Date.now()}}catch{}
      }
    });
   }catch{down()}
 }
 stop(){
   clearTimeout(this.retry);this.started=false;this.fresh=0;this.value=null;
   const p=this.child;this.child=null;
   if(p){
     // EOF lets the helper tear down its own trace and counters. The process also
     // watches its parent, so a dashboard crash cannot leave an active sampler.
     try{p.stdin.end()}catch{}
   }
 }
}
module.exports={FrameSource,normalise};
