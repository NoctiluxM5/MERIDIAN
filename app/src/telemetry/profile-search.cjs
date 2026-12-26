'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Worker, workerData, parentPort } = require('node:worker_threads');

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
            ...listSubdirs(path.join(homeDir, '.var/app/com.usebottles.bottles/data/bottles/bottles')),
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
 * Attr.GameTelemetryPassphrase. Keep results local to the transport.
 */
function discoverPassphrase(roots = telemetryRoots(), platform = process.platform) {
    let best = null;
    for (const root of roots) {
        let install;
        try { install = fs.statSync(root, { throwIfNoEntry: false }); } catch { continue; }
        if (!install?.isDirectory()) continue;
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
            let pass;
            try { pass = passphraseInXml(xml); } catch { continue; }
            if (!pass) continue;
            if (!best || stat.mtimeMs > best.mtimeMs) {
                best = { pass, channel: path.basename(root), file, mtimeMs: stat.mtimeMs };
            }
        }
    }
    return best;
}


// Linux can have hundreds of Proton prefixes on multiple disks. Only the worker
// walks them. The main process remembers a file path, never a cached password.
if (parentPort && workerData?.task === 'meridian-profile-search') {
    const roots = workerData.roots ?? telemetryRoots('linux');
    parentPort.postMessage(discoverPassphrase(roots, 'linux'));
}

function linuxLookup(roots, clock = Date.now) {
    let cache, worker, closed = false, misses = 0;
    function scan() {
        return new Promise((resolve, reject) => {
            const w = worker = new Worker(__filename, {
                workerData: { task: 'meridian-profile-search', roots }
            });
            w.once('message', resolve);
            w.once('error', reject);
            w.once('exit', () => {
                if (worker === w) worker = null;
                resolve(null);
            });
        });
    }
    return {
        async read() {
            if (closed) return null;
            const last = cache;
            if (last && clock() < last.until) {
                try {
                    const pass = passphraseInXml(await fs.promises.readFile(last.file, 'utf8'));
                    if (pass && !closed) return { pass, channel: last.channel };
                } catch { /* profile moved or game is updating it */ }
            }
            cache = null;
            if (closed) return null;
            const found = await scan();
            if (!found || closed) return null;
            cache = { file: found.file, channel: found.channel, until: clock() + 30000 };
            misses = 0;
            return { pass: found.pass, channel: found.channel };
        },
        retryDelay() { return Math.min(30000, 3500 * 2 ** Math.min(4, misses++)); },
        invalidate() { cache = null; },
        close() { closed = true; cache = null; worker?.terminate(); }
    };
}
module.exports = { telemetryRoots, discoverPassphrase, passphraseInXml, decodeXmlAttribute, linuxLookup };
