'use strict';
// Real local metrics for the daily STANDBY monitor.
// CPU usage/memory: Node os. GPU load/temp/power/fan: nvidia-smi (works without elevation).
// CPU package temp/power + CPU fan RPM: elevated read-only SensorBridge writes tools/sensors/runtime/sensor-live.json.
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { execFile } = require('node:child_process');

const SENSOR_FILE = path.resolve(__dirname, '..', 'tools', 'sensors', 'runtime', 'sensor-live.json');
const SENSOR_MAX_AGE_MS = 5000;
const GPU_MAX_AGE_MS = 5000;
const GPU_QUERY = 'utilization.gpu,power.draw,temperature.gpu,fan.speed,memory.used,memory.total,power.limit';
const GPU_MIN_INTERVAL_MS = 850;

function finiteOrNull(text) {
  if (text === undefined || text === null) return null;
  const s = String(text).trim();
  if (!s || /N\/A|Not Supported|Unknown|Error/i.test(s)) return null;
  const n = parseFloat(s.replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

function isExecutableFile(candidate) {
  try {
    fs.accessSync(candidate, fs.constants.X_OK);
    return fs.statSync(candidate).isFile();
  } catch { return false; }
}

function resolveGpuPath(platform = process.platform, env = process.env, isExecutable = isExecutableFile) {
  if (platform !== 'linux') {
    return path.join(env.WINDIR || 'C:\\Windows', 'System32', 'nvidia-smi.exe');
  }
  // Linux PATH is always colon separated, also when this runs in tests on Windows.
  const dirs = String(env.PATH || '').split(':').filter(Boolean);
  for (const fallback of ['/usr/bin', '/usr/local/bin']) {
    if (!dirs.includes(fallback)) dirs.push(fallback);
  }
  for (const dir of dirs) {
    const candidate = path.posix.join(dir, 'nvidia-smi');
    if (isExecutable(candidate)) return candidate;
  }
  return null;
}

class HardwareSampler {
  constructor(onSample) {
    this.onSample = onSample;
    this.timer = null;
    this.prev = null;
    this.cpuPct = null;
    this.gpuBusy = false;
    this.gpuLastTryAt = 0;
    this.gpuLastOkAt = 0;
    this.gpuVals = {};
    this.gpuPath = resolveGpuPath();
    this.tick = this.tick.bind(this);
  }

  _snapshot() {
    let idle = 0, total = 0;
    for (const c of os.cpus()) {
      for (const [k, v] of Object.entries(c.times)) {
        total += v;
        if (k === 'idle') idle += v;
      }
    }
    return { idle, total };
  }

  _readCpuSensors(now) {
    try {
      const raw = fs.readFileSync(SENSOR_FILE, 'utf8');
      const data = JSON.parse(raw);
      if (!data || data.ok !== true || !Number.isFinite(data.at)) return null;
      if (Math.abs(now - data.at) > SENSOR_MAX_AGE_MS) return null;
      return data;
    } catch { return null; }
  }

  _sampleGpu() {
    const now = Date.now();
    if (this.gpuBusy || now - this.gpuLastTryAt < GPU_MIN_INTERVAL_MS) return;
    if (!this.gpuPath || !fs.existsSync(this.gpuPath)) return;
    this.gpuBusy = true;
    this.gpuLastTryAt = now;
    execFile(this.gpuPath, ['--query-gpu=' + GPU_QUERY, '--format=csv,noheader,nounits'], { timeout: 1600, windowsHide: true }, (err, stdout) => {
      this.gpuBusy = false;
      if (err || !this.timer) return;
      const line = String(stdout).trim().split(/\r?\n/)[0] || '';
      const parts = line.split(',').map(s => s.trim());
      if (parts.length < 7) return;
      const vals = {
        utilPct: finiteOrNull(parts[0]),
        powerW: finiteOrNull(parts[1]),
        tempC: finiteOrNull(parts[2]),
        fanPct: finiteOrNull(parts[3]),
        memUsedMB: finiteOrNull(parts[4]),
        memTotalMB: finiteOrNull(parts[5]),
        powerLimitW: finiteOrNull(parts[6]),
      };
      if (vals.utilPct === null && vals.powerW === null && vals.tempC === null) return;
      this.gpuVals = vals;
      this.gpuLastOkAt = Date.now();
      this.emit();
    });
  }

  _compose() {
    const now = Date.now();
    const sensor = this._readCpuSensors(now);
    const gpuFresh = now - this.gpuLastOkAt <= GPU_MAX_AGE_MS;
    const g = gpuFresh ? this.gpuVals : {};
    const total = os.totalmem(), free = os.freemem();
    return {
      at: now,
      cpu: this.cpuPct,
      gpu: Number.isFinite(g.utilPct) ? g.utilPct / 100 : null,
      memUsedGB:total>0?Math.max(0,total-free)/1073741824:null,
      memTotalGB:total>0?total/1073741824:null,
      mem: total > 0 ? Math.max(0, Math.min(1, 1 - free / total)) : null,
      cpuLoadPct: this.cpuPct !== null ? this.cpuPct * 100 : null,
      gpuLoadPct: g.utilPct === undefined ? null : g.utilPct,
      gpuTempC: g.tempC === undefined ? null : g.tempC,
      gpuPowerW: g.powerW === undefined ? null : g.powerW,
      gpuFanPct: g.fanPct === undefined ? null : g.fanPct,
      gpuPowerLimitW: g.powerLimitW === undefined ? null : g.powerLimitW,
      gpuMemoryUsedMB: g.memUsedMB === undefined ? null : g.memUsedMB,
      gpuMemoryTotalMB: g.memTotalMB === undefined ? null : g.memTotalMB,
      cpuTempC: sensor && Number.isFinite(sensor.cpuTempC) ? sensor.cpuTempC : null,
      cpuPowerW: sensor && Number.isFinite(sensor.cpuPowerW) ? sensor.cpuPowerW : null,
      cpuFanRpm: sensor && Number.isFinite(sensor.cpuFanRpm) ? sensor.cpuFanRpm : null,
      cpuSensorAgeMs: sensor ? now - sensor.at : null,
      cpuSensorOk: !!sensor,
      cpuName: sensor && sensor.cpuName ? sensor.cpuName : null,
      cores: os.cpus().length,
    };
  }

  emit() { if (this.onSample) this.onSample(this._compose()); }

  tick() {
    const snap = this._snapshot();
    if (this.prev && snap.total > this.prev.total) {
      const dTotal = snap.total - this.prev.total;
      const dIdle = snap.idle - this.prev.idle;
      this.cpuPct = Math.max(0, Math.min(1, 1 - dIdle / dTotal));
    }
    this.prev = snap;
    this._sampleGpu();
    this.emit();
  }

  start() {
    if (this.timer) return;
    this.tick();
    this.timer = setInterval(this.tick, 1000);
    if (this.timer.unref) this.timer.unref();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.prev = null;
    this.cpuPct = null;
  }
}

module.exports = { HardwareSampler, resolveGpuPath };
