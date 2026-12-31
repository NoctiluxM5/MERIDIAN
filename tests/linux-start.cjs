'use strict';
// The Linux one-click start with stand-ins for downloads and Electron. No network,
// no real profile and no change to the user's app menu.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createHash}=require('node:crypto'),{execFileSync,spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),app=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(root,'app'));
const {HardwareSampler,findCpuTemp,readTempC}=require(path.join(app,'src/hardware.cjs'));
const skip=process.platform!=='linux'||!!process.env.MERIDIAN_TEST_APP;
function temp(t,name='meridian start-'){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),name));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir
}
function put(file,text,mode){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,text,{mode})}
test('Linux CPU | driver and label decide, never the hwmon number or a board sensor',t=>{
 const dir=temp(t);
 const chip=(n,name,rows)=>{put(path.join(dir,'hwmon'+n,'name'),name+'\n');
  rows.forEach(([label,value],i)=>{put(path.join(dir,'hwmon'+n,`temp${i+1}_input`),value+'\n');
   if(label)put(path.join(dir,'hwmon'+n,`temp${i+1}_label`),label+'\n')})};
 chip(0,'acpitz',[[null,16800]]);chip(1,'gigabyte_wmi',[['CPU',42000]]);
 assert.equal(findCpuTemp(dir),null);assert.equal(findCpuTemp(path.join(dir,'none')),null);
 chip(4,'k10temp',[['Tctl',42250],['Tccd1',24375]]);
 assert.equal(readTempC(findCpuTemp(dir)),42.25);
 chip(4,'k10temp',[['Tctl',70000],['Tdie',60000]]);assert.equal(readTempC(findCpuTemp(dir)),60);
 fs.rmSync(path.join(dir,'hwmon4'),{recursive:true});
 chip(2,'coretemp',[['Core 0',51000],['Package id 0',55000]]);assert.equal(readTempC(findCpuTemp(dir)),55);
 for(const bad of ['','0','-5000','999000','abc']){
  put(path.join(dir,'hwmon2','temp2_input'),bad);assert.equal(findCpuTemp(dir),null)
 }
});
test('Linux CPU | do not reuse a sensor path after hwmon re-enumeration',t=>{
 const dir=temp(t),sampler=new HardwareSampler();
 const chip=(n,name,label,value)=>{
  const root=path.join(dir,'hwmon'+n);
  put(path.join(root,'name'),name);put(path.join(root,'temp1_label'),label);put(path.join(root,'temp1_input'),value);
 };
 chip(0,'k10temp','Tdie','57750');
 assert.equal(sampler._readLinuxCpu(1000,dir).cpuTempC,57.75);
 chip(0,'acpitz','CPU','24000');
 chip(1,'k10temp','Tdie','62875');
 assert.equal(sampler._readLinuxCpu(2000,dir).cpuTempC,62.875);
 chip(1,'k10temp','Tccd1','49000');
 assert.equal(sampler._readLinuxCpu(3000,dir),null);
});
// A copy of the checkout's launch files with a tiny app.
function checkout(t){
 const base=temp(t),dir=path.join(base,'My $games 100%'),bin=path.join(base,'bin'),data=path.join(base,'data');
 for(const f of ['linux_start.sh','launch/linux/meridian.sh','launch/linux/electron.sh','launch/linux/download.sh','launch/linux/install-packages.cjs']){
  fs.mkdirSync(path.dirname(path.join(dir,f)),{recursive:true});fs.copyFileSync(path.join(root,f),path.join(dir,f))
 }
 put(path.join(dir,'app/src/main.cjs'),'');
 fs.mkdirSync(bin);
 // Stand-in for Electron: "installs" the packages as Node, otherwise prints its arguments.
 const electron='#!/bin/bash\nif [[ -n "${ELECTRON_RUN_AS_NODE:-}" ]]; then d="$(dirname "$1")/../../app/node_modules"; mkdir -p "$d/@grpc/grpc-js" "$d/ws"; echo packages; else printf "RUN %s\\n" "$*"; fi\n';
 const run=(args=[],env={})=>{
  const r=spawnSync(path.join(dir,'linux_start.sh'),args,{encoding:'utf8',env:{PATH:bin+':/usr/bin:/bin',HOME:base,XDG_DATA_HOME:data,...env}});
  return {code:r.status,out:r.stdout,err:r.stderr}
 };
 const tool=(name,text)=>put(path.join(bin,name),'#!/bin/bash\n'+text,0o755);
 tool('notify-send','exit 0');
 return {dir,data,bin,electron,run,tool,menu:path.join(data,'applications/meridian.desktop'),
  installed:path.join(data,'meridian/electron-45.8.2')}
}
test('Linux start | first start installs once, later starts are offline and keep their arguments',{skip},t=>{
 const c=checkout(t);
 put(path.join(c.bin,'../fake-electron'),c.electron);
 c.tool('curl','for a; do last2="$prev"; prev="$a"; [[ "$last2" == -o ]] && out="$a"; done; [[ "$prev" == https://github.com/electron/electron/releases/download/v45.8.2/electron-v45.8.2-linux-x64.zip ]] || exit 9; : >"$out"');
 c.tool('sha256sum','read -r sum file; [[ "$sum" =~ ^[0-9a-f]{64}$ && -f "$file" ]]');
 c.tool('unzip',`cp "${path.join(c.bin,'../fake-electron')}" "$4/electron"; chmod 755 "$4/electron"; echo 45.8.2 >"$4/version"`);
 const first=c.run();
 assert.equal(first.code,0,first.err);
 assert.match(first.out,/downloading Electron 45\.8\.2[^]*packages[^]*app menu[^]*RUN .*app --meridian-launcher\n$/);
 for(const name of ['curl','unzip'])c.tool(name,'exit 1');
 const next=c.run(['--demo','--windowed']);
 assert.equal(next.code,0,next.err);assert.equal(next.out,'RUN '+path.join(c.dir,'app')+' --demo --windowed\n');
 assert.deepEqual(fs.readdirSync(path.join(c.data,'meridian')),['electron-45.8.2'])
});
test('Linux start | failed or altered downloads leave nothing behind',{skip},t=>{
 const c=checkout(t);
 c.tool('curl','exit 22');
 let r=c.run();assert.equal(r.code,1);assert.match(r.err,/could not be downloaded/);
 c.tool('curl','for a; do [[ "$p" == -o ]] && echo altered >"$a"; p="$a"; done');
 r=c.run();assert.equal(r.code,1);assert.match(r.err,/official checksum/);
 assert.deepEqual(fs.readdirSync(path.join(c.data,'meridian')),[]);assert.ok(!fs.existsSync(c.menu));
 r=c.run([],{MERIDIAN_ELECTRON:'/missing/electron'});assert.equal(r.code,1);assert.match(r.err,/MERIDIAN_ELECTRON/)
});
test('Linux start | app menu entry survives special paths, moves with the folder and can be removed',{skip},t=>{
 const c=checkout(t);
 put(path.join(c.installed,'electron'),c.electron,0o755);put(path.join(c.installed,'version'),'45.8.2');
 assert.equal(c.run(['--no-menu']).code,0);assert.ok(!fs.existsSync(c.menu));
 assert.equal(c.run().code,0);
 const entry=fs.readFileSync(c.menu,'utf8');
 assert.ok(entry.includes('Exec="'+c.dir.replace('$','\\\\$').replace('%','%%')+'/linux_start.sh"\n'),entry);
 assert.ok(entry.includes('Icon='+c.dir+'/app/assets/icon.png\n'));
 fs.writeFileSync(c.menu,entry.replace(/^Exec=.*$/m,'Exec=/old/place'));
 c.run();assert.equal(fs.readFileSync(c.menu,'utf8'),entry);
 assert.equal(c.run(['--remove-menu']).code,0);assert.ok(!fs.existsSync(c.menu));
 // Somebody else's entry is never replaced or removed.
 fs.writeFileSync(c.menu,'[Desktop Entry]\nName=Mine\n');
 c.run();c.run(['--remove-menu']);assert.equal(fs.readFileSync(c.menu,'utf8'),'[Desktop Entry]\nName=Mine\n')
});
test('Linux start | the package uses its own runtime and never downloads',{skip},t=>{
 const c=checkout(t),runtime=path.join(c.dir,'runtime');
 for(const f of ['download.sh','install-packages.cjs'])fs.rmSync(path.join(c.dir,'launch/linux',f));
 for(const d of ['@grpc/grpc-js','ws'])fs.mkdirSync(path.join(c.dir,'app/node_modules',d),{recursive:true});
 for(const name of ['curl','wget','unzip'])c.tool(name,'echo download >&2; exit 9');
 let r=c.run();assert.equal(r.code,1);assert.match(r.err,/files are missing/);assert.doesNotMatch(r.err,/^download/m);
 put(path.join(runtime,'electron'),c.electron,0o755);put(path.join(runtime,'version'),'45.8.2');
 // The packaged Electron wins over another installation.
 c.tool('electron','[[ "$1" == --version ]] && echo v45.8.2 || echo "OTHER $*"');
 r=c.run(['--demo']);assert.equal(r.code,0,r.err);assert.match(r.out,/RUN .*app --demo\n$/);
 // Ubuntu restricts the sandbox by default and gets a notice. Nothing else may be reported.
 assert.equal(r.err.replace(/^Sandbox restrictions detected\.[^\n]*\n$/,''),'');
 assert.ok(!fs.existsSync(path.join(c.data,'meridian')))
});
test('Linux launcher | works through a link, prefers the tested Electron and names another version',{skip},t=>{
 const c=checkout(t),script=path.join(c.dir,'launch/linux/meridian.sh'),link=path.join(c.bin,'meridian');
 fs.mkdirSync(path.join(c.dir,'app/node_modules/@grpc/grpc-js'),{recursive:true});fs.mkdirSync(path.join(c.dir,'app/node_modules/ws'));
 fs.symlinkSync(script,link);
 const run=()=>spawnSync(link,['--live'],{encoding:'utf8',env:{PATH:c.bin+':/usr/bin:/bin',HOME:c.dir,XDG_DATA_HOME:c.data}});
 let r=run();assert.equal(r.status,1);assert.match(r.stderr,/linux_start\.sh/);
 c.tool('electron','[[ "$1" == --version ]] && echo v44.0.0 || echo "OTHER $*"');
 r=run();assert.equal(r.status,0);assert.match(r.stdout,/^OTHER .*app --live/);assert.match(r.stderr,/Using Electron 44\.0\.0/);
 put(path.join(c.installed,'electron'),c.electron,0o755);put(path.join(c.installed,'version'),'45.8.2');
 r=run();assert.match(r.stdout,/^RUN .*app --live/);assert.doesNotMatch(r.stderr,/Using Electron/)
});
test('Linux packages | only the pinned registry files are installed, all or nothing',{skip},async t=>{
 const {packages,install}=require('../launch/linux/install-packages.cjs'),dir=temp(t);
 const real=JSON.parse(fs.readFileSync(path.join(root,'app/package-lock.json'),'utf8'));
 assert.equal(packages(real).length,Object.keys(real.packages).length-1);
 put(path.join(dir,'src/package/index.js'),'ok');
 const data=execFileSync('tar',['-cz','-C',path.join(dir,'src'),'package']);
 const row={resolved:'https://registry.npmjs.org/a/-/a-1.0.0.tgz',integrity:'sha512-'+createHash('sha512').update(data).digest('base64')};
 const lock=value=>put(path.join(dir,'app/package-lock.json'),JSON.stringify({packages:{'':{},...value}}));
 lock({'node_modules/a':row,'node_modules/@b/c':row});
 await assert.rejects(install(path.join(dir,'app'),async()=>Buffer.from('altered')),/Checksum mismatch/);
 assert.deepEqual(fs.readdirSync(path.join(dir,'app')),['package-lock.json']);
 assert.equal(await install(path.join(dir,'app'),async()=>data),2);
 assert.equal(fs.readFileSync(path.join(dir,'app/node_modules/@b/c/index.js'),'utf8'),'ok');
 for(const bad of [{'node_modules/../x':row},{'node_modules/a':{...row,resolved:'https://example.org/a.tgz'}},{'node_modules/a':{...row,integrity:'sha1-x'}}]){
  assert.throws(()=>packages({packages:bad}),/Unexpected lockfile entry/)
 }
});
test('Linux packages | wait for the other downloads before cleaning a failed install',{skip},async t=>{
 const {install}=require('../launch/linux/install-packages.cjs'),dir=temp(t);
 put(path.join(dir,'src/package/index.js'),'ok');
 const data=execFileSync('tar',['-cz','-C',path.join(dir,'src'),'package']);
 const app=path.join(dir,'app'),integrity='sha512-'+createHash('sha512').update(data).digest('base64');
 const rows=Array.from({length:10},(_,i)=>['node_modules/pkg'+i,{resolved:'https://registry.npmjs.org/pkg'+i,integrity}]);
 put(path.join(app,'package-lock.json'),JSON.stringify({packages:Object.fromEntries(rows)}));
 let started=0,settled=0;
 const get=async url=>{
  started++;
  if(url.endsWith('pkg0'))throw Error('fixture timeout');
  await new Promise(done=>setImmediate(done));
  settled++;
  return data
 };
 await assert.rejects(install(app,get),/fixture timeout/);
 assert.equal(settled,started-1);
 assert.deepEqual(fs.readdirSync(app),['package-lock.json']);
 assert.equal(await install(app,async()=>data),10);
 assert.deepEqual(fs.readdirSync(app).sort(),['node_modules','package-lock.json'])
});
test('Linux package | every script pins the same Electron',{skip:!!process.env.MERIDIAN_TEST_APP},()=>{
 const read=f=>fs.readFileSync(path.join(root,f),'utf8'),sums=['tools/package_linux.py','tools/check-startup.py','launch/linux/download.sh']
  .map(f=>read(f).match(/(?:ELECTRON_SHA256 ?=|'linux':) ?'?([0-9a-f]{64})/)[1]);
 assert.equal(new Set(sums).size,1);
 assert.equal(read('tools/package_linux.py').match(/^ELECTRON = '(.+)'$/m)[1],read('launch/linux/electron.sh').match(/^ELECTRON_VERSION=(.+)$/m)[1])
});
