'use strict';
// Install the packages pinned in app/package-lock.json without Node.js or npm on the
// computer. linux_start.sh runs this with Electron as the Node runtime. Every archive
// is checked against the lockfile and no package script is ever run.
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto'),{execFileSync}=require('node:child_process');
const REGISTRY='https://registry.npmjs.org/';
function packages(lock){
 return Object.entries(lock.packages).filter(([name,row])=>name&&!row.dev).map(([name,row])=>{
  const [algorithm,digest]=String(row.integrity||'').split('-');
  if(!/^node_modules\/(@[\w.-]+\/)?[\w.-]+$/.test(name)||name.includes('..')||algorithm!=='sha512'||!digest||
     !String(row.resolved||'').startsWith(REGISTRY))throw Error('Unexpected lockfile entry: '+name);
  return {name,url:row.resolved,digest}
 })
}
async function download(url){
 const reply=await fetch(url,{signal:AbortSignal.timeout(60000)});
 if(!reply.ok)throw Error('HTTP '+reply.status+' for '+url);
 return Buffer.from(await reply.arrayBuffer())
}
async function install(app,get=download){
 const rows=packages(JSON.parse(fs.readFileSync(path.join(app,'package-lock.json'),'utf8')));
 // Build next to the final folder and rename once complete. An interrupted
 // download never leaves a half-filled node_modules behind.
 const stage=fs.mkdtempSync(path.join(app,'.packages-'));
 try{
  const queue=[...rows];
  // Drain in-flight requests before cleanup so no late worker can recreate the staging folder.
  let failure;
  await Promise.all(Array.from({length:6},async()=>{
   try{
    while(!failure && queue.length){
     const row=queue.shift();
     const data=await get(row.url);
     if(failure)return;
     if(createHash('sha512').update(data).digest('base64')!==row.digest)throw Error('Checksum mismatch: '+row.name);
     const folder=path.join(stage,row.name);
     fs.mkdirSync(folder,{recursive:true});
     execFileSync('tar',['-xz','--strip-components=1','--no-same-owner','-C',folder],{input:data,stdio:['pipe','ignore','inherit']})
    }
   }catch(error){failure??=error||new Error('Download failed')}
  }));
  if(failure)throw failure;
  const target=path.join(app,'node_modules');
  if(fs.existsSync(target))throw Error('node_modules already exists');
  fs.renameSync(path.join(stage,'node_modules'),target)
 }finally{fs.rmSync(stage,{recursive:true,force:true})}
 return rows.length
}
module.exports={packages,install};
if(require.main===module)install(path.resolve(__dirname,'../../app')).then(n=>console.log(n+' packages installed'),e=>{
 console.error(e.message);process.exitCode=1
});
