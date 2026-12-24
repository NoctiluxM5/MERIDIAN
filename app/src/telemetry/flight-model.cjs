'use strict';

/**
 * Star Citizen local telemetry client + mapping into the renderer's model.
 *
 * The game exposes sc.game.telemetry.v1.GameTelemetryService on loopback
 * 127.0.0.1:2942.  Streams use the player's Comms passphrase as
 * `authorization: Bearer <passphrase>`.  We never log or return that value.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, Number.isFinite(Number(v)) ? Number(v) : lo));
const finite = v => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));
const pct = (current, max) => finite(current) && finite(max) && Number(max) > 0 ? clamp(Number(current) / Number(max) * 100, 0, 100) : undefined;
const gaugePct = g => g ? pct(g.current, g.max) : undefined;
const enumText = value => String(value ?? '').trim();
const hasEnum = (value, part) => enumText(value).toUpperCase().includes(part);

function compactNum(value) {
    if (!finite(value)) return '--';
    const n = Number(value);
    return n.toLocaleString('en-US', { minimumFractionDigits: Math.abs(n) < 10000 ? 1 : 0, maximumFractionDigits: Math.abs(n) < 10000 ? 1 : 0 });
}

function makerFor(manufacturer, shipName) {
    const hay = (String(manufacturer || '') + ' ' + String(shipName || '')).toLowerCase();
    const rules = [
        [/roberts|rsi\b|aurora|zeus|constellation|mantis|herald.*rsi|lynx|apollo|polaris|pexar?/, 'rsi'],
        [/anvil|hornet|gladiator|hurricane|valkyrie|terrapin|carrack|ballista|spartan|legionnaire|liberator|arrow|hawk|lightning/, 'anvl'],
        [/aegis|avenger|sabre|vanguard|retaliator|gladius|eclipse|reclaimer|redeemer|nautilus|vulcan|hammerhead|idris/, 'aegs'],
        [/drake|cutlass|caterpillar|buccaneer|herald|dragonfly|corsair|vulture|kraken|ironclad|mule/, 'drak'],
        [/origin|300i|315p|325a|350r|400i|600i|890 jump|m50|x1/, 'orig'],
        [/consolidated outland|mustang|nomad|pioneer/, 'cnou'],
        [/crusader|mercury|hercules|ares|spirit|genesis|starlifter/, 'crus'],
        [/misc|freelancer|prospector|hull [abcde]|reliant|razor|starfarer|odyssey|fortune|starlancer/, 'misc'],
        [/mirai|fury|guardian|pulse/, 'mrai'],
        [/banu|defender|merchantman/, 'banu'],
        [/esperia|prowler|blade|glaive|talon/, 'espr'],
        [/gatac|syulen|railenn?/, 'gama'],
        [/grey ?cat|ptv|dragonfly.*grey|mule.*grey/, 'grin'],
        [/kruger|p-72|kruger/, 'krig'],
        [/tumbril|cyclone|nova tank|ursa|ranger/, 'tmbl'],
        [/argo|mole|raft|srv|cargo.*argo/, 'argo'],
        [/aopoa|khartu|san'tok|nox/, 'xnaa']
    ];
    for (const [re, key] of rules) if (re.test(hay)) return key;
    return '';
}

function listSubdirs(dir) {
    try {
        return fs.readdirSync(dir, { withFileTypes: true })
            .filter(e => e.isDirectory())
            .map(e => path.join(dir, e.name));
    } catch { return []; }
}

function telemetryRoots(platform = process.platform, env = process.env, homeDir = os.homedir()) {
    const channels = ['LIVE', 'PTU', 'EPTU', 'HOTFIX', 'TECH-PREVIEW'];
    const roots = [];
    if (env.SC_TELEMETRY_PROFILE_ROOT) roots.push(env.SC_TELEMETRY_PROFILE_ROOT);
    if (platform === 'linux') {
        // Star Citizen runs inside a Wine or Proton prefix on Linux.
        const compat = base => listSubdirs(path.join(homeDir, base, 'steamapps', 'compatdata')).map(d => path.join(d, 'pfx'));
        const prefixes = [
            env.WINEPREFIX,
            env.STEAM_COMPAT_DATA_PATH && path.join(env.STEAM_COMPAT_DATA_PATH, 'pfx'),
            path.join(homeDir, 'Games', 'star-citizen'),
            path.join(homeDir, '.wine'),
            path.join(homeDir, 'Games', 'lutris', 'star-citizen'),
            path.join(homeDir, 'Games', 'star-citizen-lutris'),
            ...listSubdirs(path.join(homeDir, '.local', 'share', 'bottles', 'bottles')),
            ...compat('.local/share/Steam'),
            ...compat('.steam/steam'),
            ...compat('.var/app/com.valvesoftware.Steam/.local/share/Steam'),
            ...compat('.var/app/com.valvesoftware.Steam/data/Steam'),
        ].filter(Boolean);
        for (const prefix of new Set(prefixes)) {
            for (const channel of channels) {
                roots.push(path.join(prefix, 'drive_c', 'Program Files', 'Roberts Space Industries', 'StarCitizen', channel));
            }
        }
        return [...new Set(roots)];
    }
    const bases = [env.ProgramFiles, env['ProgramFiles(x86)'], 'C:/Program Files'].filter(Boolean);
    for (const base of new Set(bases)) {
        for (const channel of channels) {
            roots.push(path.join(base, 'Roberts Space Industries', 'StarCitizen', channel));
        }
    }
    return [...new Set(roots)];
}

function decodeXmlAttribute(value) {
    return String(value).replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (all, code) => {
        if (/^#x/i.test(code)) return String.fromCodePoint(parseInt(code.slice(2), 16));
        if (/^#\d+$/.test(code)) return String.fromCodePoint(parseInt(code.slice(1), 10));
        return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[code.toLowerCase()] ?? all;
    });
}

function passphraseInXml(xml) {
    const tags = xml.match(/<\s*Attr\b[^>]*>/gi) || [];
    for (const tag of tags) {
        const name = tag.match(/\bname\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
        if (!name) continue;
        if ((name[1] ?? name[2]) !== 'GameTelemetryPassphrase') continue;
        const value = tag.match(/\bvalue\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
        if (!value) return null;
        const decoded = decodeXmlAttribute(value[1] ?? value[2]).trim();
        if (!decoded) return null;
        if (decoded.length > 128 || /[^\x20-\x7E]/.test(decoded)) return null;
        return decoded;
    }
    return null;
}

/**
 * Mirrors StarDeck's own discovery: newest attributes.xml that contains
 * Attr.GameTelemetryPassphrase. Returns only provenance, never the secret.
 */
