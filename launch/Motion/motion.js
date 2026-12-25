'use strict';
(()=>{
document.title='MERIDIAN FULL 1.6.0-dev · Motion';
const $=id=>document.getElementById(id),events=$('event'),pos=$('position');
const names={stand:'待机',game:'性能',gpu:'GPU',ram:'内存',cpu:'CPU',both:'联合负载'};
const sizes=['960×640','1920×1280','1024×768','800×480','1920×1080','2560×1080','1080×1920','462×1920'];
const base=Object.freeze({duration:0,ease:0,offset:0,tail:30});
const knobs=[['duration','转场时长增减',-30,50,' 帧'],['ease','缓入缓出',0,75,'%'],['offset','标题错峰',-9,18,' 帧'],['tail','落位后停留',0,90,' 帧']];
let mode='A',speed=1,playing=false,last=0,raf=0;
const trials={};
for(const c of SystemDisplay.cues.filter(e=>e.frames)){
 events.add(new Option(c.name.split('-').map(k=>names[k]).join('  →  '),c.name));
 trials[c.name]={...base}
}
for(const s of sizes)$('size').add(new Option(s,s));
events.value='game-gpu';
const cue=()=>SystemDisplay.cues.find(c=>c.name===events.value);
const trial=()=>trials[events.value];
for(const [key,caption,from,to] of knobs){
 const label=document.createElement('label'),out=document.createElement('output'),slider=document.createElement('input');
 slider.type='range';slider.min=from;slider.max=to;slider.id=key;
 label.htmlFor=key;out.id=key+'Out';label.append(caption,out);document.querySelector('.knobs').append(label,slider);
 slider.oninput=()=>{trial()[key]=Number(slider.value);choose('B')}
}
function paint(){
 const frame=Number(pos.value),c=cue();
 const p=mode==='A'?base:trial();
 SystemDisplay.rehearsal(c.name,frame,p,canvas.width,canvas.height);
 $('count').textContent=mode+'   /   '+(frame>=0?'+':'')+frame+' F';
}
function choose(key){
 mode=key;
 for(const n of ['A','B'])$(n).setAttribute('aria-pressed',String(n===key));
 for(const [k,,a,b,unit] of knobs){
   const v=trial()[k],locked=k==='offset'&&events.value.includes('stand');
   $(k).value=v;$(k).disabled=locked;
   $(k+'Out').textContent=locked?'同步翻页':(v>0&&k!=='tail'&&k!=='ease'?'+':'')+v+unit
 }
 pos.max=cue().frames+max(0,trial().duration)+max(base.tail,trial().tail);
 $('result').hidden=true;paint()
}
function toggle(on){
 playing=on;$('play').textContent=on?'暂停':'播放';cancelAnimationFrame(raf);
 if(on){last=performance.now();raf=requestAnimationFrame(loop)}
}
function loop(now){
 if(!playing)return;
 const n=Math.floor((now-last)*60*speed/1000);
 if(n>0){
   last+=n*1000/(60*speed);
   const p=mode==='A'?base:trial(),finish=cue().frames+p.duration+p.tail;
   const step=Number(pos.value)+n;
   pos.value=step>finish?-30:step;paint()
 }
 raf=requestAnimationFrame(loop)
}
function step(d){toggle(false);pos.value=Number(pos.value)+d;paint()}
function dimensions(){
 const [w,h]=$('size').value.split('×').map(Number);
 canvas.width=w;canvas.height=h;DisplayTheme.set($('paper').value);paint()
}
events.onchange=()=>{pos.value=-30;choose(mode)};
$('size').onchange=$('paper').onchange=dimensions;
$('play').onclick=()=>toggle(!playing);
$('back').onclick=()=>step(-1);$('next').onclick=()=>step(1);
$('speed').onclick=()=>{speed=speed===1?.5:1;$('speed').textContent=speed+'×';last=performance.now()};
$('A').onclick=()=>choose('A');$('B').onclick=()=>choose('B');
$('reset').onclick=()=>{trials[events.value]={...base};choose('B')};
pos.oninput=()=>{toggle(false);paint()};
$('copy').onclick=async()=>{
 toggle(false);
 const changed=Object.fromEntries(Object.entries(trial()).filter(([k,v])=>v!==base[k]));
 const summary=['FULL 1.6.0-dev',events.value,mode+' @ '+pos.value+'f',$('size').value,$('paper').value,JSON.stringify(changed),'保留… / 调整…'].join('  /  ');
 const result=$('result');result.value=summary;result.hidden=false;result.select();
 try{await navigator.clipboard.writeText(summary);$('tip').textContent='已复制。补充一行感受，就能复现这一帧。'}
 catch{$('tip').textContent='请按 Ctrl+C 复制已选中的参数。'}
};
window.addEventListener('keydown',e=>{
 if(['SELECT','TEXTAREA'].includes(e.target.tagName)||e.metaKey||e.ctrlKey||e.altKey)return;
 const action={Space:()=>toggle(!playing),ArrowLeft:()=>step(-1),ArrowRight:()=>step(1),KeyA:()=>choose('A'),KeyB:()=>choose('B')}[e.code];
 if(action){e.preventDefault();action()}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)toggle(false)});
pos.value=88;choose('A');
Promise.allSettled(['500 30px B','600 24px B'].map(x=>document.fonts.load(x))).then(dimensions)
})();
