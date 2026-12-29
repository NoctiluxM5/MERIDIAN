'use strict';
(()=>{
 const api=window.meridianFrame;
 if(!api)return;
 const el=tag=>document.createElement(tag);
 const panel=document.querySelector('header[data-drag]');
 const bar=panel||el('div'),floating=!panel;
 if(floating){
  bar.dataset.drag='float';
  const name=el('div');
  name.className='frame-name';
  name.textContent='MERIDIAN';
  bar.append(name);
  document.body.append(bar);
  // A drag region stops DOM pointer delivery. Recheck only while a leave
  // is unresolved, including an exit directly through a native window edge.
  let pending=null;
  function cancel(){clearTimeout(pending);pending=null}
  function hide(){cancel();bar.classList.remove('shown')}
  function leaving(){
   if(pending!==null||!bar.classList.contains('shown'))return;
   const timer=pending=setTimeout(async()=>{
    const inside=await api.overTitle().catch(()=>false);
    if(pending!==timer)return; // Re-entered or dismissed while IPC was in flight.
    pending=null;
    if(inside)leaving();else hide()
   },200)
  }
  document.addEventListener('pointermove',e=>{
   if(e.clientY>=44){leaving();return}
   cancel();
   if(e.clientY<22)bar.classList.add('shown')
  },{passive:true});
  document.documentElement.addEventListener('mouseleave',leaving);
  window.addEventListener('blur',hide);
  bar.addEventListener('keydown',e=>{if(e.key==='Escape'){document.activeElement.blur();hide()}})
 }
 const controls=el('div');
 controls.className='frame-controls';
 const paths={minimize:'M2 8h12',maximize:'M2.5 2.5h11v11h-11z',restore:'M5 4V2h9v9h-2M2 5h9v9H2z',close:'M2.5 2.5l11 11M13.5 2.5l-11 11'};
 const names={minimize:['Minimize','最小化'],maximize:['Maximize','最大化'],restore:['Restore','还原'],close:['Close','关闭']};
 let maximized=false;
 const keys=floating||bar.dataset.drag==='setup'?['minimize','maximize','close']:['minimize','close'];
 const buttons=keys.map(action=>{
  const b=el('button');
  b.type='button';b.dataset.cmd=action;
  b.innerHTML='<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.25"/></svg>';
  b.onclick=e=>{
   // Keyboard focus keeps the bar accessible. A mouse click must not pin it.
   if(floating&&e.detail)b.blur();
   api[action]()
  };
  controls.append(b);return b
 });
 function refresh(){
  const zh=floating?api.chinese:document.documentElement.lang.startsWith('zh');
  buttons.forEach(b=>{
   const k=b.dataset.cmd==='maximize'&&maximized?'restore':b.dataset.cmd;
   b.title=names[k][zh?1:0];b.setAttribute('aria-label',b.title);
   b.querySelector('path').setAttribute('d',paths[k])
  })
 }
 bar.append(controls);refresh();
 api.watch(on=>{maximized=on;refresh()});
 if(!floating)new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
})();

