'use strict';
if(document.querySelector('ol[aria-live]')&&window.monitor?.onControl){
 window.monitor.onControl(({playback,light,zh})=>{
  if(!playback)return;
  document.body.classList.toggle('light',light);document.documentElement.lang=zh?'zh-CN':'en';
  document.querySelector('header b').textContent=zh?'动画诊断':'DIAGNOSTICS';
  document.querySelector('small').textContent=zh?'桌面 · 本地':'DESKTOP   /   LOCAL';
  document.querySelector('h1').textContent=zh?'量子抵达':'QUANTUM ARRIVAL';
  showPlaybackRows(document.querySelector('ol'),playback,zh)
 })
}