function discoverPassphrase(roots = telemetryRoots(), platform = process.platform) {
    let best = null;
    for (const root of roots) {
        let install;
        try { install = fs.statSync(root); } catch { continue; }
        if (!install.isDirectory()) continue;
        let clients = [];
        // Linux filesystems are case-sensitive and Wine may create either spelling.
        const clientNames = platform === 'linux' ? ['Client', 'client'] : ['Client'];
        for (const userDir of ['user', 'USER']) {
            for (const clientName of clientNames) {
                try {
                    const dir = path.join(root, userDir, clientName);
                    const entries = fs.readdirSync(dir, { withFileTypes: true });
                    clients.push(...entries.filter(e => e.isDirectory()).map(e => path.join(dir, e.name)));
                } catch { /* channel or profile folder not present */ }
            }
        }
        if (platform === 'linux') clients = [...new Set(clients)];
        for (const clientDir of clients) {
            const file = path.join(clientDir, 'Profiles', 'default', 'attributes.xml');
            let stat, xml;
            try { stat = fs.statSync(file); xml = fs.readFileSync(file, 'utf8'); } catch { continue; }
            const pass = passphraseInXml(xml);
            if (!pass) continue;
            if (!best || stat.mtimeMs > best.mtimeMs) {
                best = { pass, channel: path.basename(root), file, mtimeMs: stat.mtimeMs };
            }
        }
    }
    return best;
}

function enumShort(value, prefix) {
    return String(value ?? '').replace(prefix, '').trim();
}

function quantumState(value) {
    const s = enumShort(value, 'QUANTUM_TRAVEL_STATE_');
    for (const label of ['OFF', 'IDLE', 'ALIGNING', 'TRAVELING', 'COOLDOWN']) {
        if (s.includes(label)) return label;
    }
    return 'OFF';
}

function masterMode(value) {
    const s = enumShort(value, 'VEHICLE_MASTER_MODE_');
    if (s.includes('NAVIGATION')) return 'NAV';
    if (s.includes('STEALTH')) return 'STEALTH';
    if (s.includes('SCM')) return 'SCM';
    return 'SCM';
}

