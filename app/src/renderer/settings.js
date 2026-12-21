'use strict';
const form=document.getElementById('form'),input=document.getElementById('key'),result=document.getElementById('result');
async function change(automatic){
 if(automatic&&!confirm('删除 MERIDIAN 保存的遥测口令并恢复自动读取？'))return;
 const buttons=form.querySelectorAll('button'); buttons.forEach(b=>b.disabled=true);
 result.textContent='正在更新…';
 try{
  const change=automatic?window.telemetrySettings.clear():window.telemetrySettings.save(input.value);
  input.value='';
  const code=await change;
  if(code==='ok')result.textContent=(automatic?'已恢复自动读取。':'已加密保存。')+'正在重连，连接结果请查看仪表或托盘。';
  else if(code==='invalid')result.textContent='口令格式无效，请从游戏设置中重新复制遥测口令。';
  else result.textContent='无法保存，请检查当前 Windows 用户的加密存储和写入权限。'
 }catch{result.textContent='未能更新。请重启 MERIDIAN 后重试。'}
 finally{buttons.forEach(b=>b.disabled=false)}
}
form.addEventListener('submit',e=>{e.preventDefault();change(false)});
document.getElementById('clear').addEventListener('click',()=>change(true));
