'use strict';
const form=document.getElementById('form'),input=document.getElementById('key'),result=document.getElementById('result');
const linux=window.telemetrySettings.platform==='linux';
if(linux)document.getElementById('storage-note').textContent='Encrypted with your system keyring. Automatic detection removes the saved passphrase and reads your local game settings.';
async function change(automatic){
 if(automatic&&!confirm('Remove the saved passphrase and resume automatic detection?'))return;
 const buttons=form.querySelectorAll('button'); buttons.forEach(b=>b.disabled=true);
 result.textContent='Updating…';
 try{
  const change=automatic?window.telemetrySettings.clear():window.telemetrySettings.save(input.value);
  input.value='';
  const code=await change;
  if(code==='ok')result.textContent=(automatic?'Automatic detection restored.':'Saved with encryption.')+' Reconnecting. Check the dashboard or tray for status.';
  else if(code==='invalid')result.textContent='Invalid passphrase. Copy the telemetry passphrase from the game settings.';
  else result.textContent=linux?'Cannot save. Check your system keyring and write permissions.':'Cannot save. Check Windows account storage and write permissions.'
 }catch{result.textContent='Update failed. Restart MERIDIAN and try again.'}
 finally{buttons.forEach(b=>b.disabled=false)}
}
form.addEventListener('submit',e=>{e.preventDefault();change(false)});
document.getElementById('clear').addEventListener('click',()=>change(true));