function majorAnnunciators(ann) {
    if (!ann) return { major: [], minor: [] };
    const names = { pwr: 'POWER', wpn: 'WEAPONS', thr: 'THRUSTERS', shld: 'SHIELDS', cool: 'COOLING', qdrv: 'QDRIVE', radr: 'SENSORS', prox: 'PROXIMITY', hit: 'IMPACT', misl: 'MISSILE' };
    const major = [], minor = [];
    for (const [key, label] of Object.entries(names)) {
        const value = String(ann[key] ?? '');
        if (value.includes('MAJOR')) major.push(label);
        else if (value.includes('MINOR')) minor.push(label);
    }
    return { major, minor };
}

function classifyAlert(state, defense) {
    const a = majorAnnunciators(state?.annunciators);
    const names = { PROXIMITY: 'PROXIMITY ALERT', MISSILE: 'MISSILE WARNING', IMPACT: 'HULL IMPACT', SHIELDS: 'SHIELD FAILURE', THRUSTERS: 'THRUSTER FAILURE', QDRIVE: 'QDRIVE FAULT', COOLING: 'COOLANT FAULT', WEAPONS: 'WEAPON FAULT', POWER: 'POWER FAULT', SENSORS: 'SENSOR FAULT' };
    // NAV mode deliberately powers down shield generators/emitters. A zero
    // shield level in that state is intent, not damage: suppress shield
    // warnings so the HUD does not get trapped on a false SHIELD OFFLINE page.
    if (defense.shieldPowered === false) {
        a.major = a.major.filter(n => n !== 'SHIELDS');
        a.minor = a.minor.filter(n => n !== 'SHIELDS');
    }
    if (a.major.length) {
        const priority = ['MISSILE', 'PROXIMITY', 'THRUSTERS', 'SHIELDS', 'IMPACT', 'QDRIVE', 'COOLING', 'POWER', 'WEAPONS', 'SENSORS'];
        const ordered = priority.filter(n => a.major.includes(n));
        return { level: 2, text: ordered.slice(0, 2).map(n => names[n] || n).join(' // ') };
    }
    if (defense.hull != null && defense.hull < 40 || defense.shieldPowered !== false && defense.shield != null && defense.shield < 25) {
        return { level: 2, text: defense.hull != null && defense.hull < 40 ? 'HULL CRITICAL' : 'SHIELD CRITICAL' };
    }
    if (a.minor.length) return { level: 1, text: a.minor.slice(0, 2).map(n => names[n] || n).join(' // ') };
    if (defense.hull != null && defense.hull < 70 || defense.shieldPowered !== false && defense.shield != null && defense.shield < 45) return { level: 1, text: 'DAMAGE ADVISORY' };
    return { level: 0, text: '' };
}

