'use strict';
const form=document.getElementById('form'),input=document.getElementById('key'),result=document.getElementById('result');
const zh=location.hash.startsWith('#zh-CN'),tr=(en,cn)=>zh?cn:en;
if(zh){
 document.documentElement.lang='zh-CN';
 document.title='MERIDIAN 1.6.0-dev · 遥测设置';
 document.querySelector('h1').textContent='星际公民遥测口令';
 document.querySelector('p').textContent='在游戏选项中打开 Comms, FOIP, VR & Head Tracking，复制游戏遥测口令。请勿输入 RSI 账号密码。';
 input.placeholder='遥测口令';input.setAttribute('aria-label',input.placeholder);
 form.querySelector('small').textContent='仅为当前 Windows 账户加密保存。恢复自动检测会删除已保存的口令，并读取本机游戏设置。';
 document.getElementById('clear').textContent='恢复自动检测';
 form.querySelector('button[type=submit]').textContent='保存口令'
}
const linux=window.telemetrySettings.platform==='linux';
const submit=form.querySelector('button[type=submit]');
let canSave=!linux;
async function checkKeyring(){
 if(!linux)return;
 submit.disabled=input.disabled=true;
 try{canSave=(await window.telemetrySettings.available())===true}catch{canSave=false}
 form.querySelector('small').textContent=canSave?
   tr('Your system keyring protects the saved passphrase. Automatic detection deletes it and reads game settings.',
      '口令由系统密钥环加密保存。恢复自动检测将删除已保存的口令并读取游戏设置。'):
   tr('Unlock a supported system keyring to save. Automatic detection still works.',
      '请解锁系统密钥环后再保存。自动检测仍然可用。');
 submit.disabled=input.disabled=!canSave
}
checkKeyring();
if(linux)window.addEventListener('focus',checkKeyring);
const first=location.hash.includes('start');
async function change(automatic){
 if(!automatic&&!canSave)return;
 if(automatic&&!confirm(tr('Remove the saved passphrase and resume automatic detection?','确认删除已保存的口令并恢复自动检测？')))return;
 const buttons=form.querySelectorAll('button'); buttons.forEach(b=>b.disabled=true);
 result.textContent=tr('Updating…','正在更新…');
 try{
  const change=automatic?window.telemetrySettings.clear():window.telemetrySettings.save(input.value);
  input.value='';
  const code=await change;
  if(code==='ok')result.textContent=(automatic?tr('Automatic detection restored.','已恢复自动检测。'):tr('Saved with encryption.','口令已加密保存。'))+(first?tr(' Close this window to continue setup.',' 关闭此窗口即可继续设置。'):tr(' Check the tray for connection status.',' 连接状态可在托盘中查看。'));
  else if(code==='invalid')result.textContent=tr('Invalid passphrase. Copy the telemetry passphrase from the game settings.','口令格式无效，请从游戏遥测设置中复制口令。');
  else result.textContent=linux?tr('Check your system keyring.','检查系统密钥环。'):tr('Cannot save. Check Windows account storage and write permissions.','保存失败，请检查当前 Windows 账户的存储和写入权限。')
 }catch{result.textContent=tr('Update failed. Restart MERIDIAN and try again.','更新失败，请重启子午线后重试。')}
 finally{buttons.forEach(b=>b.disabled=false);if(linux)checkKeyring()}
}
form.addEventListener('submit',e=>{e.preventDefault();change(false)});
document.getElementById('clear').addEventListener('click',()=>change(true));
