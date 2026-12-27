'use strict';
// Real local metrics for the daily STANDBY monitor.
// CPU usage/memory: Node os. GPU load/temp/power/fan: nvidia-smi (works without elevation).
// CPU package temp/power + CPU fan RPM: elevated read-only SensorBridge writes tools/sensors/runtime/sensor-live.json.
const {FrameSource}=require('./frame-source.cjs');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { execFile } = require('node:child_process');

const SENSOR_FILE = path.resolve(__dirname, '..', 'tools', 'sensors', 'runtime', 'sensor-live.json');
const SENSOR_MAX_AGE_MS = 5000;
const GPU_MAX_AGE_MS = 5000;
const GPU_QUERY = 'utilization.gpu,power.draw,temperature.gpu,fan.speed,memory.used,memory.total,power.limit,clocks.current.graphics';
const GPU_MIN_INTERVAL_MS = 850;

function finiteOrNull(text) {
  if (text === undefined || text === null) return null;
  const s = String(text).trim();
  if (!s || /N\/A|Not Supported|Unknown|Error/i.test(s)) return null;
  const n = parseFloat(s.replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

// Match a complete row. Never mix power and VRAM from different boards.
function gpuRow(text) {
  const rows=String(text).trim().split(/\r?\n/).map(s=>s.split(',').map(finiteOrNull))
   .filter(p=>p.length>=7 && p.slice(0,3).some(Number.isFinite));
  const parts=rows.sort((a,b)=>(b[0]??-1)-(a[0]??-1)||(b[5]??0)-(a[5]??0))[0];
  if(!parts)return null;
  const [utilPct,powerW,tempC,fanPct,memUsedMB,memTotalMB,powerLimitW,clock=null]=parts;
  return {utilPct,powerW,tempC,fanPct,memUsedMB,memTotalMB,powerLimitW,clock};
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
  const dirs = String(env.PATH || '').split(':').filter(dir => path.posix.isAbsolute(dir));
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
    this.frames=new FrameSource();this.simpleQuery=false;
    this.generation=0;this.coreCount=0;this.sensorAt=0;this.sensor=null;this.full=false;
    this.timer = null;
    this.prev = null;
    this.cpuPct = null;
    this.gpuBusy = false;
    this.gpuLastTryAt = 0;
    this.gpuLastOkAt = 0;
    this.gpuVals = {};
    this.gpuPath = resolveGpuPath();
    if(process.platform==='win32'&&!fs.existsSync(this.gpuPath)){
      const second=path.join(process.env.ProgramFiles||'C:\\Program Files','NVIDIA Corporation','NVSMI','nvidia-smi.exe');
      if(fs.existsSync(second))this.gpuPath=second;
    }
    this.tick = this.tick.bind(this);
  }

  _snapshot() {
    let idle = 0, total = 0;
    const cores=os.cpus();this.coreCount=cores.length;
    for (const c of cores) {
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
    const token=this.generation;
    execFile(this.gpuPath, ['--query-gpu=' + (this.simpleQuery?GPU_QUERY.split(',').slice(0,7).join(','):GPU_QUERY), '--format=csv,noheader,nounits'], { timeout: 1600, windowsHide: true }, (err, stdout) => {
      if(token!==this.generation)return;
      this.gpuBusy = false;
      if (err || !this.timer){if(err)this.simpleQuery=true;return}
      const vals=gpuRow(stdout);
      if(!vals)return;
      this.gpuVals = vals;
      this.gpuLastOkAt = Date.now();
      this.emit();
    });
  }

  _compose() {
    const now = Date.now();
    if(now-this.sensorAt>=850||now<this.sensorAt){this.sensor=process.platform==='win32'?this._readCpuSensors(now):null;this.sensorAt=now}
    const sensor=this.sensor&&Math.abs(now-this.sensor.at)<=SENSOR_MAX_AGE_MS?this.sensor:null;
    const frame=this.frames.get(now);

    const gpuFresh = now - this.gpuLastOkAt <= GPU_MAX_AGE_MS;
    const g = gpuFresh ? this.gpuVals : {};
    const gpu=g.utilPct??frame?.gpuLoadPct??null;
    const total = os.totalmem(), free = os.freemem();
    return {
      at: now,
      cpu: this.cpuPct,
      gpu: Number.isFinite(gpu) ? gpu / 100 : null,
      memUsedGB:total>0?Math.max(0,total-free)/1073741824:null,
      memTotalGB:total>0?total/1073741824:null,
      mem: total > 0 ? Math.max(0, Math.min(1, 1 - free / total)) : null,
      cpuLoadPct: this.cpuPct !== null ? this.cpuPct * 100 : null,
      gpuLoadPct:gpu,
      gpuMHz:g.clock??null,cpuMHz:frame?.cpuMHz??null,
      gameFps:frame?.gameFps??null,frameMs:frame?.frameMs??null,lowFps:frame?.lowFps??null,
      scForeground:frame?.sc===true, // @flight-only
      focusSerial:frame?.focus,frameState:frame?.state,
      frameSource:frame?.frameSource??null,canTrace:frame?.ready??null,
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
      cores:this.coreCount,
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

  start(full=false) {
    if(this.timer&&full===this.full)return;
    // A switch of sampling rate keeps the existing CPU delta and sensor
    // timestamps. Only frame capture is specific to performance mode.
    const running=!!this.timer;
    if(running){
      clearInterval(this.timer);
      if(this.full)this.frames.stop();
    }
    this.full=full;
    if(full)this.frames.start(!this.gpuPath||!fs.existsSync(this.gpuPath));
    if(!running)this.tick();
    this.timer = setInterval(this.tick, full?250:1000);
    if (this.timer.unref) this.timer.unref();
  }

  stop() {
    this.generation++;this.frames.stop();this.gpuBusy=false;
    this.gpuLastOkAt=0;this.gpuLastTryAt=0;this.sensor=null;this.sensorAt=0;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.prev = null;
    this.cpuPct = null;
  }
}

module.exports = { HardwareSampler, gpuRow, resolveGpuPath };