function buildLiveModel(raw, nowMs = Date.now()) {
    raw = raw || {};
    const v = raw.vehicle?.state;
    const flight = v?.flight;
    const inst = flight?.instruments;
    const settings = flight?.settings || {};
    const qraw = v?.quantumTravel;
    const qstate = quantumState(qraw?.state);
    const game = raw.game || {};
    const dbg = game.debug;
    const actor = raw.actor;
    const as = actor?.state;
    const vit = actor?.vitals;
    const env = actor?.environment;
    const powerKnown = !!v?.power;
    const shieldPowered = powerKnown ? (v.power.shieldGenerators !== false && v.power.shieldEmitters !== false) : undefined;
    const faceValues = v?.shields?.faces;
    const faces = Array.isArray(faceValues) && faceValues.every(n => finite(n) && n >= 0 && n <= 1)
        ? faceValues.map(n => Number(n) * 100) : [];
    const defense = {
        shield: v?.shields && finite(v.shields.level) ? clamp(Number(v.shields.level) * 100, 0, 100) : undefined,
        faces,
        hull: finite(v?.health) ? clamp(Number(v.health) * 100, 0, 100) : undefined,
        shieldPowered
    };
    const alert = classifyAlert(v, defense, shieldPowered);
    const loc = as?.location;
    const hierarchy = Array.isArray(loc?.hierarchy) ? loc.hierarchy.map(x => x?.displayName || x?.id || '').filter(Boolean) : [];
    const cap = (s, n) => String(s || '').toUpperCase().slice(0, n).trim();
    const qr = qraw ? {
        state: qstate,
        spool: finite(qraw.spoolRatio) ? clamp(Number(qraw.spoolRatio)) : 0,
        calibration: finite(qraw.calibrationRatio) ? clamp(Number(qraw.calibrationRatio)) : 0,
        dest: qraw.destination?.displayName || qraw.destination?.id || undefined,
        destSub: qraw.destination ? 'QUANTUM TARGET' : '',
        etaSeconds: finite(qraw.etaSeconds) ? Math.max(0, Number(qraw.etaSeconds)) : null,
        remainingM: finite(qraw.remainingDistanceM) ? Number(qraw.remainingDistanceM) : null,
        travelProgress: undefined,
        fuel: finite(inst?.quantumFuel) && inst.quantumFuel >= 0 && inst.quantumFuel <= 1 ? Number(inst.quantumFuel) * 100 : undefined
    } : { state: 'OFF', spool: 0, calibration: 0, dest: undefined, destSub: '', etaSeconds: null, remainingM: null, travelProgress: undefined, fuel: undefined };
    const type = enumShort(v?.type, 'VEHICLE_TYPE_');
    const shipName = v?.name || (hierarchy.length ? 'NO VEHICLE // ON FOOT' : 'NO VESSEL LINK');
    const manufacturer = v?.manufacturer || 'STAR CITIZEN TELEMETRY';
    const className = v?.className || '';
    const typeLabel = type && !type.includes('UNSPECIFIED') ? type + '-CLASS' : (v ? 'VEHICLE' : 'CREW STATUS');
    const subtitleParts = [typeLabel, className, as?.playerName ? 'PILOT // ' + cap(as.playerName, 18) : 'LIVE TELEMETRY'];
    const ifcs = {
        coupled: !!settings.ifcsCoupled?.active,
        gSafe: !!settings.ifcsGSafe?.active,
        esp: !!settings.ifcsEsp?.active,
        cruise: !!settings.ifcsCruiseMode?.active,
        speedLimiter: !!settings.ifcsSpeedLimiter?.active,
        stability: !!settings.ifcsStability?.active,
        proximity: !!settings.ifcsProximityAssist?.active,
        gravityComp: !!settings.ifcsGravityCompensation?.active
    };
    const ifcsFlags = [
        { label: 'COUPLED', active: ifcs.coupled },
        { label: 'G-SAFE', active: ifcs.gSafe },
        { label: 'ESP', active: ifcs.esp },
        { label: 'CRUISE', active: ifcs.cruise }
    ];
    const systemDefs = [
        ['powerplants', 'powerplants', 'POWERPLANT'], ['engines', 'engines', 'ENGINES'], ['weapons', 'weapons', 'WEAPONS'],
        ['coolers', 'coolers', 'COOLERS'], ['life_support', 'lifeSupport', 'LIFE SUPPORT'], ['gravity_generators', 'gravityGenerators', 'GRAVITY GEN'],
        ['sensors', 'sensors', 'SENSORS'], ['shield_generators', 'shieldGenerators', 'SHIELD GEN'], ['shield_emitters', 'shieldEmitters', 'SHIELD EMIT']
    ];
    const systems = systemDefs.map(([key, rawKey, label]) => {
        if (!powerKnown) return { key, label, online: false, status: 'NO DATA', statusColor: '#628a9b' };
        const on = !!v.power[rawKey];
        return { key, label, online: on, status: on ? 'ONLINE' : 'OFFLINE', statusColor: on ? '#63ffb2' : '#ff9560' };
    });
    const rawWeapons = raw.weapons;
    const list = (rawWeapons?.weapons || []).map(w => ({
        name: w.name || 'UNNAMED WEAPON', powered: !!w.isPowered, ready: !!w.readyToFire, preset: !!w.containedInPreset
    }));
    const countermeasures = (rawWeapons?.countermeasures || []).map(cm => ({
        type: hasEnum(cm.type, 'DECOY') ? 'DECOY' : hasEnum(cm.type, 'NOISE') ? 'NOISE' : enumShort(cm.type, 'COUNTERMEASURE_TYPE_'),
        amount: finite(cm.amount) ? Number(cm.amount) : undefined
    }));
    const contractRaw = as?._contract || null;
    const contract = contractRaw ? {
        title: contractRaw.title || '',
        giver: contractRaw.giverName || '',
        objective: contractRaw.currentObjective?.text || '',
        completed: finite(contractRaw.objectivesCompleted) ? Number(contractRaw.objectivesCompleted) : undefined,
        total: finite(contractRaw.objectivesTotal) ? Number(contractRaw.objectivesTotal) : undefined,
        uec: finite(as?.uecBalance) ? Number(as.uecBalance) : undefined,
        crime: finite(as?.crimeStat) ? Number(as.crimeStat) : undefined,
        player: as?.playerName || ''
    } : { title: '', giver: '', objective: '', completed: undefined, total: undefined, uec: finite(as?.uecBalance) ? Number(as.uecBalance) : undefined, crime: finite(as?.crimeStat) ? Number(as.crimeStat) : undefined, player: as?.playerName || '' };
    const isLanded = !!flight?.state?.isLanded;
    let speed = finite(inst?.speed) ? Number(inst.speed) : undefined;
    // The telemetry service can report a small residual velocity while the
    // vehicle is resting on a surface. A landed craft is stationary by
    // definition, so display a true zero; in flight, snap sub-0.5 m/s noise to 0.
    if (speed !== undefined && (isLanded || Math.abs(speed) < 0.5)) speed = 0;
    const onFoot = String(as?.locomotion || '').toUpperCase().includes('ON_FOOT');
    const hitHot = hasEnum(v?.annunciators?.hit, 'MINOR') || hasEnum(v?.annunciators?.hit, 'MAJOR');
    const weaponHot = hasEnum(v?.annunciators?.wpn, 'MINOR') || hasEnum(v?.annunciators?.wpn, 'MAJOR');
    const flagInfo = {
        hasVehicle: !!v,
        landed: isLanded,
        shieldPowered,
        onFoot,
        inCombat: onFoot && (hitHot || weaponHot),
        spooled: v?.masterMode ? v.masterMode.spooled !== false : true,
        hitAt: hitHot ? nowMs : 0
    };
    return {
        source: 'live',
        timeSec: nowMs / 1000,
        timestamp: nowMs,
        alertLevel: alert.level,
        alertText: alert.text,
        flags: flagInfo,
        ship: {
            name: shipName,
            manufacturer: manufacturer,
            makerKey: makerFor(manufacturer, shipName),
            className: className,
            type: typeLabel,
            registry: as?.playerName ? 'PILOT // ' + cap(as.playerName, 14) : 'UEE // LIVE',
            subtitle: subtitleParts.filter(Boolean).join(' // '),
            masterMode: masterMode(v?.masterMode?.mode)
        },
        flight: {
            speedMps: speed,
            speedText: compactNum(speed),
            speedUnit: 'm/s',
            speedLabel: qstate === 'TRAVELING' ? 'QUANTUM VELOCITY' : qstate === 'ALIGNING' ? 'INERTIAL VELOCITY' : 'VECTOR VELOCITY',
            heading: finite(inst?.heading) ? Number(inst.heading) : 0,
            altitude: finite(inst?.altitude) ? Number(inst.altitude) : undefined,
            radarAltitude: finite(inst?.radarAltitude) ? Number(inst.radarAltitude) : undefined,
            vsi: finite(inst?.verticalSpeedIndicator) ? Number(inst.verticalSpeedIndicator) : undefined,
            atmosphere: finite(inst?.atmosphericDensity) ? Number(inst.atmosphericDensity) : undefined,
            gForce: finite(inst?.gMeter?.current) ? Number(inst.gMeter.current) : undefined,
            gPeak: finite(inst?.gMeter?.max) ? Number(inst.gMeter.max) : undefined,
            masterMode: masterMode(v?.masterMode?.mode),
            boost: {
                engaged: !!inst?.boost?.engaged,
                output: finite(inst?.boost?.output) ? Number(inst.boost.output) : 0,
                reserves: finite(inst?.boost?.reserves) ? Number(inst.boost.reserves) : 0,
                critical: !!inst?.boost?.critical
            },
            meter: {
                label: 'BOOST OUTPUT',
                ratio: finite(inst?.boost?.output) ? clamp(Number(inst.boost.output)) : 0,
                text: finite(inst?.boost?.output) ? Math.round(clamp(Number(inst.boost.output)) * 100) + '%' : '--'
            },
            ifcs,
            ifcsFlags
        },
        location: {
            hierarchy,
            jurisdiction: loc?.jurisdiction?.displayName || loc?.jurisdiction?.id || undefined,
            armistice: !!loc?.armisticeZone
        },
        quantum: qr,
        defense: { ...defense, regen: undefined, status: undefined },
        systems,
        resources: {
            h2: finite(inst?.hydrogenFuel) && inst.hydrogenFuel >= 0 && inst.hydrogenFuel <= 1 ? Number(inst.hydrogenFuel) * 100 : undefined,
            qf: finite(inst?.quantumFuel) && inst.quantumFuel >= 0 && inst.quantumFuel <= 1 ? Number(inst.quantumFuel) * 100 : undefined,
            boost: finite(inst?.boost?.reserves) && inst.boost.reserves >= 0 && inst.boost.reserves <= 1 ? Number(inst.boost.reserves) * 100 : undefined
        },
        weapons: {
            preset: rawWeapons?.presetName || '',
            groupIndex: finite(rawWeapons?.presetIndex) ? Number(rawWeapons.presetIndex) : undefined,
            list,
            countermeasures
        },
        vitals: {
            heartRate: finite(vit?.heartRate) ? Number(vit.heartRate) : undefined,
            health: gaugePct(vit?.health),
            oxygen: gaugePct(vit?.oxygen),
            hunger: gaugePct(vit?.hunger),
            thirst: gaugePct(vit?.thirst),
            bodyTemp: finite(vit?.bodyTemperature?.current) ? Number(vit.bodyTemperature.current) : undefined,
            gravity: finite(vit?.gravity) ? Number(vit.gravity) : undefined,
            pressure: finite(vit?.pressure) ? Number(vit.pressure) : undefined,
            envTemp: finite(env?.externalTemperature) ? Number(env.externalTemperature) : undefined,
            radiation: finite(env?.ambientRadiationRate) ? Number(env.ambientRadiationRate) : undefined,
            breathable: !!env?.breathableAtmosphere
        },
        contract,
        telemetry: {
            fps: finite(dbg?.fps) ? Number(dbg.fps) : undefined,
            ping: finite(dbg?.network?.pingMs) ? Number(dbg.network.pingMs) : undefined,
            serverFps: finite(dbg?.server?.fps) ? Number(dbg.server.fps) : undefined,
            packetLoss: finite(dbg?.network?.packetLossPercent) ? Number(dbg.network.packetLossPercent) : undefined,
            sourceHz: 20
        }
    };
}

