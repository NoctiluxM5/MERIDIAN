'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process'),{randomUUID,createHash}=require('node:crypto');
const {setTimeout:sleep}=require('node:timers/promises');
const app=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'));
const source=fs.readFileSync(path.join(app,'tools/sensors/ensure-sensor-helper.ps1'),'utf8');
const shell=process.env.MERIDIAN_TEST_PWSH||(process.platform==='win32'&&
 path.join(process.env.SystemRoot||'C:\\Windows','System32/WindowsPowerShell/v1.0/powershell.exe'));
const lock='Local\\MERIDIAN.SensorBridge.Launch';

test('the launcher leaves Windows security checks and the permission prompt intact',()=>{
 assert.ok(source.includes(lock));
 assert.match(source,/Start-Process -FilePath \$exe .* -Verb RunAs -PassThru/);
 assert.doesNotMatch(source,/Unblock-File|-WindowStyle\s+Hidden|Stop-Process|Remove-Item[^\n]*-Stream/i);
});

// Stub the process boundary in a temporary copy. No real process enumeration,
// executable, shared application lock, hardware, or permission prompt is used.
const fixture=String.raw`
param([string]$Mode,[string]$Entry)
$ErrorActionPreference='Stop'
function Get-TestProcess {
    param([int]$Id,[string]$Name)
    if ($Mode -eq 'check') { throw 'No process checks in offline mode' }
    if ($Name) { return }
    $p = [pscustomobject]@{Handle=1;HasExited=$false;SessionId=1}
    $p | Add-Member ScriptMethod WaitForExit { return $true }
    return $p
}
function Get-TestStreams {
    param($LiteralPath,$Stream)
    if ($Mode -eq 'local') { return [pscustomobject]@{Stream=':$DATA'} }
    return [pscustomobject]@{Stream='Zone.Identifier'}
}
function Get-TestZone {
    param($LiteralPath,$Stream,$TotalCount)
    '[ZoneTransfer]'
    if ($Mode -eq 'restricted') { 'ZoneId=4' } else { 'ZoneId=3' }
    'HostUrl=PRIVATE'
}
function Start-TestProcess {
    param($FilePath,$WorkingDirectory,$Verb,[switch]$PassThru)
    if ($Verb -ne 'RunAs' -or !$PassThru -or ([IO.FileInfo]::new($FilePath)).Length -ne 0) { throw 'Unexpected request' }
    [IO.File]::AppendAllText((Join-Path $WorkingDirectory 'requests'), 'x')
    if ($Mode -eq 'wait') {
        $until=[DateTime]::UtcNow.AddSeconds(30)
        while (!(Test-Path -LiteralPath (Join-Path $WorkingDirectory 'release'))) {
            if ([DateTime]::UtcNow -gt $until) { throw 'Test timed out' }
            Start-Sleep -Milliseconds 50
        }
        throw [System.ComponentModel.Win32Exception]::new(1223)
    }
    if ($Mode -eq 'policy') { throw [System.ComponentModel.Win32Exception]::new(1260) }
    return [pscustomobject]@{HasExited=$false}
}
if ($Mode -eq 'check') { & $Entry -CheckOnly }
elseif ($Mode -eq 'manual') { & $Entry }
elseif ($Mode -in 'login','restricted','local') { & $Entry -OwnerId 42 -AtLogin }
else { & $Entry -OwnerId 42 }
exit $LASTEXITCODE
`;

