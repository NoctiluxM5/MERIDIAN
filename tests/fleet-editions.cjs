'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const app=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'));
const {gauges}=require(path.join(app,'src/mobile-model.cjs'));
const styles=require(path.join(app,'src/renderer/v5/boarding-styles.js'));
const code=['fleet-data','fleet'].map(n=>fs.readFileSync(path.join(app,'src/renderer/v5',n+'.js'),'utf8')).join('\n');
const {Fleet,FleetData}=vm.runInNewContext(code+';({Fleet,FleetData})');
// Independent fixture from the 5.0 vehicle index. Never derive expectations from the lookup table.
const cases=[
 ["AEGS_Gladius_Dunlevy","Gladius","Gladius Dunlevy","Aegis Gladius Dunlevy"],
 ["AEGS_Idris_P_Collector_Military","Idris-P","Idris-P Wikelo War Special","Aegis Idris-P Wikelo War Special"],
 ["AEGS_Reclaimer_Teach","Reclaimer","Reclaimer Teach's Special","Aegis Reclaimer Teach's Special"],
 ["AEGS_Sabre_Firebird_Collector_Milt","Sabre Firebird","Sabre Firebird Wikelo War Special","Aegis Sabre Firebird Wikelo War Special"],
 ["AEGS_Sabre_Peregrine_Collector_Competition","Sabre Peregrine","Sabre Peregrine Wikelo Speedy Special","Aegis Sabre Peregrine Wikelo Speedy Special"],
 ["AEGS_Tiburon_Collector_Military","Tiburon","Tiburon Wikelo War Special","Aegis Tiburon Wikelo War Special"],
 ["ANVL_Asgard_Collector_Military","Asgard","Asgard Wikelo War Special","Anvil Asgard Wikelo War Special"],
 ["ANVL_Hornet_F7_Mk2_Collector_Mod","F7C-M Super Hornet Mk II","F7 Hornet Mk Wikelo","Anvil F7 Hornet Mk Wikelo"],
 ["ANVL_Hornet_F7CM_Mk2_Heartseeker","F7C-M Super Hornet Mk II","F7C-M Hornet Heartseeker Mk II","Anvil F7C-M Hornet Heartseeker Mk II"],
 ["ANVL_Lightning_F8C_Collector_Stealth","F8C Lightning","F8C Lightning Wikelo Sneak Special","Anvil F8C Lightning Wikelo Sneak Special"],
 ["ANVL_Lightning_F8C_Collector_Military","F8C Lightning","F8C Lightning Wikelo War Special","Anvil F8C Lightning Wikelo War Special"],
 ["ANVL_Terrapin_Medic_Collector_Medic","Terrapin Medic","Terrapin Medic Wikelo Savior Special","Anvil Terrapin Medic Wikelo Savior Special"],
 ["ANVL_Valkyrie_CitizenCon","Valkyrie","Valkyrie Liberator","Anvil Valkyrie Liberator"],
 ["ARGO_MOLE_BTALA","MOLE","MOLE Alliance","ARGO MOLE Alliance"],
 ["ARGO_MOLE_Teach","MOLE","MOLE Teach's Special","Argo MOLE Teach's Special"],
 ["ARGO_RAFT_Collector_Indust","RAFT","RAFT Wikelo Work Special","Argo RAFT Wikelo Work Special"],
 ["CNOU_Mustang_Alpha_CitizenCon2018","Mustang Alpha","Mustang CitizenCon 2948 Edition","C.O. Mustang CitizenCon 2948 Edition"],
 ["CNOU_Nomad_Teach","Nomad","Nomad Teach's Special","C.O. Nomad Teach's Special"],
 ["DRAK_Corsair_Exec_Military","Corsair","Corsair PYAM Exec","Corsair PYAM Exec"],
 ["DRAK_Corsair_Exec_StealthIndustrial","Corsair","Corsair PYAM Exec","Corsair PYAM Exec"],
 ["CRUS_Starlifter_A2_Collector_Military","A2 Hercules Starlifter","A2 Hercules Starlifter Wikelo War Special","Crusader A2 Hercules Starlifter Wikelo War Special"],
 ["CRUS_Starfighter_Inferno_Collector_Military","Ares Star Fighter Inferno","Ares Star Fighter Inferno Wikelo War Special","Crusader Ares Star Fighter Inferno Wikelo War Special"],
 ["CRUS_Starfighter_Ion_Collector_Stealth","Ares Star Fighter Ion","Ares Star Fighter Ion Wikelo Sneak Special","Crusader Ares Star Fighter Ion Wikelo Sneak Special"],
 ["CRUS_Spirit_C1_Civilian","C1 Spirit","C1 Spirit Wikelo Special","Crusader C1 Spirit Wikelo Special"],
 ["CRUS_Intrepid_Collector_Indust","Intrepid","Intrepid Wikelo Work Special","Crusader Intrepid Wikelo Work Special"],
 ["DRAK_Cutlass_Black_Exec_Military","Cutlass Black","Cutlass Black PYAM Exec","Cutlass Black PYAM Exec"],
 ["DRAK_Cutlass_Black_Exec_Stealth","Cutlass Black","Cutlass Black PYAM Exec","Cutlass Black PYAM Exec"],
 ["DRAK_Caterpillar_Pirate","Caterpillar","Caterpillar Pirate","Drake Caterpillar Pirate"],
 ["DRAK_Clipper_Collector_Military","Clipper","Clipper Wikelo War Special","Drake Clipper Wikelo War Special"],
 ["DRAK_Golem_BTALA","Golem","Golem Alliance","Drake Golem Alliance"],
 ["DRAK_Golem_Teach","Golem","Golem Teach's Special","Drake Golem Teach's Special"],
 ["DRAK_Golem_Collector_Indust","Golem","Golem Wikelo Work Special","Drake Golem Wikelo Work Special"],
 ["DRAK_Ironclad_Assault_Collector_Military","Ironclad Assault","Ironclad Assault Wikelo War Special","Drake Ironclad Assault Wikelo War Special"],
 ["DRAK_Ironclad_Collector_Industrial","Ironclad","Ironclad Wikelo Work Special","Drake Ironclad Wikelo Work Special"],
 ["DRAK_Pitbull_Collector_Stealth","Pitbull","Pitbull Wikelo Sneak Special","Drake Pitbull Wikelo Sneak Special"],
 ["DRAK_Vulture_Teach","Vulture","Vulture Teach's Special","Drake Vulture Teach's Special"],
 ["ESPR_Prowler_Utility_Collector_Indust","Prowler Utility","Prowler Utility Wikelo Work Special","Esperia Prowler Utility Wikelo Work Special"],
 ["ANVL_Lightning_F8C_Exec_Military","F8C Lightning","F8C Lightning PYAM Exec","F8C Lightning PYAM Exec"],
 ["ANVL_Lightning_F8C_Exec_Stealth","F8C Lightning","F8C Lightning PYAM Exec","F8C Lightning PYAM Exec"],
 ["ANVL_Hornet_F7A_Mk2_Exec_Military","F7A Hornet Mk II","Hornet F7A Mk II PYAM Exec","Hornet F7A Mk II PYAM Exec"],
 ["ANVL_Hornet_F7A_Mk2_Exec_Stealth","F7A Hornet Mk II","Hornet F7A Mk II PYAM Exec","Hornet F7A Mk II PYAM Exec"],
 ["KRIG_L21_Wolf_Collector_Stealth","L-21 Wolf","L-21 Wolf Wikelo Sneak Special","Kruger L-21 Wolf Wikelo Sneak Special"],
 ["KRIG_L21_Wolf_Collector_Military","L-21 Wolf","L-21 Wolf Wikelo War Special","Kruger L-21 Wolf Wikelo War Special"],
 ["KRIG_L22_AlphaWolf_Collector_Military","L-22 Alpha Wolf","L-22 Alpha Wolf Wikelo War Special","Kruger L-22 Alpha Wolf Wikelo War Special"],
 ["KRIG_P72_Archimedes_Emerald","P-72 Archimedes","P-72 Archimedes Emerald","Kruger P-72 Archimedes Emerald"],
 ["MRAI_Guardian_MX_Collector_Military","Guardian MX","Guardian MX Wikelo War Special","Mirai Guardian MX Wikelo War Special"],
 ["MRAI_Guardian_QI_Collector_Indust","Guardian QI","Guardian QI Wikelo Special","Mirai Guardian QI Wikelo Special"],
 ["MRAI_Guardian_Military","Guardian","Guardian Wikelo War Special","Mirai Guardian Wikelo War Special"],
 ["MISC_Fortune_Teach","Fortune","Fortune Teach's Special","MISC Fortune Teach's Special"],
 ["MISC_Fortune_Collector_Industrial","Fortune","Fortune Wikelo Special","MISC Fortune Wikelo Special"],
 ["MISC_Prospector_BTALA","Prospector","Prospector Alliance","MISC Prospector Alliance"],
 ["MISC_Prospector_Collector_Indust","Prospector","Prospector Wikelo Work Special","MISC Prospector Wikelo Work Special"],
 ["MISC_Starfarer_Teach","Starfarer","Starfarer Teach's Special","MISC Starfarer Teach's Special"],
 ["MISC_Starlancer_Max_Collector_Indust","Starlancer MAX","Starlancer MAX Wikelo Work Special","MISC Starlancer MAX Wikelo Work Special"],
 ["MISC_Starlancer_TAC_Collector_Military","Starlancer TAC","Starlancer TAC Wikelo War Special","MISC Starlancer TAC Wikelo War Special"],
 ["MISC_Starlite_Collector_Industrial","Starlite","Starlite Wikelo Work Special","MISC Starlite Wikelo Work Special"],
 ["ORIG_m80_Collector_Stealth","M80","M80 Wikelo Sneak Special","Origin M80 Wikelo Sneak Special"],
 ["RSI_Apollo_Triage_Collector_Stealth","Apollo Triage","Apollo Triage Wikelo Sneak Special","RSI Apollo Triage Wikelo Sneak Special"],
 ["RSI_Constellation_Taurus_GS_Military","Constellation Mk IV Taurus","Constellation Mk IV Taurus Wikelo War Special","RSI Constellation Mk IV Taurus Wikelo War Special"],
 ["RSI_Meteor_Collector_Military","Meteor","Meteor PYAM Exec","RSI Meteor PYAM Exec"],
 ["RSI_Meteor_Collector_Stealth","Meteor","Meteor Wikelo Sneak Special","RSI Meteor Wikelo Sneak Special"],
 ["RSI_Polaris_Collector_Military","Polaris","Polaris Wikelo Special","RSI Polaris Wikelo Special"],
 ["RSI_Zeus_CL_Collector_Indust","Zeus Mk II CL","Zeus Mk II CL Wikelo Work Special","RSI Zeus Mk II CL Wikelo Work Special"],
 ["RSI_Zeus_ES_Collector_Indust","Zeus Mk II ES","Zeus Mk II ES Wikelo Work Special","RSI Zeus Mk II ES Wikelo Work Special"],
 ["GAMA_Syulen_Exec_Military","Syulen","Syulen PYAM Exec","Syulen PYAM Exec"],
 ["GAMA_Syulen_Exec_Stealth","Syulen","Syulen PYAM Exec","Syulen PYAM Exec"],
];
for(const mobile of [false,true]){
 const project=mobile?gauges():m=>m;
 const lookup=ship=>Fleet.lookup(project({ship}).ship);
 const device=mobile?'Mobile':'Desktop';
 test(device+' | 61 named variants, 66 class IDs and no borrowed Executive scenes',()=>{
  assert.equal(new Set(cases.map(x=>x[0])).size,66);
  assert.equal(new Set(cases.map(x=>x[2])).size,61);
  for(const [code,model,name,full] of cases){
   const base=FleetData.ships.find(r=>r.model===model);
   const manufacturer=base.maker;
   for(const input of [{name},{code},{code,name},{name:full},{code:'Vehicle_'+code.toUpperCase(),name:'本地化名称'}]){
    const ship=Object.freeze({...input,manufacturer});
    const item=lookup(ship);
    assert.equal(item?.displayName,name,code);
    assert.equal(item.model,model,code);
    assert.equal(item.side,base.side);
    assert.equal(item.top,base.top);
    assert.equal(styles.special(item),false);
    assert.equal(lookup({code,name,manufacturer:'Banu'}),null);
   }
   assert.equal(lookup({name:model,manufacturer})?.displayName,undefined)
  }
 });
 test(device+' | S01–S06 distinguish cargo, manufacturer, mark and class-only names',()=>{
  const check=(ship,model)=>assert.equal(lookup(ship)?.model,model,JSON.stringify(ship));
  check({code:'ARGO_MPUV',name:'MPUV Cargo'},'MPUV Cargo');
  check({code:'ARGO_MPUV'},'MPUV Cargo');
  check({name:'Argo MPUV'},'MPUV');
  check({code:'ARGO_MPUV_1T',name:'MPUV Tractor'},'MPUV');
  check({name:'MPUV Tractor'},'MPUV');
  check({code:'ARGO_MPUV_Transport'},'MPUV Personnel');
  check({code:'VNCL_Scythe',manufacturer:'Esperia'},'Scythe');
  check({name:'Vanduul Scythe',manufacturer:'Esperia'},'Scythe');
  assert.equal(lookup({code:'VNCL_Scythe',manufacturer:'Drake'}),null);
  check({name:'F7CM Mark 1'},'F7C-M Super Hornet Mk I');
  check({name:'F7CM Hornet Heartseeker Mark I'},'F7C-M Super Hornet Heartseeker Mk I');
  check({name:'F7CM Heartseeker Mk 2'},'F7C-M Super Hornet Mk II');
  const secret=lookup({code:'RSI_Scorpius_Stealth'});
  assert.equal(secret.model,'Scorpius Wikelo Sneak Special');
  assert.equal(secret.side,lookup({name:'Scorpius'}).side);
  assert.equal(secret.top,lookup({name:'Scorpius'}).top);
  check({code:'ANVL_Lightning_F8'},'F8A Lightning');
  check({code:'ANVL_Lightning_F8C_Plat'},'F8C Lightning');
 });
 test(device+' | shared shapes retain model identity and explicit class precedence',()=>{
  const find=name=>lookup({name});
  for(const [a,b,k] of [['Prospector','Fortune','top'],['Reliant Mako','Reliant Tana','side'],['Reliant Tana','Reliant Sen','side']]){
   assert.equal(FleetData.paths[find(a)[k][0]],FleetData.paths[find(b)[k][0]]);
   assert.notEqual(find(a).model,find(b).model)
  }
  const pyam='F8C Lightning PYAM Exec',exec='F8C Lightning Executive Edition';
  assert.equal(lookup({code:'ANVL_Lightning_F8C_Exec',name:pyam}).model,exec);
  assert.equal(lookup({code:'ANVL_Lightning_F8C_Exec_Stealth',name:exec}).displayName,pyam);
  assert.equal(lookup({code:'ANVL_Lightning_F8C',name:pyam}).displayName,pyam);
  assert.equal(lookup({code:'ANVL_Lightning_F8C',name:'Guardian MX Wikelo War Special'}).model,'F8C Lightning');
  assert.equal(find('Guardian MX Wikelo Unknown'),null);
  assert.equal(find('Unknown PYAM Exec'),null)
 })
}
