'use strict';
// Read-only Star Citizen local telemetry for the Electron monitor.
// Uses the supplied telemetry schema and the original local LiveLink transport.
// The passphrase is supplied in memory only; this module never logs or exposes it.
const path = require('node:path');
const { LiveLink, buildLiveModel } = require('./flight-model.cjs');

const {withContext}=require('./context.cjs');
const {EventStream}=require('./event-stream.cjs');
class LiveService {
  constructor(options) {
    this.options = options || {};
    this.link = null;
    this.status = { kind: 'idle', label: 'IDLE', message: '' };
    this.frames = 0;
    this.startedAt = Date.now();
    this.lastLogKey = '';
  }

  _emitStatus(status) {
    this.status = status;
    if (this.options.onStatus) { try { this.options.onStatus(status); } catch { /* UI may be closing */ } }
  }

  start() {
    const password = String(this.options.password || '').trim();
    const log = this.options.log || {};
    const protoDir = this.options.protoDir || path.join(__dirname, 'proto');
    const events=new EventStream();
    const link = new LiveLink({
      address: this.options.address || '127.0.0.1:2942',
      password,
      protoDir,
      allowDiscovery: !password,
      onStatus: s => {
        if(s.kind==='connected')events.reset();
        this._emitStatus(s);
        const k = s.kind + '|' + s.label;
        if (k !== this.lastLogKey) {
          this.lastLogKey = k;
          if (log.info) log.info('Telemetry ' + k + (s.origin ? ' (' + s.origin + ')' : ''));
        }
      },
      onData: raw => {
        try {
          const now = Date.now();
          // Elapsed intervals must survive a wall clock correction.
          const model = events.push(withContext(buildLiveModel(raw, now),raw),raw,performance.now());
          if(!model)return;
          this.frames++;
          if (this.options.onFrame) this.options.onFrame(model);
        } catch (err) {
          if (log.error) log.error('Telemetry model mapping failed: ' + (err && err.message || err));
        }
      },
      log: {
        info: msg => { if (log.info) log.info('[telemetry] ' + String(msg)); },
        error: msg => { if (log.error) log.error('[telemetry] ' + String(msg)); },
      },
    });
    this.link = link;
  }

  stop() {
    try { if (this.link) this.link.close(); } catch { /* ignore */ }
    this.link = null;
  }
}

module.exports = { LiveService, buildLiveModel };
