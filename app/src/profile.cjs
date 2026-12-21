'use strict';
const path=require('node:path'),fs=require('node:fs');
// Prefer this edition's own directory. An existing cockpit keeps its profile in place.
// No profile copies, destructive migration or passphrase decryption on a path probe.
function profileLocation(appData,exists=fs.existsSync){
 const fresh=path.join(appData,'MERIDIAN Flight Instruments');
 const previous=path.join(appData,'StarDeck Signal v3 Portable');
 return !exists(fresh)&&exists(previous)?previous:fresh
}
module.exports={profileLocation};
