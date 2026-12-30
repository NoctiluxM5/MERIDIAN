'use strict';
// Coordinates passed back to Electron stay in DIPs. Only matching uses the physical pixel grid.
function physical(d) {
  if(d.outputPixels)return d.outputPixels;
  return [Math.round(d.bounds.width*(d.scaleFactor||1)),Math.round(d.bounds.height*(d.scaleFactor||1))];
}
// The value saved for a chosen display. Windows keeps the Electron display ID.
const displayKey=d=>d.key||String(d.id);
// XWayland assigns output IDs dynamically and reports no monitor names. Position and
// size change with the desktop scaling. Name a Linux display by its side of the primary
// and save that with its orientation, counting similar displays from left to right.
function linuxDisplays(displays,primary){
  const p=primary.bounds,slack=Math.max(p.width,p.height)*.02; // Rounding at fractional scales.
  const side=({x,y,width,height})=>x>=p.x+p.width-slack?'right':x+width<=p.x+slack?'left':
    y>=p.y+p.height-slack?'below':y+height<=p.y+slack?'above':'';
  const order=displays.filter(d=>d.id!==primary.id).sort((a,b)=>a.bounds.x-b.bounds.x||a.bounds.y-b.bounds.y);
  const seen={},found=new Map();
  order.forEach((d,i)=>{
    const at=side(d.bounds),kind=(at||'other')+(d.bounds.height>d.bounds.width?' portrait':' landscape');
    seen[kind]=(seen[kind]||0)+1;
    found.set(d.id,{number:i+2,side:at,key:kind+' '+seen[kind]})
  });
  return displays.map(d=>({...d,...found.get(d.id)}))
}
function pick(displays,primary,preference='auto'){
  const secondary=displays.filter(d=>d.id!==primary.id);
  if(preference==='window')return null;
  if(preference!=='auto')return secondary.find(d=>displayKey(d)===preference)||null;
  const exact=secondary.filter(d=>{
    const [w,h]=physical(d);
    return Math.abs(w-960)<=2&&Math.abs(h-640)<=2
  });
  return exact.length===1?exact[0]:secondary.length===1?secondary[0]:null;
}
function layout(d,primary){
  if(d)return {...d.bounds};
  const a=primary.workArea;
  const width=Math.max(330,Math.min(960,a.width-40, Math.floor((a.height-80)*1.5)));
  const height=Math.round(width/1.5);
  return {width,height,x:Math.round(a.x+(a.width-width)/2),y:Math.round(a.y+(a.height-height)/2)-10};
}
module.exports={physical,pick,layout,displayKey,linuxDisplays};

// CSS reports DIPs. One physical pixel of fractional-DPI rounding is legitimate.
// A 3:2 monitor must also have no letterboxing. Other ratios are fit, never stretched.
function checkViewport(d,s){
 if(!d||!Array.isArray(s)||s.length!==9||s.some(n=>!Number.isFinite(n)||Math.abs(n)>65536))return null;
 const [iw,ih,sw,sh,x,y,w,h,ratio]=s;
 if(Math.min(iw,ih,sw,sh,w,h,ratio)<=0||ratio>8)return null;
 const [pw,ph]=physical(d);
 const near=(x,y)=>Math.abs(x-y)<=Math.max(1.05,ratio);
 const target=near(pw,960)&&near(ph,640);
 const bounds=near(iw*ratio,pw)&&near(ih*ratio,ph)&&near(iw*ratio,sw*ratio)&&near(ih*ratio,sh*ratio);
 const fit=x>=-1&&y>=-1&&x+w<=iw+1&&y+h<=ih+1&&near((x*2+w)*ratio,iw*ratio)&&near((y*2+h)*ratio,ih*ratio);
 const full=!target||near(w*ratio,pw)&&near(h*ratio,ph);
 const result=bounds&&fit&&full?'OK':'CHECK';
 return 'viewport '+result+' / screen '+pw+'x'+ph+' / inner '+iw+'x'+ih+' / canvas '+w+'x'+h+' / DPR '+ratio
}
module.exports.checkViewport=checkViewport;

// Query current Win32 output modes asynchronously. Electron bounds remain in DIPs.
// DEVMODEW uses fixed offsets on both x64 and x86 (no pointer fields).
const modeQuery=`
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public class OutputModes {
 [StructLayout(LayoutKind.Explicit,Size=220)]
 public struct Mode {
  [FieldOffset(68)] public ushort size;
  [FieldOffset(76)] public int x;
  [FieldOffset(80)] public int y;
  [FieldOffset(172)] public int width;
  [FieldOffset(176)] public int height;
 }
 [DllImport("user32.dll",CharSet=CharSet.Unicode)]
 public static extern bool EnumDisplaySettings(string device,int index,ref Mode mode);
 public static Mode Read(string device){
  Mode m=new Mode();m.size=(ushort)Marshal.SizeOf(typeof(Mode));
  if(!EnumDisplaySettings(device,-1,ref m))return new Mode();
  return m;
 }
}
'@
$rows=@(foreach($screen in [System.Windows.Forms.Screen]::AllScreens){
 $m=[OutputModes]::Read($screen.DeviceName)
 if($m.width -gt 0){$m}
})
ConvertTo-Json -InputObject $rows -Compress
`;
function nativeModes(screen,rows){
 const map=new Map();
 for(const d of screen.getAllDisplays()){
  const b=d.bounds;
  const p=screen.dipToScreenPoint({x:b.x+Math.floor(b.width/2),y:b.y+Math.floor(b.height/2)});
  const hits=rows.filter(r=>[r.x,r.y,r.width,r.height].every(Number.isSafeInteger)&&
   r.width>0&&r.height>0&&r.width<=65536&&r.height<=65536&&
   Math.abs(r.x+r.width/2-p.x)<=8&&Math.abs(r.y+r.height/2-p.y)<=8);
  if(hits.length===1)map.set(d.id,[hits[0].width,hits[0].height])
 }
 return map
}
function outputReader(screen,refresh,linux=false){
 let modes=new Map(),revision=0,timer;
 function scan(){
  if(process.platform!=='win32'||!screen.dipToScreenPoint)return;
  const id=++revision;
  clearTimeout(timer);modes.clear();
  timer=setTimeout(()=>{
   const exe=require('node:path').join(process.env.SystemRoot||'C:\\Windows','System32/WindowsPowerShell/v1.0/powershell.exe');
   require('node:child_process').execFile(exe,['-NoProfile','-NonInteractive','-Command',modeQuery],
    {windowsHide:true,timeout:8000,maxBuffer:32768},(err,result)=>{
     if(err||id!==revision)return;
     try{modes=nativeModes(screen,JSON.parse(result))}catch{return}
     if(modes.size)refresh()
    })
  },250)
 }
 const decorate=d=>d&&modes.has(d.id)?{...d,outputPixels:modes.get(d.id)}:d;
 return {scan,decorate,all:()=>linux?linuxDisplays(screen.getAllDisplays(),screen.getPrimaryDisplay()):screen.getAllDisplays().map(decorate)}
}
Object.assign(module.exports,{nativeModes,outputReader});
