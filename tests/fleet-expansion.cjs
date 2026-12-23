'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
const root=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'));
const {gauges}=require(path.join(root,'src/mobile-model.cjs'));
const {roster}=require(path.join(root,'src/boarding-review.cjs'));
const code=['fleet-data','fleet'].map(n=>fs.readFileSync(path.join(root,'src/renderer/v5',n+'.js'),'utf8')).join('\n');
const {FleetData:fd,Fleet}=vm.runInNewContext(code+';({FleetData,Fleet})');
const controls={
 aegs_hammerhead_gs:'Hammerhead',aegs_idris_m_pu:'Idris-M',aegs_vanguard:'Vanguard Warden',argo_mpuv_1t:'MPUV',
 crus_star_runner:'Mercury Star Runner',vncl_blade:'Blade',vncl_glaive:'Glaive',vncl_stinger:'Stinger',
 glsn_basher:'Basher',glsn_shiv:'Shiv',misc_fury_miru:'Fury MX',rsi_bengal_pu_ai_uee:'Bengal Carrier',xnaa_santokyai:"San'tok.yāi"
};
for(const n of ['A2','M2','C2'])controls['crus_starlifter_'+n.toLowerCase()]=n+' Hercules Starlifter';
for(const n of ['CL','ES','LN','LX','MR','SE'])controls['rsi_aurora_gs_'+n.toLowerCase()]='Aurora Mk I '+n;
for(const n of ['Andromeda','Aquila','Phoenix','Taurus'])controls['rsi_constellation_'+n.toLowerCase()+'_gs']='Constellation Mk IV '+n;
const variants={
 aegs_avenger_titan_renegade:'Avenger Titan Renegade',aegs_gladius_pir:'Gladius Pirate Edition',
 aegs_gladius_valiant:'Gladius Valiant',aegs_sabre_comet:'Sabre Comet',
 anvl_hornet_f7c_wildfire:'F7C Hornet Wildfire Mk I',anvl_hornet_f7cm_heartseeker:'F7C-M Super Hornet Heartseeker Mk I',
 anvl_lightning_f8c_exec:'F8C Lightning Executive Edition',orig_600i_executive_edition:'600i Executive-Edition'
};
test('every catalogue entry resolves, keeps a valid side and only four lack an overhead view',()=>{
 assert.equal(roster.length,192);
 assert.equal(new Set(roster.map(s=>s.model)).size,192);
 for(const {model:name,maker:manufacturer} of roster){
  const rec=Fleet.lookup({name,manufacturer});
  assert.equal(rec?.model,name);
  const [id,w,h,ports]=rec.side;
  assert.ok(fd.paths[id]&&w>0&&h>0&&ports.length);
  if(rec.base)assert.ok(ports.every(([y,x])=>Math.abs(y)<h/2&&x>=0&&x<w*.2));
  if(rec.top)assert.ok(fd.paths[rec.top[0]]&&rec.top[1]>0);
 }
 assert.deepEqual(Array.from(fd.ships.filter(s=>!s.top),s=>s.model).sort(),
   ['Carrack Expedition','F8A Lightning','MPUV Personnel','Scorpius Wikelo Sneak Special']);
 assert.equal(fd.ships.filter(s=>!s.base&&s.top).length,180);
 assert.equal(fd.ships.filter(s=>s.base&&s.top).length,8)
});
for(const mobile of [false,true])test((mobile?'Mobile':'Desktop')+' | localized ship names, 26 class aliases and 8 variants',()=>{
 assert.equal(Object.keys(controls).length,26);
 const project=mobile?gauges():m=>m;
 for(const [key,expected] of Object.entries({...controls,...variants})){
  const rec=fd.ships.find(s=>s.model===expected);
  for(const manufacturer of [rec.maker,key.split('_')[0].toUpperCase()]){
   const ship={manufacturer,name:'本地化名称',code:'Vehicle_'+key.toUpperCase()};
   assert.equal(Fleet.lookup(project({ship}).ship)?.model,expected,key)
  }
 }
});
test('short names keep the standard F7, F8C and 600i. Only exact variants refine a base class',()=>{
 for(const [name,expected] of Object.entries({'F8C':'F8C Lightning','F7C':'F7C Hornet Mk I',
   'F7C-M':'F7C-M Super Hornet Mk I','600i':'600i','600i Touring':'600i Touring','Mauler Destroyer':'Mauler'})){
  assert.equal(Fleet.lookup({name})?.model,expected)
 }
 assert.equal(Fleet.lookup({code:'ORIG_600i',name:'600i Executive Edition'}).model,variants.orig_600i_executive_edition);
 assert.equal(Fleet.lookup({code:'ANVL_Lightning_F8C',name:'F8C Executive Edition'}).model,variants.anvl_lightning_f8c_exec);
 assert.equal(Fleet.lookup({code:'ORIG_600i',name:'F8C Executive Edition'}).model,'600i');
 assert.equal(Fleet.lookup({code:'anvl_lightning_f8c_exec',name:'F8C'}).model,variants.anvl_lightning_f8c_exec);
 assert.equal(Fleet.lookup({code:'ORIG_600i_Executive_Edition',manufacturer:'Drake'}),null);
 assert.equal(Fleet.lookup({name:'600i Custom Edition'}),null)
});
