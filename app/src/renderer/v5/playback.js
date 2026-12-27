'use strict';
// Four independent checkpoints. No destination name, seat, timestamps, account or
// telemetry payload leaves this renderer. A preempted or stalled scene never passes.
function arrivalMonitor(report){
 let last,event,until,painted,stage='idle';
 function set(next){
  if(stage===next)return;
  stage=next;report({playback:next})
 }
 function select(trace,s,visible,ms){
   const edge=trace?.at(-1),a=s.horizon;
   if(edge&&edge!==last){
    last=edge;
    if(edge.from==='quantum'||edge.reason==='verified'){
     event=edge;painted=until=null;
     set(edge.to==='hold'?'hold':edge.reason==='priority'?'priority':edge.to==='planet'?'confirmed':'unconfirmed')
    }else if(edge.to==='quantum'){event=null;set('travel')}
   }
   if(!event||event.to!=='planet')return;
   const selected=visible&&a?.kind==='arrival'&&!s.v.stale;
   if(selected&&stage==='confirmed'){until=a.end;set('selected')}
   if(stage==='drawn'&&(!selected||ms>=until)){
     set(!s.v.stale&&ms>=until&&painted>=until-180&&ms-painted<500?'complete':'interrupted')
   }
   return selected&&['selected','drawn'].includes(stage)
 }
 function draw(ms){painted=ms;if(stage==='selected')set('drawn')}
 return {select,draw,get stage(){return stage}}
}
if(typeof module!=='undefined')module.exports=arrivalMonitor;

function playbackRows(code,zh){
 const t=(a,b)=>zh?b:a;
 const stages=['confirmed','selected','drawn','complete'],n=code==='interrupted'?2:stages.indexOf(code);
 const values=[t('CONFIRMED','已确认'),t('SELECTED','已选中'),t('DRAWN','已绘制'),t('COMPLETE','已播完')];
 const fallback={hold:t('LINK HOLD','信号中断'),priority:t('PREEMPTED','告警优先'),unconfirmed:t('UNCONFIRMED','未确认抵达'),
   travel:t('IN TRANSIT','量子航行中')}[code]||t('WAITING','等待事件');
 return [t('Travel ended','航行结束'),t('Arrival scene','抵达选页'),t('First frame','首帧绘制'),t('Playback','动画播放')].map((what,i)=>
  [what,i<=n?values[i]:i===0?fallback:i===3&&code==='interrupted'?t('INTERRUPTED','已中断'):'—'])
}
function showPlaybackRows(node,code,zh){
 const rows=playbackRows(code,zh);
 node.replaceChildren(...rows.map(([name,value])=>{
  const li=document.createElement('li'),mark=document.createElement('strong');
  li.classList.toggle('active',value!=='—');mark.textContent=value;li.append(name,mark);return li
 }))
}