function createOfflineModel(nowMs = Date.now(), startedAt = nowMs, reason = 'WAITING FOR TELEMETRY') {
    const t = Math.max(0, (nowMs - startedAt) / 1000);
    const placeholder = [602, 595, 640, 170, 80, 398, 250, 340].map((r, i) => `M${231 + r * 0.5 * Math.cos((t * (0.8 + i * 0.17) + i * 47) * Math.PI / 180)},${414 + r * 0.5 * Math.sin((t * (0.8 + i * 0.17) + i * 47) * Math.PI / 180)}`);
    return {
        source: 'offline',
        timeSec: t,
        timestamp: nowMs,
        alertLevel: 0,
        alertText: '',
        statusDetail: reason,
        ship: {
            name: 'AWAITING TELEMETRY',
            manufacturer: 'STAR CITIZEN // LOCAL LINK',
            makerKey: 'rsi',
            className: '',
            type: 'NO CARRIER',
            registry: 'UEE // STANDBY',
            subtitle: 'ENTER PASSPHRASE IN SETTINGS OR START GAME',
            masterMode: '---'
        },
        flight: {
            speedMps: undefined,
            speedText: '--',
            speedUnit: 'm/s',
            speedLabel: 'WAITING FOR CARRIER',
            heading: 0,
            altitude: undefined,
            radarAltitude: undefined,
            vsi: undefined,
            atmosphere: undefined,
            gForce: undefined,
            gPeak: undefined,
            masterMode: '---',
            boost: { engaged: false, output: 0, reserves: 0, critical: false },
            meter: { label: 'UPLINK', ratio: 0, text: '--' },
            ifcs: { coupled: false, gSafe: false, esp: false, cruise: false },
            ifcsFlags: [{ label: 'COUPLED', active: false }, { label: 'G-SAFE', active: false }, { label: 'ESP', active: false }, { label: 'CRUISE', active: false }]
        },
        location: { hierarchy: ['NO NAV DATA', reason], jurisdiction: undefined, armistice: false },
        quantum: { state: 'OFF', spool: 0, calibration: 0, dest: 'NO JUMP PLOT', destSub: '', etaSeconds: null, remainingM: null, travelProgress: undefined, fuel: undefined },
        defense: { shield: undefined, faces: [], hull: undefined, regen: undefined, status: 'NO LINK' },
        systems: [['powerplants', 'POWERPLANT'], ['engines', 'ENGINES'], ['weapons', 'WEAPONS'], ['coolers', 'COOLERS'], ['life_support', 'LIFE SUPPORT'], ['gravity_generators', 'GRAVITY GEN'], ['sensors', 'SENSORS'], ['shield_generators', 'SHIELD GEN'], ['shield_emitters', 'SHIELD EMIT']].map(([key, label]) => ({ key, label, online: false, status: 'NO DATA', statusColor: '#628a9b' })),
        resources: { h2: undefined, qf: undefined, boost: undefined },
        weapons: { preset: '', groupIndex: undefined, list: [], countermeasures: [] },
        vitals: {},
        contract: { title: '', giver: '', uec: undefined, crime: undefined },
        telemetry: { fps: undefined, ping: undefined, serverFps: undefined, packetLoss: undefined, sourceHz: 0 }
    };
}

