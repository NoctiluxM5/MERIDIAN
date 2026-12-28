'use strict';
// Run with Electron, in a disposable profile. Never start a game or request sensor access.
const {app,BrowserWindow,dialog}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict');
const sleep=require('node:timers/promises').setTimeout;
const temp=fs.mkdtempSync(path.join(process.env.MERIDIAN_STARTUP_TEMP||os.tmpdir(),'meridian-startup-'));
app.setPath('appData',temp);
app.disableHardwareAcceleration();
process.argv.push('--meridian-launcher');
const linux=process.platform==='linux';
let stage='bootstrap',done=false;
function fail(error){
 console.error('Startup check failed at',stage,error?.message||error);
 app.exit(1)
}
dialog.showErrorBox=()=>fail('unexpected dialog');
app.on('browser-window-created',(_,w)=>{
 w.webContents.on('preload-error',()=>fail('preload error'));
 w.webContents.on('render-process-gone',()=>fail('renderer exited'));
 w.webContents.on('console-message',e=>{if(e.level==='error')fail('renderer console error')})
});
app.on('will-quit',()=>{if(!done)process.exitCode=1});
async function waitFor(name,condition){
 stage=name;
 for(let n=0;n<160;n++){
  const w=BrowserWindow.getAllWindows().find(v=>v.webContents.getURL().split('#')[0].endsWith('/'+name));
  if(w&&!w.webContents.isLoading()&&await w.webContents.executeJavaScript(condition))return w;
  await sleep(100)
 }
 throw Error('window did not become ready')
}
async function check(){
 const panel=await waitFor('setup.html',"!document.querySelector('#launch').disabled");
 const js=code=>panel.webContents.executeJavaScript(code);
 assert.equal(await js("getComputedStyle(document.querySelector('#startupRow')).display==='none'"),linux);
 assert.equal(await js("!document.querySelector('#play').disabled && !!document.querySelector('#preview').width"),true);
 stage='independent display controls';
 assert.equal(await js(`(()=>{
   const el=id=>document.getElementById(id);
   el('split').click();
   const ok=el('mobile').checked && el('mobileMode').getBoundingClientRect().height>0 &&
    el('mode').options.length===5 && el('mobileMode').options.length===5 &&
    (getComputedStyle(el('startupRow')).display==='none')===${linux};
   el('sync').click();
   if(el('mobile').checked)el('mobile').click();
   return ok && el('remote').hidden && !el('mobile').checked
 })()`),true);
 stage='language and theme';
 await js("document.querySelector('#zh').click();document.querySelector('#light').click()");
 assert.equal(await js("document.documentElement.lang"),'zh-CN');
 await js("document.querySelector('#telemetry').click()");
 const settings=await waitFor('settings.html',"!!window.telemetrySettings && document.documentElement.lang==='zh-CN'");
 assert.equal(await settings.webContents.executeJavaScript("window.telemetrySettings.platform"),process.platform);
 if(linux)assert.equal(await settings.webContents.executeJavaScript("document.querySelector('small').textContent.includes('Windows')"),false);
 settings.close();
 stage='save preferences';
 await js("document.querySelector('#en').click();document.querySelector('#demo').click()");
 const demo=await waitFor('demo.html',"!!document.querySelector('canvas') && document.getElementById('loading').hidden");
 await sleep(1350);
 assert.equal(await demo.webContents.executeJavaScript("document.getElementById('loading').hidden && document.querySelector('canvas').width>0"),true);
 const saved=JSON.parse(fs.readFileSync(path.join(app.getPath('userData'),'display.json'),'utf8'));
 assert.equal(saved.launcherSetup,1);
 assert.equal(saved.desktopTheme,'light');
 assert.equal(saved.trayLanguage,'en');
 done=true;
 const message='MERIDIAN startup OK '+process.platform+' '+process.versions.electron;
 if(process.env.MERIDIAN_STARTUP_TEMP)fs.writeFileSync(path.join(process.env.MERIDIAN_STARTUP_TEMP,'startup.ok'),message,{flag:'wx'});
 console.log(message);
 app.quit()
}
setTimeout(()=>fail('timeout'),45000).unref();
require('../app/src/main.cjs');
app.whenReady().then(check).catch(fail);