const requiresPS={skip:!shell&&'Set MERIDIAN_TEST_PWSH to run the PowerShell simulation'};
function simulation(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'meridian launch ')),jobs=[];
 t.after(async()=>{await Promise.allSettled(jobs);fs.rmSync(root,{recursive:true,force:true,maxRetries:3})});
 const copy=source.replaceAll(lock,lock+'.Test.'+randomUUID())
  .replaceAll('Get-Process','Get-TestProcess').replaceAll('Start-Process','Start-TestProcess')
  .replace('Get-Item -LiteralPath $exe -Stream','Get-TestStreams -LiteralPath $exe -Stream')
  .replace('Get-Content -LiteralPath $exe -Stream','Get-TestZone -LiteralPath $exe -Stream')
  .replace('Get-AuthenticodeSignature -LiteralPath $path -ErrorAction Stop',"[pscustomobject]@{Status='NotSigned'}");
 assert.doesNotMatch(copy,/\b(?:Start-Process|Get-Process|Get-AuthenticodeSignature)\b/i);
 return function run(mode,{portable=false,edit}={}){
  const base=path.join(root,'[test] '+randomUUID()),prefix='runtime/resources/app/tools/sensors/';
  const dir=portable?path.join(base,prefix):base,runtime=path.join(dir,'runtime');
  const entry=path.join(dir,'ensure-sensor-helper.ps1'),exe=path.join(runtime,'SensorBridge.exe');
  fs.mkdirSync(runtime,{recursive:true});
  fs.writeFileSync(exe,'');
  fs.writeFileSync(entry,copy);
  if(portable){
   const dll=path.join(runtime,'LibreHardwareMonitorLib.dll'),manifest=path.join(base,'INTEGRITY-SHA256.txt');
   const nested=path.join(runtime,'zh-CN','Messages.resources.dll');
   fs.mkdirSync(path.dirname(nested));fs.writeFileSync(nested,'fixture');fs.writeFileSync(dll,'library');
   const hashes=[entry,exe,dll,nested].map(f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex')+
    '  '+path.relative(base,f).split(path.sep).join('/'));
   fs.writeFileSync(manifest,hashes.join('\r\n')+'\r\n');
   edit?.({manifest,dll,exe,nested,runtime,entry})
  }
  fs.writeFileSync(path.join(dir,'fixture.ps1'),fixture);
  const child=spawn(shell,['-NoLogo','-NoProfile','-NonInteractive','-File','fixture.ps1',mode,entry],
   {cwd:dir,windowsHide:true,timeout:45000});
  const job={runtime,output:'',error:''};
  child.stdout.on('data',v=>job.output+=v);child.stderr.on('data',v=>job.error+=v);
  job.done=new Promise(resolve=>{
   child.on('error',e=>{job.error+=e});child.on('close',resolve)
  });
  jobs.push(job.done);return job
 }
}
test('two concurrent sensor launches share one request, then recover after cancellation',requiresPS,async t=>{
 const run=simulation(t);
 const first=run('wait');
 try{
  const deadline=Date.now()+15000;
  while(!first.output.includes('SENSOR/1 requesting')&&!first.error&&Date.now()<deadline)await sleep(30);
  assert.match(first.output,/SENSOR\/1 requesting/,first.error);
  assert.doesNotMatch(first.output,/SENSOR\/1 started/);
  const second=run('other');
  assert.equal(await second.done,8,second.error);
  assert.equal(second.output.trim(),'SENSOR/1 preflight');
  assert.equal(fs.existsSync(path.join(second.runtime,'requests')),false);
 }finally{fs.writeFileSync(path.join(first.runtime,'release'),'')}
 assert.equal(await first.done,4,first.error);
 assert.match(first.output,/SENSOR\/1 error 1223/);
 assert.equal(fs.readFileSync(path.join(first.runtime,'requests'),'utf8'),'x');
 const denied=run('policy');
 assert.equal(await denied.done,9,denied.error);
 assert.match(denied.output,/SENSOR\/1 error 1260/);
 const ok=run('success');
 assert.equal(await ok.done,0,ok.error);
 assert.match(ok.output,/SENSOR\/1 started/);
 assert.equal(fs.readFileSync(path.join(ok.runtime,'sensor-stop.flag'),'utf8'),'stop')
});

test('R2 | offline check validates the portable sensor files without touching hardware',requiresPS,async t=>{
 const run=simulation(t);
 const valid=run('check',{portable:true,edit:({runtime})=>{
  fs.writeFileSync(path.join(runtime,'sensor-live.json'),'{}')
 }});
 assert.equal(await valid.done,0,valid.error);
 assert.equal(valid.output.trim(),'SENSOR/1 integrity ok');
 assert.ok(!fs.existsSync(path.join(valid.runtime,'requests')));
 const unbundled=run('check');
 assert.equal(await unbundled.done,10,unbundled.error);
 const fresh=run('success',{portable:true});
 assert.equal(await fresh.done,0,fresh.error);
 assert.equal(fs.readFileSync(path.join(fresh.runtime,'requests'),'utf8'),'x')
});
test('R2 | missing or inconsistent package never requests Windows elevation',requiresPS,async t=>{
 const run=simulation(t);
 for(const [mode,edit,exit=10] of [
  ['check',({manifest})=>fs.unlinkSync(manifest)],
  ['auto',({manifest})=>fs.unlinkSync(manifest)],
  ['auto',({exe})=>fs.unlinkSync(exe),3],
  ['auto',({exe})=>fs.writeFileSync(exe,'corrupt')],
  ['manual',({dll})=>fs.appendFileSync(dll,'corrupt')],
  ['check',({nested})=>fs.unlinkSync(nested)],
  ['auto',({entry})=>fs.appendFileSync(entry,'\n# changed')],
  ['auto',({runtime})=>fs.writeFileSync(path.join(runtime,'extra.dll'),'extra')],
  ['auto',({manifest})=>fs.appendFileSync(manifest,fs.readFileSync(manifest))],
  ['auto',({manifest})=>fs.appendFileSync(manifest,'0'.repeat(64)+'  runtime/resources/app/tools/sensors/runtime/../other.dll\n')]
 ]){
  const job=run(mode,{portable:true,edit});
  assert.equal(await job.done,exit,job.error+job.output);
  assert.doesNotMatch(job.output,/requesting|integrity ok|started/);
  assert.equal(fs.existsSync(path.join(job.runtime,'requests')),false)
 }
});

test('R2 | only sign-in requests defer a downloaded helper for tray review',requiresPS,async t=>{
 const run=simulation(t);
 for(const mode of ['login','restricted','local','success']){
  const job=run(mode,{portable:true}),defer=['login','restricted'].includes(mode);
  assert.equal(await job.done,defer?11:0,job.error+job.output);
  assert.match(job.output,mode==='local'?/trust local unknown/:/trust internet unknown/);
  assert.doesNotMatch(job.output,/PRIVATE/);
  assert.equal(job.output.includes('requesting'),!defer);
  assert.equal(fs.existsSync(path.join(job.runtime,'requests')),!defer)
 }
});