class LiveLink {
    /**
     * @param {object} options
     * @param {string} options.address
     * @param {string} [options.password]
     * @param {string} options.protoDir
     * @param {boolean} [options.allowDiscovery]
     * @param {(raw:object)=>void} options.onData
     * @param {(status:object)=>void} options.onStatus
     * @param {{info:Function,error:Function}} options.log
     */
    constructor(options) {
        this.options = options;
        this.address = options.address || '127.0.0.1:2942';
        this.protoDir = options.protoDir;
        this.allowDiscovery = options.allowDiscovery !== false;
        this.manualPassword = String(options.password || '').trim();
        this.stopped = false;
        this.timer = null;
        this.client = null;
        this.stream = null;
        this.attempt = 0;
        this.lastStatusKey = '';
        this.lastStatusAt = 0;
        this.contract = null;
        this.contractRevision = null;
        this.startedAt = Date.now();
        this.meta = {};
        this.connect();
    }

    status(kind, label, message, extra = {}) {
        const now = Date.now();
        const key = kind + '|' + message;
        if (key === this.lastStatusKey && now - this.lastStatusAt < 1200) return;
        this.lastStatusKey = key;
        this.lastStatusAt = now;
        try { this.options.onStatus?.({ kind, label, message, ...extra }); } catch { /* host may be closing */ }
    }

