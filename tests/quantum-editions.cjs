'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
const app=path.resolve(process.env.MERIDIAN_TEST_APP||path.join(__dirname,'../app'));
const {QTDrive:qt}=require(path.join(app,'src/renderer/v5/director.js'));
const {gauges}=require(path.join(app,'src/mobile-model.cjs'));
// Pinned independently of Fleet and of the live QT lookup. 0 indicates a non-QT snub.
// Columns before the first vertical bar are engine class, tank SCU and stock drive.
const editions=`aegs_gladius_dunlevy 0.6 Beacon|Gladius Dunlevy|Aegis Gladius Dunlevy
aegs_idris_p_collector_military 31.5 Idris (TEMP)|Idris-P Wikelo War Special|Aegis Idris-P Wikelo War Special
aegs_reclaimer_teach 21.8 Kama|Reclaimer Teach's Special|Aegis Reclaimer Teach's Special
aegs_sabre_firebird_collector_milt 0.9 VK-00|Sabre Firebird Wikelo War Special|Aegis Sabre Firebird Wikelo War Special
aegs_sabre_peregrine_collector_competition 0.9 FoxFire|Sabre Peregrine Wikelo Speedy Special|Aegis Sabre Peregrine Wikelo Speedy Special
aegs_tiburon_collector_military 19 Balandin|Tiburon Wikelo War Special|Aegis Tiburon Wikelo War Special
anvl_asgard_collector_military 7.7 Yeager|Asgard Wikelo War Special|Anvil Asgard Wikelo War Special
anvl_hornet_f7_mk2_collector_mod 0.9 VK-00|F7 Hornet Mk Wikelo|Anvil F7 Hornet Mk Wikelo
anvl_hornet_f7cm_mk2_heartseeker 0.9 Eos|F7C-M Hornet Heartseeker Mk II|Anvil F7C-M Hornet Heartseeker Mk II
anvl_lightning_f8c_collector_stealth 0.9 Colossus|F8C Lightning Wikelo Sneak Special|Anvil F8C Lightning Wikelo Sneak Special
anvl_lightning_f8c_collector_military 0.9 Colossus|F8C Lightning Wikelo War Special|Anvil F8C Lightning Wikelo War Special
anvl_terrapin_medic_collector_medic 1.4 Hyperion|Terrapin Medic Wikelo Savior Special|Anvil Terrapin Medic Wikelo Savior Special
anvl_valkyrie_citizencon 7.7 Odyssey|Valkyrie Liberator|Anvil Valkyrie Liberator
argo_mole_btala 6.4 Huracan|MOLE Alliance|ARGO MOLE Alliance
argo_mole_teach 6.4 Huracan|MOLE Teach's Special|Argo MOLE Teach's Special
argo_raft_collector_indust 7.2 Huracan|RAFT Wikelo Work Special|Argo RAFT Wikelo Work Special
cnou_mustang_alpha_citizencon2018 0.6 Rush|Mustang CitizenCon 2948 Edition|C.O. Mustang CitizenCon 2948 Edition
cnou_nomad_teach 1.0 Expedition|Nomad Teach's Special|C.O. Nomad Teach's Special
drak_corsair_exec_military 8.1 Huracan|Corsair PYAM Exec|Corsair PYAM Exec
drak_corsair_exec_stealthindustrial 8.1 Huracan|Corsair PYAM Exec|Corsair PYAM Exec
crus_starlifter_a2_collector_military 20.9 Balandin|A2 Hercules Starlifter Wikelo War Special|Crusader A2 Hercules Starlifter Wikelo War Special
crus_starfighter_inferno_collector_military 5.9 Yeager|Ares Star Fighter Inferno Wikelo War Special|Crusader Ares Star Fighter Inferno Wikelo War Special
crus_starfighter_ion_collector_stealth 5.9 Bolt|Ares Star Fighter Ion Wikelo Sneak Special|Crusader Ares Star Fighter Ion Wikelo Sneak Special
crus_spirit_c1_civilian 5.9 Hemera|C1 Spirit Wikelo Special|Crusader C1 Spirit Wikelo Special
crus_intrepid_collector_indust 0.9 Atlas|Intrepid Wikelo Work Special|Crusader Intrepid Wikelo Work Special
drak_cutlass_black_exec_military 4.6 Huracan|Cutlass Black PYAM Exec|Cutlass Black PYAM Exec
drak_cutlass_black_exec_stealth 4.6 Odyssey|Cutlass Black PYAM Exec|Cutlass Black PYAM Exec
drak_caterpillar_pirate 18.8 Pontes|Caterpillar Pirate|Drake Caterpillar Pirate
drak_clipper_collector_military 1.0 Siren|Clipper Wikelo War Special|Drake Clipper Wikelo War Special
drak_golem_btala 1.0 Colossus|Golem Alliance|Drake Golem Alliance
drak_golem_teach 1.0 Atlas|Golem Teach's Special|Drake Golem Teach's Special
drak_golem_collector_indust 1.0 Goliath|Golem Wikelo Work Special|Drake Golem Wikelo Work Special
drak_ironclad_assault_collector_military 20.9 Balandin|Ironclad Assault Wikelo War Special|Drake Ironclad Assault Wikelo War Special
drak_ironclad_collector_industrial 20.9 Agni|Ironclad Wikelo Work Special|Drake Ironclad Wikelo Work Special
drak_pitbull_collector_stealth 0 -|Pitbull Wikelo Sneak Special|Drake Pitbull Wikelo Sneak Special
drak_vulture_teach 0.9 Goliath|Vulture Teach's Special|Drake Vulture Teach's Special
espr_prowler_utility_collector_indust 7.5 Huracan|Prowler Utility Wikelo Work Special|Esperia Prowler Utility Wikelo Work Special
anvl_lightning_f8c_exec_military 0.9 Colossus|F8C Lightning PYAM Exec|F8C Lightning PYAM Exec
anvl_lightning_f8c_exec_stealth 0.9 Colossus|F8C Lightning PYAM Exec|F8C Lightning PYAM Exec
anvl_hornet_f7a_mk2_exec_military 0.9 Colossus|Hornet F7A Mk II PYAM Exec|Hornet F7A Mk II PYAM Exec
anvl_hornet_f7a_mk2_exec_stealth 0.9 Colossus|Hornet F7A Mk II PYAM Exec|Hornet F7A Mk II PYAM Exec
krig_l21_wolf_collector_stealth 0.6 Zephyr|L-21 Wolf Wikelo Sneak Special|Kruger L-21 Wolf Wikelo Sneak Special
krig_l21_wolf_collector_military 0.6 VK-00|L-21 Wolf Wikelo War Special|Kruger L-21 Wolf Wikelo War Special
krig_l22_alphawolf_collector_military 0.6 VK-00|L-22 Alpha Wolf Wikelo War Special|Kruger L-22 Alpha Wolf Wikelo War Special
krig_p72_archimedes_emerald 0 -|P-72 Archimedes Emerald|Kruger P-72 Archimedes Emerald
mrai_guardian_mx_collector_military 4.6 XL-1|Guardian MX Wikelo War Special|Mirai Guardian MX Wikelo War Special
mrai_guardian_qi_collector_indust 4.6 SunFire|Guardian QI Wikelo Special|Mirai Guardian QI Wikelo Special
mrai_guardian_military 4.6 VK-00|Guardian Wikelo War Special|Mirai Guardian Wikelo War Special
misc_fortune_teach 0.9 Goliath|Fortune Teach's Special|MISC Fortune Teach's Special
misc_fortune_collector_industrial 0.9 Atlas|Fortune Wikelo Special|MISC Fortune Wikelo Special
misc_prospector_btala 0.9 Colossus|Prospector Alliance|MISC Prospector Alliance
misc_prospector_collector_indust 0.9 Colossus|Prospector Wikelo Work Special|MISC Prospector Wikelo Work Special
misc_starfarer_teach 19.0 Kama|Starfarer Teach's Special|MISC Starfarer Teach's Special
misc_starlancer_max_collector_indust 8.6 Hemera|Starlancer MAX Wikelo Work Special|MISC Starlancer MAX Wikelo Work Special
misc_starlancer_tac_collector_military 8.6 Yeager|Starlancer TAC Wikelo War Special|MISC Starlancer TAC Wikelo War Special
misc_starlite_collector_industrial 1 Colossus|Starlite Wikelo Work Special|MISC Starlite Wikelo Work Special
orig_m80_collector_stealth 4.6 Bolt|M80 Wikelo Sneak Special|Origin M80 Wikelo Sneak Special
rsi_apollo_triage_collector_stealth 9.4 Bolt|Apollo Triage Wikelo Sneak Special|RSI Apollo Triage Wikelo Sneak Special
rsi_constellation_taurus_gs_military 7.7 XL-1|Constellation Mk IV Taurus Wikelo War Special|RSI Constellation Mk IV Taurus Wikelo War Special
rsi_meteor_collector_military 0.9 Siren|Meteor PYAM Exec|RSI Meteor PYAM Exec
rsi_meteor_collector_stealth 0.9 Zephyr|Meteor Wikelo Sneak Special|RSI Meteor Wikelo Sneak Special
rsi_polaris_collector_military 21.6 Erebos|Polaris Wikelo Special|RSI Polaris Wikelo Special
rsi_zeus_cl_collector_indust 6.4 Hemera|Zeus Mk II CL Wikelo Work Special|RSI Zeus Mk II CL Wikelo Work Special
rsi_zeus_es_collector_indust 6.7 Hemera|Zeus Mk II ES Wikelo Work Special|RSI Zeus Mk II ES Wikelo Work Special
gama_syulen_exec_military 0.9 Colossus|Syulen PYAM Exec|Syulen PYAM Exec
gama_syulen_exec_stealth 0.9 Colossus|Syulen PYAM Exec|Syulen PYAM Exec`.split('\n').map(row=>{
 const [columns,title,full]=row.split('|'),[code,tank,...drive]=columns.split(' ');
 return {code,tank:Number(tank),drive:drive.join(' '),title,full}
});
const fixture=ship=>({ship,source:'live',quantum:{remainingM:15e9},resources:{qf:92}});
const mx='mrai_guardian_mx_collector_military',title='Guardian MX Wikelo War Special';
for(const mobile of [false,true]){
 const label=mobile?'mobile':'desktop',project=mobile?gauges():x=>x;
 test(label+' | verify 66 edition IDs against independent tank and drive records',()=>{
  assert.equal(new Set(editions.map(e=>e.code)).size,66);
  let enabled=0;
  for(const {code,tank,drive,title,full} of editions){
   const ship={code,name:full},m=project(fixture(ship)),r={first:30e9,at:0};
   qt.update(m,r,5000);
   assert.deepEqual(m.ship,ship);
   if(!tank){
    assert.equal(r.forecast,null);assert.equal(r.profileEdge,null);assert.equal(r.phase,undefined);
    assert.equal(qt.estimate(project(fixture({name:title}))),null);continue
   }
   assert.equal(r.forecast?.name,drive,code);assert.equal(r.forecast.from,'stock');
   assert.ok(r.forecast.range>0&&r.forecast.burn>0&&r.profileEdge>0&&r.phase!=null,code);
   enabled++;
   for(const s of [{code},{code:('Vehicle_'+code).toUpperCase(),name:'本地化船名'},{name:code},{name:title},{name:full}]){
    const h=qt.lookup(project(fixture(s)));
    if(!s.code&&s.name==='Cutlass Black PYAM Exec'){assert.equal(h,null);continue}
    assert.equal(h?.[1],tank,s.name||code);assert.equal(qt.models[h[2]].name,drive);
    if(s.code)assert.equal(h[0],code)
   }
  }
  assert.equal(enabled,64);
 });
 test(label+' | Guardian MX special restores forecast and all three distance phases',()=>{
  const m=project(fixture({name:title,code:mx})),r={first:60e9,at:0};
  assert.equal(qt.estimate(m).name,'XL-1');
  assert.equal(qt.estimate(m).burn,null);
  for(const [progress,phase] of [[.01,0],[.5,1],[.99,2]]){
   m.quantum.remainingM=r.first*(1-progress);
   qt.update(m,r,1e5*progress);
   assert.equal(r.phase,phase);assert.ok(Math.abs(r.profileEdge-.057027285)<1e-6);
   assert.ok(Math.abs(r.forecast.arrival-(92-(1-progress)*60*.021*100/4.6))<1e-8)
  }
  m.resources.qf=null;qt.update(m,r,1e5);
  assert.equal(r.forecast,null);assert.equal(r.phase,2);assert.ok(r.profileEdge>0);
  assert.equal(m.ship.name,title)
 });
}
test('exact titles refine only the parent class and do not strip unknown suffixes',()=>{
 const name=s=>qt.estimate(fixture(s))?.name;
 assert.equal(name({code:'MRAI_Guardian_MX',name:title}),'XL-1');
 assert.equal(name({code:'AEGS_Gladius',name:title}),'Beacon');
 assert.equal(name({code:'MRAI_Guardian_MX_Other',name:title+' copy'}),undefined);
 assert.equal(name({code:'ORIG_m80'}),'Torrent');
 assert.equal(name({code:'MRAI_Guardian_MX'}),'Crossfield');
 assert.equal(name({code:'MRAI_Guardian_Military'}),'VK-00');
 assert.equal(name({code:'MRAI_Guardian_QI_Collector_Indust'}),'SunFire');
 assert.equal(name({code:'DRAK_Cutlass_Black_Exec_Military',name:'Cutlass Black PYAM Exec'}),'Huracan');
 assert.equal(name({code:'DRAK_Cutlass_Black_Exec_Stealth',name:'Cutlass Black PYAM Exec'}),'Odyssey')
});
test('a learned replacement survives reload only for its own variant, never for names shared by two variants',()=>{
 const mem=new Map(),api=()=>{
  const localStorage={getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)};
  return vm.runInNewContext(fs.readFileSync(path.join(app,'src/renderer/v5/director.js'),'utf8')+';QTDrive',{window:{localStorage}})
 };
 function fly(q,ship){
  const model=q.models.find(m=>m.name==='Torrent'),m=fixture(ship);
  const r={first:6e10,at:0,launched:true},duration=2*model.seconds(r.first/2);
  for(let i=1;i<=40;i++){
   const t=i*1.04;let lo=0,hi=r.first/2;
   for(let j=0;j<42;j++){
    const mid=(lo+hi)/2;if(model.seconds(mid)<t)lo=mid;else hi=mid
   }
   m.quantum.remainingM=r.first-hi;m.quantum.etaSeconds=duration-t;
   q.update(m,r,t*1000)
  }
  assert.equal(r.fit.lock?.name,'Torrent');assert.equal(r.forecast.from,'matched');
 }
 fly(api(),{name:title,code:mx});
 fly(api(),{name:'Corsair PYAM Exec'});
 assert.deepEqual([...mem.entries()],[['meridian.qt.v1.'+mx,'Torrent']]);
 const q=api(),f=q.estimate(fixture({name:title}));
 assert.equal(f.from,'history');assert.equal(f.name,'Torrent');
 assert.equal(q.estimate(fixture({name:'Guardian MX'})).name,'Crossfield');
 assert.equal(q.estimate(fixture({code:'drak_corsair_exec_military'})).name,'Huracan');
 assert.equal(q.estimate(fixture({code:'drak_corsair_exec_stealthindustrial'})).name,'Huracan')
});
