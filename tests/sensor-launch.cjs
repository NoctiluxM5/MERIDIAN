'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process'),{randomUUID}=require('node:crypto');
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
param([string]$Mode)
$ErrorActionPreference='Stop'
function Get-TestProcess {
    param([int]$Id,[string]$Name)
    if ($Name) { return }
    $p = [pscustomobject]@{Handle=1;HasExited=$false;SessionId=1}
    $p | Add-Member ScriptMethod WaitForExit { return $true }
    return $p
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
& (Join-Path $PSScriptRoot 'launch.ps1') -OwnerId 42
exit $LASTEXITCODE
`;

test('two concurrent sensor launches share one request, then recover after cancellation',
 {skip:!shell&&'Set MERIDIAN_TEST_PWSH to run the PowerShell simulation'},async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'meridian launch ')),jobs=[];
 t.after(async()=>{await Promise.allSettled(jobs);fs.rmSync(root,{recursive:true,force:true,maxRetries:3})});
 const copy=source.replaceAll(lock,lock+'.Test.'+randomUUID())
  .replaceAll('Get-Process','Get-TestProcess').replaceAll('Start-Process','Start-TestProcess')
  .replace('Get-AuthenticodeSignature -LiteralPath $path -ErrorAction Stop',"[pscustomobject]@{Status='NotSigned'}");
 assert.doesNotMatch(copy,/\b(?:Start-Process|Get-Process|Get-AuthenticodeSignature)\b/i);
 function run(mode){
  const dir=path.join(root,mode),runtime=path.join(dir,'runtime');
  fs.mkdirSync(runtime,{recursive:true});
  fs.writeFileSync(path.join(runtime,'SensorBridge.exe'),'');
  fs.writeFileSync(path.join(dir,'launch.ps1'),copy);
  fs.writeFileSync(path.join(dir,'fixture.ps1'),fixture);
  const child=spawn(shell,['-NoLogo','-NoProfile','-NonInteractive','-File','fixture.ps1',mode],
   {cwd:dir,windowsHide:true,timeout:45000});
  const job={runtime,output:'',error:''};
  child.stdout.on('data',v=>job.output+=v);child.stderr.on('data',v=>job.error+=v);
  job.done=new Promise(resolve=>{
   child.on('error',e=>{job.error+=e});child.on('close',resolve)
  });
  jobs.push(job.done);return job
 }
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