    resolvePassword() {
        if (this.manualPassword) return { pass: this.manualPassword, origin: 'manual', channel: '' };
        if (process.env.SC_TELEMETRY_PASSPHRASE) return { pass: String(process.env.SC_TELEMETRY_PASSPHRASE).trim(), origin: 'env', channel: '' };
        if (!this.allowDiscovery) return null;
        const found = discoverPassphrase();
        if (found) return { pass: found.pass, origin: 'profile', channel: found.channel };
        return null;
    }

    scheduleRetry(delay) {
        clearTimeout(this.timer);
        if (this.stopped) return;
        this.timer = setTimeout(() => this.connect(), delay);
    }

    cleanupStream() {
        const stream = this.stream;
        const client = this.client;
        this.stream = null;
        this.client = null;
        clearTimeout(this.watchdog);
        this.contract = null;
        this.contractRevision = null;
        if (stream) {
            // Cancellation reports CANCELLED asynchronously. Keep a sink so a
            // deliberate close never becomes an unhandled 'error' event.
            try { stream.on('error', () => {}); } catch { /* ignore */ }
            try { stream.removeAllListeners('data'); } catch { /* ignore */ }
            try { stream.removeAllListeners('metadata'); } catch { /* ignore */ }
            try { stream.removeAllListeners('end'); } catch { /* ignore */ }
            try { stream.cancel(); } catch { /* already ended */ }
        }
        try { client?.close?.(); } catch { /* ignore */ }
    }

