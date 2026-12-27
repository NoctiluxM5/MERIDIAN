'use strict';
// Run only inside a disposable Electron copy. MERIDIAN_TEST_APP is the untouched
// extracted app. All traffic stays on loopback. Never log pairing links or pixels.
const {app, BrowserWindow} = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {setTimeout: delay} = require('node:timers/promises');
const assert = require('node:assert/strict');
const root = process.env.MERIDIAN_TEST_APP;
const log = process.env.MERIDIAN_DISPLAY_LOG;
if (!log || !root || !path.isAbsolute(root)) throw Error('Expected a log and an absolute extracted app path');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'meridian-qa-'));
app.setPath('userData', profile);
app.disableHardwareAcceleration();
const note = s => fs.appendFileSync(log, s + '\n');
let step = 'startup';
let host;
const fail = error => {
  // Do not print error messages from navigations or the WebSocket.
  note('FAIL ' + step + ' ' + error.name + ' ' + (error.code || '') +
    ' ' + (error.stack?.match(/\.cjs:\d+:\d+/)?.[0] || ''));
  app.exit(1);
};
process.on('uncaughtException', fail);
process.on('unhandledRejection', fail);
function display(width, height) {
  const win = new BrowserWindow({width, height, frame:false, useContentSize:true, show:true,
    webPreferences:{sandbox:true, contextIsolation:true, nodeIntegration:false, backgroundThrottling:false}});
  win.webContents.on('render-process-gone', (_e, d) => {
    note('Renderer stopped ' + d.reason + ' ' + d.exitCode);
    app.exit(1);
  });
  return win;
}
async function until(wc, expression) {
  for (let n=0; n<160; n++) {
    if (await wc.executeJavaScript(expression)) return;
    await delay(75);
  }
  throw Error('Timed out');
}
async function run() {
  const {roster, POSE} = require(path.join(root, 'src/boarding-review.cjs'));
  const styles = require(path.join(root, 'src/renderer/v5/boarding-styles.js'));
  const {MobileHost} = require(path.join(root, 'src/mobile-host.cjs'));
  const ui = path.join(root, 'src/renderer/demo.html');
  const win = display(960, 640);
  const wc = win.webContents;
  let loads = 0, serial = 0;
  wc.on('did-finish-load', () => { loads++; });
  step = 'desktop load';
  await win.loadFile(ui, {hash:'random-boarding'});
  const js = source => wc.executeJavaScript(source);
  await until(wc, 'typeof reel!=="undefined" && !!reel && loaded');
  wc.debugger.attach('1.3');
  const digests = new Set();
  for (const theme of ['dark', 'light']) {
    const start = serial;
    for (const [i, ship] of roster.entries()) {
      for (const style of styles.options(ship)) {
        const cue = {...ship, style, position:i+1, count:roster.length, serial:++serial,
          held:true, round:1, elapsed:POSE};
        step = theme + ' ' + serial + ' paint';
        const accepted = await js(`(async () => {
          DisplayTheme.set("${theme}");
          reel.accept(${JSON.stringify(cue)}, performance.now());
          const tick = () => new Promise(requestAnimationFrame);
          for (let i=0; i<120; i++) {
            await tick();
            if (window.__monitorStats?.review?.serial===${serial} &&
                reel.revision===reel.rendered && document.getElementById('loading').hidden) {
              await tick();
              return document.documentElement.dataset.theme === "${theme}";
            }
          }
          return false;
        })()`);
        assert.equal(accepted, true);
        step = theme + ' ' + serial + ' capture';
        const {data} = await wc.debugger.sendCommand('Page.captureScreenshot', {format:'png', fromSurface:true});
        const png = Buffer.from(data, 'base64');
        assert(png.length > 3000);
        digests.add(createHash('sha256').update(png).digest('hex'));
        assert.equal(loads, 1);
        if (serial % 65 === 0) {
          const heap = await wc.debugger.sendCommand('Runtime.getHeapUsage');
          note(`${theme} ${serial} screenshots, ${digests.size} unique, ${loads} load, JS heap ${Math.round(heap.usedSize/1048576)} MiB`);
        }
      }
    }
    assert.equal(serial-start, 390);
  }
  assert.equal(digests.size, 780);
  wc.debugger.detach();
  step = 'theme while held';
  for (const t of ['dark','light']) {
    await js(`DisplayTheme.set("${t}")`);
    await until(wc, `reel.revision===reel.rendered && window.__monitorStats.review.serial===${serial} && document.documentElement.dataset.theme==="${t}"`);
  }
  step = 'mobile pairing';
  host = new MobileHost({state:()=>({demo:true, horizon:true, kind:'demo'})});
  await host.open({name:'Loopback',address:'127.0.0.1',netmask:'255.0.0.0'}, 0);
  const phone = display(390, 844);
  const m = phone.webContents;
  const ready = 'window.__monitorStats?.mode==="demo" && document.querySelector("canvas")?.width>0';
  await phone.loadURL(host.invite().url);
  await until(m, ready);
  assert(host.active);
  const theme = 'document.documentElement.dataset.theme';
  assert.equal(await m.executeJavaScript(theme), 'dark');
  assert.equal(await js(theme), 'light');
  step = 'mobile theme';
  for (const t of ['dark','light']) {
    if (t==='light') await m.executeJavaScript(`document.querySelector('[data-theme-choice="light"]').click()`);
    await until(m, theme+'==="'+t+'"');
    for (const [x,y] of [[390,844],[844,390],[1024,768]]) {
      step = 'mobile ' + t + ' ' + x + 'x' + y;
      phone.setContentSize(x,y);
      await until(m, `innerWidth===${x} && innerHeight===${y} && ${ready}`);
      await delay(300);
      assert.equal(await m.executeJavaScript(theme), t);
      assert.equal(await js(theme), 'light');
      assert((await m.capturePage()).toPNG().length>3000);
      note(step + ' rendered');
    }
  }
  step = 'session restore';
  const again = new Promise(resolve => m.once('did-finish-load',resolve));
  m.reload();
  await again;
  await until(m, ready);
  assert(host.active);
  assert.equal(await m.executeJavaScript(theme), 'light');
  await m.executeJavaScript(`document.querySelector('[data-theme-choice="dark"]').click()`);
  assert.equal(await m.executeJavaScript(theme), 'dark');
  assert.equal(await js(theme), 'light');
  assert.equal(loads, 1);
  host.stop();
  note('PASS 780 captures, one desktop load, mobile pairing, viewport changes and theme restore');
  app.exit(0);
}
app.whenReady().then(run).catch(fail);
