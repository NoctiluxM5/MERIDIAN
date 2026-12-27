'use strict';
// Class, display label and size only. WeaponGun/Gun, 5.0.205.51942.
// https://github.com/voidput/sc-gamedata-dumps/blob/15f81b2634bdf4fd569d350606f4dbe0f7654110/data/game-weapons.json
// Identify the complete class before resolving display aliases.
const WeaponNames=(()=>{
 const entries=[
  ["AMRS_AAgun_CC_S3", "PyroBurst Scattergun", 3],
  ["AMRS_LaserCannon_S1", "Omnisky III Cannon", 1],
  ["AMRS_LaserCannon_S2", "Omnisky VI Cannon", 2],
  ["AMRS_LaserCannon_S3", "Omnisky IX Cannon", 3],
  ["AMRS_LaserCannon_S4", "Omnisky XII Cannon", 4],
  ["AMRS_LaserCannon_S5", "Omnisky XV Cannon", 5],
  ["AMRS_LaserCannon_S6", "Omnisky XVIII Cannon", 6],
  ["AMRS_LaserCannon_S6_Turret", "Omnisky XVIII Cannon", 6],
  ["AMRS_LaserCannon_S8_Turret", "Omnisky XVIII Cannon", 6],
  ["AMRS_ScatterGun_S3", "PyroBurst Scattergun", 3],
  ["ANVL_BallisticGatling_Bespoke", "Revenant Gatling", 3],
  ["APAR_BallisticGatling_S4", "Revenant Gatling", 4],
  ["APAR_BallisticGatling_S4_LowPoly", "Revenant Gatling", 4],
  ["APAR_BallisticGatling_S6", "Draugar Gatling", 6],
  ["APAR_BallisticScatterGun_S1", "Havoc Scattergun", 1],
  ["APAR_BallisticScatterGun_S1_Shark", "Havoc Scattergun Sharkmouth Edition", 1],
  ["APAR_BallisticScatterGun_S2", "Hellion Scattergun", 2],
  ["APAR_BallisticScatterGun_S2_Shark", "Hellion Scattergun Sharkmouth Edition", 2],
  ["APAR_BallisticScatterGun_S3", "Predator Scattergun", 3],
  ["APAR_BallisticScatterGun_S3_Shark", "Predator Scattergun Sharkmouth Edition", 3],
  ["APAR_BallisticScatterGun_S6", "", 1],
  ["APAR_MassDriver_S2", "Strife Mass Driver Cannon", 2],
  ["ASAD_DistortionRepeater_S1", "DR Model-XJ1 Repeater", 1],
  ["ASAD_DistortionRepeater_S2", "DR Model-XJ2 Repeater", 2],
  ["ASAD_DistortionRepeater_S3", "DR Model-XJ3 Repeater", 3],
  ["BANU_EnergyRepeater_S2", "CF-227 Badger Repeater", 2],
  ["BANU_TachyonCannon_S1", "Singe Cannon (S1)", 1],
  ["BANU_TachyonCannon_S2", "Singe Cannon (S2)", 2],
  ["BANU_TachyonCannon_S3", "Singe Cannon (S3)", 3],
  ["BEHR_BallisticCannon_S4", "C-788 Cannon", 4],
  ["BEHR_BallisticCannon_S7_Idris", "Conqueror-7", 7],
  ["BEHR_BallisticCannon_S7_Tiburon", "C-07T Cannon", 7],
  ["BEHR_BallisticCannon_VNG_S2", "CVSA Cannon", 2],
  ["BEHR_BallisticGatling_Hornet_Bespoke", "TMSB-5 Gatling", 4],
  ["BEHR_BallisticGatling_PDC_S1", "MRX \"Torrent\"", 1],
  ["BEHR_BallisticGatling_S4", "AD4B Ballistic Gatling", 4],
  ["BEHR_BallisticGatling_S5", "AD5B Ballistic Gatling", 5],
  ["BEHR_BallisticGatling_S6", "AD6B Ballistic Gatling", 6],
  ["BEHR_BallisticGatling_S7", "SF7B Gatling", 7],
  ["BEHR_BallisticGatling_S7_Collector", "SF7B Gatling", 7],
  ["BEHR_BallisticRepeater_S1", "SW16BR1 “Buzzsaw” Repeater", 1],
  ["BEHR_BallisticRepeater_S2", "SW16BR2 “Sawbuck” Repeater", 2],
  ["BEHR_BallisticRepeater_S3", "SW16BR3 “Shredder” Repeater", 3],
  ["BEHR_BallisticRepeater_VNG_S2", "BRVS Repeater", 2],
  ["BEHR_DistortionCannon_VNG_S2", "EVSD Cannon", 2],
  ["BEHR_DistortionRepeater_VNG_S2", "ATVS Repeater", 2],
  ["BEHR_JavelinBallisticCannon_S7", "M9A Cannon", 7],
  ["BEHR_JavelinBallisticCannon_S7_Dummy", "M9A Cannon", 7],
  ["BEHR_JavelinBallisticCannon_S7_LowPoly", "M9A Cannon", 7],
  ["BEHR_LaserCannon_S1", "M3A Cannon", 1],
  ["BEHR_LaserCannon_S1_CleanAir", "M3A Cannon Defense Division", 1],
  ["BEHR_LaserCannon_S1_mr02", "M3A Cannon Raider Camo", 1],
  ["BEHR_LaserCannon_S2", "M4A Cannon", 2],
  ["BEHR_LaserCannon_S2_CleanAir", "M4A Cannon Defense Division", 2],
  ["BEHR_LaserCannon_S2_mr02", "M4A Cannon Raider Camo", 2],
  ["BEHR_LaserCannon_S3", "M5A Cannon", 3],
  ["BEHR_LaserCannon_S3_CleanAir", "M5A Cannon Defense Division", 3],
  ["BEHR_LaserCannon_S3_mr02", "M5A Cannon Raider Camo", 3],
  ["BEHR_LaserCannon_S4", "M6A Cannon", 4],
  ["BEHR_LaserCannon_S5", "M7A Cannon", 5],
  ["BEHR_LaserCannon_S6", "M8A Cannon", 6],
  ["BEHR_LaserCannon_S6_SecurityNetwork", "M8A Cannon", 6],
  ["BEHR_LaserCannon_S6_Turret", "M8A Cannon", 6],
  ["BEHR_LaserCannon_S7", "M9A Cannon", 7],
  ["BEHR_LaserCannon_S7_Idris_M", "M9A Cannon", 7],
  ["BEHR_LaserCannon_S7_Idris_M_Dummy", "M9A Cannon", 7],
  ["BEHR_LaserCannon_S7_LowPoly", "M9A Cannon", 7],
  ["BEHR_LaserCannon_S7_Turret", "M9A Cannon", 7],
  ["BEHR_LaserCannon_S8", "M9A Cannon", 8],
  ["BEHR_LaserCannon_S9", "M9A Cannon", 9],
  ["BEHR_LaserCannon_S9_LowPoly", "M9A Cannon", 9],
  ["BEHR_LaserCannon_SF7E_S7", "SF7E Cannon", 7],
  ["BEHR_LaserCannon_SF7E_S7_Collector", "SF7E Cannon", 7],
  ["BEHR_LaserCannon_VNG_S2", "MVSA Cannon", 2],
  ["BEHR_LaserRepeater_PDC_S1", "M2C \"Swarm\"", 1],
  ["BEHR_LaserRepeater_S10", "GVSR Repeater", 10],
  ["BEHR_LaserRepeater_S10_SecurityNetwork", "GVSR Repeater", 10],
  ["BEHR_LaserRepeater_S10_SecurityNetwork_Weak", "GVSR Repeater", 10],
  ["BEHR_LaserRepeater_VNG_S2", "GVSR Repeater", 2],
  ["BEHR_MassDriver_S12", "M9A Cannon", 12],
  ["BEHR_Nova_BallisticGatling_S5", "NV57 Ballistic Gatling", 5],
  ["BRRA_LaserCannon_AP_AutomatedTurret", "", 1],
  ["Bengal_BallisticCannon_S7", "Tarantula GT-870 Mark 3 Cannon", 7],
  ["Bengal_BallisticCannon_S8", "Tarantula GT-870 Mark 3 Cannon", 8],
  ["Bengal_BallisticGatling_S6", "Revenant Gatling", 6],
  ["Bengal_Turret_BallisticCannon_S8", "Slayer Cannon", 5],
  ["ESPR_BallisticCannon_S1", "Deadbolt I Cannon", 1],
  ["ESPR_BallisticCannon_S2", "Deadbolt II Cannon", 2],
  ["ESPR_BallisticCannon_S3", "Deadbolt III Cannon", 3],
  ["ESPR_BallisticCannon_S4", "Deadbolt IV Cannon", 4],
  ["ESPR_BallisticCannon_S5", "Deadbolt V Cannon", 5],
  ["ESPR_BallisticCannon_S6", "Deadbolt VI Cannon", 6],
  ["ESPR_LaserCannon_S1", "Lightstrike I Cannon", 1],
  ["ESPR_LaserCannon_S2", "Lightstrike II Cannon", 2],
  ["ESPR_LaserCannon_S3", "Lightstrike III Cannon", 3],
  ["ESPR_LaserCannon_S4", "Lightstrike IV Cannon", 4],
  ["ESPR_LaserCannon_S5", "Lightstrike V Cannon", 5],
  ["ESPR_LaserCannon_S6", "Lightstrike VI Cannon", 6],
  ["GATS_BallisticCannon_S1", "Tarantula GT-870 Mark 1 Cannon", 1],
  ["GATS_BallisticCannon_S2", "Tarantula GT-870 Mark 2 Cannon", 2],
  ["GATS_BallisticCannon_S3", "Tarantula GT-870 Mark 3 Cannon", 3],
  ["GATS_BallisticGatling_S1", "YellowJacket GT-210 Gatling", 1],
  ["GATS_BallisticGatling_S2", "Scorpion GT-215 Gatling", 2],
  ["GATS_BallisticGatling_S3", "Mantis GT-220 Gatling", 3],
  ["GLSN_BallisticGatling_S2", "Deathroll S2 Gatling", 2],
  ["GLSN_BallisticGatling_S4", "Breakneck S4 Gatling", 4],
  ["GLSN_LaserRepeater_S2", "Snapper S2 Repeater", 2],
  ["GLSN_LaserRepeater_S3", "Tormenter S3 Repeater", 3],
  ["HRST_LaserBeam_Bespoke", "Exodus-10 Laser Beam", 10],
  ["HRST_LaserBeam_Tiburon", "Supremacy-10T Laser Beam", 10],
  ["HRST_LaserRepeater_S1", "Attrition-1 Repeater", 1],
  ["HRST_LaserRepeater_S1_Turret", "Attrition-1 Repeater", 1],
  ["HRST_LaserRepeater_S2", "Attrition-2 Repeater", 2],
  ["HRST_LaserRepeater_S3", "Attrition-3 Repeater", 3],
  ["HRST_LaserRepeater_S3_Turret", "Attrition-3 Repeater", 3],
  ["HRST_LaserRepeater_S4", "Attrition-4 Repeater", 4],
  ["HRST_LaserRepeater_S4_Turret", "Attrition-4 Repeater", 4],
  ["HRST_LaserRepeater_S5", "Attrition-5 Repeater", 5],
  ["HRST_LaserRepeater_S6", "Attrition-6 Repeater", 6],
  ["HRST_LaserScatterGun_S1", "Dominance-1 Scattergun", 1],
  ["HRST_LaserScatterGun_S2", "Dominance-2 Scattergun", 2],
  ["HRST_LaserScatterGun_S3", "Dominance-3 Scattergun", 3],
  ["HRST_Nova_BallisticCannon_S5", "Slayer Cannon", 5],
  ["HRST_Storm_LaserRepeater_S3", "Reign-3 Repeater", 3],
  ["JOKR_DistortionCannon_S1", "Suckerpunch Cannon", 1],
  ["JOKR_DistortionCannon_S2", "Suckerpunch-L Cannon", 2],
  ["JOKR_DistortionCannon_S3", "Suckerpunch-XL Cannon", 3],
  ["KBAR_BallisticCannon_S1", "9-Series Longsword Cannon", 1],
  ["KBAR_BallisticCannon_S2", "10-Series Greatsword Cannon", 2],
  ["KBAR_BallisticCannon_S3", "11-Series Broadsword Cannon", 3],
  ["KLWE_LaserRepeater_PDC_S2", "CF-227 Badger Repeater", 2],
  ["KLWE_LaserRepeater_S1", "CF-117 Bulldog Repeater", 1],
  ["KLWE_LaserRepeater_S1_ATLS", "CF-117 Bulldog Repeater", 1],
  ["KLWE_LaserRepeater_S1_ATLS_NTLS", "CF-999 \"Akuma\" Repeater", 1],
  ["KLWE_LaserRepeater_S1_mr01", "CF-117 Bulldog \"Hazard-Zone\" Repeater", 1],
  ["KLWE_LaserRepeater_S2", "CF-227 Badger Repeater", 2],
  ["KLWE_LaserRepeater_S2_mr01", "CF-227 Badger \"Hazard-Zone\" Repeater", 2],
  ["KLWE_LaserRepeater_S3", "CF-337 Panther Repeater", 3],
  ["KLWE_LaserRepeater_S3_mr01", "CF-337 Panther \"Hazard-Zone\" Repeater", 3],
  ["KLWE_LaserRepeater_S4", "CF-447 Rhino Repeater", 4],
  ["KLWE_LaserRepeater_S4_LowPoly", "CF-447 Rhino Repeater", 4],
  ["KLWE_LaserRepeater_S5", "CF-557 Galdereen Repeater", 5],
  ["KLWE_LaserRepeater_S5_Idris_M", "CF-557 Galdereen Repeater", 5],
  ["KLWE_LaserRepeater_S5_LowPoly", "CF-557 Galdereen Repeater", 5],
  ["KLWE_LaserRepeater_S5_Turret", "CF-557 Galdereen Repeater", 5],
  ["KLWE_LaserRepeater_S6", "CF-667 Mammoth Repeater", 6],
  ["KLWE_LaserRepeater_S6_LowPoly", "CF-667 Mammoth Repeater", 6],
  ["KLWE_MassDriver_S1", "Sledge I Mass Driver Cannon", 1],
  ["KLWE_MassDriver_S10", "Destroyer Mass Driver Cannon", 10],
  ["KLWE_MassDriver_S10_LowPoly", "Destroyer Mass Driver Cannon", 10],
  ["KLWE_MassDriver_S2", "Sledge II Mass Driver Cannon", 2],
  ["KLWE_MassDriver_S3", "Sledge III Mass Driver Cannon", 3],
  ["KRIG_BallisticGatling_S2", "Tigerstrike T-19P", 2],
  ["KRIG_LaserCannon_S3", "Quarreler Cannon", 3],
  ["KRIG_LaserRepeater_Bespoke_S2", "Whiptail STR-E2 Repeater", 2],
  ["KRON_LaserCannon_S1", "FL-11 Cannon", 1],
  ["KRON_LaserCannon_S2", "FL-22 Cannon", 2],
  ["KRON_LaserCannon_S3", "FL-33 Cannon", 3],
  ["Krig_BallisticGatling_Bespoke_S4", "Relentless L-21 Gatling", 4],
  ["Krig_LaserRepeater_Bespoke_S4", "Axiom L-22 Repeater", 4],
  ["MXOX_NeutronCannon_S1", "NN-13 Cannon", 1],
  ["MXOX_NeutronCannon_S2", "NN-14 Cannon", 2],
  ["MXOX_NeutronCannon_S3", "NN-15 Cannon", 3],
  ["MXOX_NeutronRepeater_S1", "NDB-26 Repeater", 1],
  ["MXOX_NeutronRepeater_S2", "NDB-28 Repeater", 2],
  ["MXOX_NeutronRepeater_S3", "NDB-30 Repeater", 3],
  ["NONE_LaserRepeater_S1", "Ardor-1 Salvaged Repeater", 1],
  ["NONE_LaserRepeater_S2", "Ardor-2 Salvaged Repeater", 2],
  ["NONE_LaserRepeater_S3", "Ardor-3 Salvaged Repeater", 3],
  ["PRAR_DistortionScatterGun_S4", "Salvation Distortion Scattergun", 4],
  ["PRAR_DistortionScatterGun_S5", "Absolution Distortion Scattergun", 5],
  ["PRAR_DistortionScatterGun_S6", "Condemnation Distortion Scattergun", 6],
  ["RSI_BallisticCannon_S5_Meteor_Bespoke", "Leonids Cannon", 5],
  ["RSI_Bespoke_BallisticCannon_A", "Maris Cannon", 6],
  ["RSI_Meteor_LaserRepeater_S5", "Echion Repeater", 5],
  ["RSI_Perseus_BallisticCannon_B_S8", "RSI Medusa Cannon", 8],
  ["TOAG_LaserGatling_S2", "Thlilye Laser Gatling", 2],
  ["TOAG_LaserRepeater_S3", "Yeng’tu Repeater", 3],
  ["VNCL_Gen2_LaserBeam_S9", "Vanduul Mauler 'IGNITER' Beam", 9],
  ["VNCL_Gen2_LaserCannon_S1", "", 1],
  ["VNCL_Gen2_LaserRepeater_S6", "Vanduul Mauler 'STRIKER' Repeater", 6],
  ["VNCL_Gen2_PlasmaCannon_S2", "", 1],
  ["VNCL_Gen2_PlasmaCannon_S4", "", 1],
  ["VNCL_Gen2_PlasmaCannon_S5", "'WRATH' Cannon", 5],
  ["VNCL_Gen2_PlasmaCannon_S8", "Vanduul Mauler 'RAGE' Cannon", 8],
  ["VNCL_Gen2_TachyonBeam_S10", "Vanduul Mauler 'ANNIHILATOR' Cannon", 10],
  ["VNCL_Gen2_TachyonCannon_S7", "Vanduul Mauler 'ERADICATOR' Cannon", 7],
  ["VNCL_LaserCannon_S1", "'WEAK' Repeater", 1],
  ["VNCL_LaserCannon_S2", "'WASP' Repeater", 2],
  ["VNCL_NeutronCannon_S5", "'WAR' Cannon", 5],
  ["VNCL_PlasmaCannon_S2", "'WHIP' Cannon", 2],
  ["VNCL_PlasmaCannon_S3", "'WARLORD' Cannon", 3],
  ["VNCL_PlasmaCannon_S5", "'WRATH' Cannon", 5],
  ["Vanduul_LaserBeam_S12_TSG", "Exodus-10 Laser Beam", 10]
 ];
 const classes=new Map(),labels=new Map();
 for(const [key,name,size] of entries){
  classes.set(key.toLowerCase(),{key,name:name||'WEAPON  /  S'+size,size})
 }
 // A shared product name alone is insufficient (e.g. several sizes of M9A).
 // Fold only verified mount/render aliases with a matching base class.
 for(const [id,entry] of classes){
  const base=id.replace(/_(?:turret|lowpoly|idris_m)$/,'').replace('_pdc_s','_s');
  const candidate=classes.get(base);
  if(base!==id&&candidate&&candidate.name===entry.name&&candidate.size===entry.size)
   classes.set(id,candidate)
 }
 for(const entry of classes.values()){
  if(entry.name.startsWith('WEAPON  /'))continue;
  const label=entry.name.toLowerCase();
  if(!labels.has(label))labels.set(label,entry);
  else if(labels.get(label)!==entry)labels.set(label,null)
 }
 function resolve(name){
  const raw=String(name||'').trim().replace(/\s+/g,' '),id=raw.toLowerCase();
  const key=id.replace(/^entityclassdefinition\./,''),stem=key.replace(/_[0-9]{8,}$/, '');
  const known=classes.get(key)||classes.get(stem)||labels.get(id)||
    (/^cf-\d+ .+ laser repeater$/.test(id)&&labels.get(id.replace(/ laser repeater$/,' repeater')));
  if(known)return known;
  // Preserve actual display strings. Never paint an unknown class path, instance
  // number or localization key, and never infer a model from the ship.
  const internal=!id||id==='unnamed weapon'||id!==key||/[_@/\\:$]|\d{8,}|^[a-f0-9]{8}-[a-f0-9-]{27,}$/i.test(raw);
  if(!internal)return {key:'label|'+id,name:raw};
  const token=stem.match(/(?:^|_)s([1-9]\d?)(?:_|$)/);
  const size=token?Number(token[1]):undefined;
  // An instance suffix only identifies duplicates of a structured class. Do
  // not merge unrelated identifiers just because the fallback looks alike.
  const identity=/^[a-z][a-z0-9]*_[a-z][a-z0-9_]*$/.test(stem)?stem:key;
  return {key:'unknown|'+identity,name:size?'WEAPON  /  S'+size:'UNKNOWN WEAPON',size}
 }
 function group(bank){
  const rows=new Map();
  for(const w of bank||[]){
   const entry=resolve(w.name);
   if(!rows.has(entry.key))rows.set(entry.key,{...entry,count:0});
   rows.get(entry.key).count++
  }
  const result=[...rows.values()];
  return result.map(row=>row.size&&result.some(other=>other.name===row.name&&other.size!==row.size)?
    {...row,name:row.name+' / S'+row.size}:row)
 }
 return {resolve,group};
})();
if(typeof module!=='undefined')module.exports=WeaponNames;