    connect() {
        if (this.stopped) return;
        let auth;
        try { auth = this.resolvePassword(); } catch (e) {
            this.options.log?.error?.('Telemetry passphrase lookup failed: ' + e.message);
            auth = null;
        }
        if (!auth || !auth.pass) {
            this.status('waiting_auth', 'PASSPHRASE REQUIRED', 'No GameTelemetryPassphrase found. Enter it in settings.', { discovered: this.allowDiscovery });
            this.scheduleRetry(3500);
            return;
        }
        this.status('connecting', 'CONNECTING', 'Opening local telemetry stream...', { origin: auth.origin, channel: auth.channel });
        let client, stream;
        try {
            const definition = protoLoader.loadSync('sc/game/telemetry/v1/api.proto', {
                keepCase: false,
                longs: String,
                enums: String,
                defaults: true,
                oneofs: true,
                includeDirs: [this.protoDir]
            });
            const loaded = grpc.loadPackageDefinition(definition);
            const Service = loaded.sc.game.telemetry.v1.GameTelemetryService;
            client = new Service(this.address, grpc.credentials.createInsecure(), {
                'grpc.keepalive_time_ms': 30000,
                'grpc.keepalive_timeout_ms': 5000,
                'grpc.max_receive_message_length': 16 * 1024 * 1024
            });
            const metadata = new grpc.Metadata();
            metadata.set('authorization', 'Bearer ' + auth.pass);
            stream = client.telemetryStream({}, metadata);
            this.client = client;
            this.stream = stream;
        } catch (error) {
            if (client && client !== this.client) client.close();
            this.cleanupStream();
            this.options.log?.error?.('Telemetry client creation failed: ' + error.message);
            this.status('error', 'CLIENT ERROR', error.message);
            this.scheduleRetry(5000);
            return;
        }
        // Recover from a half-open local stream, including a silent peer after game restart.
        const timeout = () => {
            if (this.stopped || this.stream !== stream) return;
            this.cleanupStream();
            this.status('waiting_game','LINK TIMEOUT','Waiting for a fresh stream.');
            this.scheduleRetry(1750);
        };
        this.watchdog = setTimeout(timeout, 10000);
        let opened = false;
        stream.on('metadata', () => {
            if (this.stream !== stream) return;
            opened = true;
            this.attempt = 0;
            this.status('connected', 'LIVE', 'Receiving Star Citizen telemetry', { origin: auth.origin, channel: auth.channel });
            this.options.log?.info?.('Telemetry stream connected' + (auth.channel ? ' (' + auth.channel + ')' : ''));
        });
        stream.on('data', response => {
            if (this.stopped || this.stream !== stream) return;
            this.watchdog.refresh();
            if (!opened) {
                opened = true;
                this.attempt = 0;
                this.status('connected', 'LIVE', 'Receiving Star Citizen telemetry', { origin: auth.origin, channel: auth.channel });
            }
            try {
                const actorState = response.actor?.state;
                if (actorState) {
                    const tc = actorState.trackedContract;
                    if (tc) {
                        const newRevision = this.contractRevision !== null && tc.revision !== this.contractRevision;
                        if (tc.details) {
                            this.contract = tc.details;
                            this.contractRevision = tc.revision;
                        } else if (this.contractRevision === null || newRevision) {
                            // Details are sent once per revision and may arrive a
                            // frame late. Never pair old details with a new revision.
                            this.contract = null;
                            this.contractRevision = tc.revision;
                        }
                        // Details are normally sent only on revision changes. Keep
                        // the last details while the same tracked contract streams.
                        actorState._contract = this.contract;
                    } else {
                        this.contract = null;
                        this.contractRevision = null;
                    }
                }
                this.options.onData?.(response);
            } catch (error) {
                this.options.log?.error?.('Telemetry frame processing failed: ' + error.message);
            }
        });
        stream.on('error', error => {
            if (this.stopped || this.stream !== stream) return;
            this.cleanupStream();
            const code = error?.code;
            const msg = String(error?.details || error?.message || 'stream error');
            if (code === grpc.status.UNAUTHENTICATED) {
                this.status('auth_error', 'AUTH REJECTED', 'Wrong or missing passphrase. Copy it from the game: Options > Comms, FOIP, VR & Head Tracking.', { origin: auth.origin });
                this.options.log?.error?.('Telemetry authentication rejected (UNAUTHENTICATED)');
                this.scheduleRetry(8000);
            } else if (code === grpc.status.RESOURCE_EXHAUSTED) {
                this.status('waiting_game', 'GAME THROTTLING', 'Too many passphrase attempts. Retrying...', { origin: auth.origin });
                this.scheduleRetry(4000);
            } else if (code === grpc.status.UNAVAILABLE) {
                this.status('waiting_game', 'WAITING FOR GAME', 'Start Star Citizen and enable Game Telemetry.', { origin: auth.origin });
                this.scheduleRetry(Math.min(6000, 1800 + this.attempt * 500));
            } else {
                this.status('error', 'LINK ERROR', msg.slice(0, 160), { code });
                this.options.log?.error?.('Telemetry stream error: code=' + code);
                this.scheduleRetry(Math.min(8000, 2000 + this.attempt * 600));
            }
            this.attempt++;
        });
        stream.on('end', () => {
            if (this.stopped || this.stream !== stream) return;
            this.cleanupStream();
            this.status('waiting_game', 'STREAM ENDED', 'Telemetry stream ended. Reconnecting...');
            this.scheduleRetry(Math.min(6000, 1800 + this.attempt * 500));
        });
    }

    close() {
        this.stopped = true;
        clearTimeout(this.timer);
        this.timer = null;
        this.cleanupStream();
        this.status = () => {};
        this.options.onData = null;
        this.options.onStatus = null;
    }
}

module.exports = {
    LiveLink,
    buildLiveModel,
    createOfflineModel,
    discoverPassphrase,
    passphraseInXml,
    makerFor,
    telemetryRoots,
    _internals: { quantumState, masterMode, majorAnnunciators, gaugePct, compactNum, decodeXmlAttribute }
};
