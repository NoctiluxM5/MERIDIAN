"""Windows product boundaries. A new module is never shipped in Performance by default."""
import json
import re
from pathlib import PurePosixPath

DEFAULT = 'meridian'
PERFORMANCE = 'performance'
PRODUCTS = {DEFAULT: 'MERIDIAN', PERFORMANCE: 'MERIDIAN Performance'}
PERF_TOOLS = ('Check-Startup.cmd', 'Start-System.cmd', 'Start-System-Demo.cmd',
              'Start-SensorBridge.cmd', 'Start-FPS.cmd')
PERF_MODULES = ('auto-start', 'displays', 'frame-source', 'hardware', 'launch-settings', 'main',
                'mobile-host', 'mobile-model', 'outputs', 'pair-preload', 'preload', 'rates', 'remembered-display',
                'sensor-manager', 'setup-preload', 'tray-labels')
PERF_UI = ('index.html', 'demo.html', 'mobile.html', 'pair.html', 'setup.html',
           'mobile.css', 'pair.css', 'setup.css', 'window-frame.css', 'window-frame.js',
           'mobile.js', 'mobile-pair.js', 'pair-numerals.js', 'pair.js', 'screen-awake.js',
           'screen-layout.js', 'setup-canvas.js', 'setup.js')
PERF_VIEWS = ('meridian', 'theme', 'kit', 'horizon-face', 'instruments', 'feed', 'system-view',
              'desktop-stage', 'mobile-view')
PERF_PATTERNS = (
    'package.json', 'package-lock.json', 'assets/icon.png', 'assets/icon.ico', 'assets/mark.svg',
    'licenses/*-OFL.txt', 'src/renderer/fonts/*.ttf', 'tools/frames/FrameReader.cs',
    'tools/frames/Meter.ps1', 'tools/sensors/SensorBridge.cs', 'tools/sensors/ensure-sensor-helper.ps1',
    *('src/'+name+'.cjs' for name in PERF_MODULES),
    *('src/renderer/'+name for name in PERF_UI),
    *('src/renderer/v5/'+name+'.js' for name in PERF_VIEWS))
PERF_ENTRIES = {'context.js': 'context.js', 'player.js': 'player.js', 'mobile-player.js': 'player.js'}
PERF_DOCS = {name: name for name in ('LICENSE', 'NOTICE', 'SECURITY.md', 'TRADEMARK.md', 'THIRD_PARTY.md')}
PERF_DOCS['docs/PERFORMANCE.md'] = 'START-HERE.md'


def performance_code(text, source):
    """Remove explicitly delimited flight-only statements. Reject malformed boundaries."""
    output = []
    skipping = False
    for num, line in enumerate(text.splitlines(keepends=True), 1):
        token = line.strip()
        if token in ('// @flight', '<!-- @flight -->') and not skipping:
            skipping = True
        elif token in ('// @endflight', '<!-- @endflight -->') and skipping:
            skipping = False
        elif token.endswith('// @flight-only') and not skipping:
            continue
        elif '@flight' in token or '@endflight' in token:
            raise ValueError(f'Invalid flight boundary: {source}:{num}')
        elif not skipping:
            output.append(line)
    if skipping:
        raise ValueError('Unclosed flight boundary: '+source)
    return ''.join(output)


def performance_manifest(data, lock=False):
    obj = json.loads(data)
    obj['name'] = 'meridian-performance'
    if lock:
        packages = obj['packages']
        obj['packages'] = {key: packages[key] for key in ('', 'node_modules/ws', 'node_modules/qrcode-terminal')}
        parent = packages['']
        parent['name'] = obj['name']
    else:
        parent = obj
        obj.update(productName=PRODUCTS[PERFORMANCE], edition=PERFORMANCE,
                   description='MERIDIAN Performance · Local performance dashboard and standby clock')
    parent['dependencies'] = {key: parent['dependencies'][key] for key in ('ws', 'qrcode-terminal')}
    return (json.dumps(obj, ensure_ascii=False, indent=2)+'\n').encode()


def performance_file(name, data, version):
    if name in ('package.json', 'package-lock.json'):
        return performance_manifest(data, name == 'package-lock.json')
    if name == 'START-HERE.md':
        return data.replace(b'@VERSION@', version.encode())
    suffix = PurePosixPath(name).suffix
    if suffix not in ('.js', '.cjs', '.html', '.cs', '.cmd') or name.startswith('node_modules/'):
        return data
    text = performance_code(data.decode('utf8'), name)
    if suffix == '.html':
        def include(match):
            stem = match[1]
            if stem == 'instruments':
                return '<script src="v5/context.js"></script>\n'+match[0]
            return match[0] if stem in PERF_VIEWS or stem == 'player' else ''
        text = re.sub(r'<script src="v5/([\w-]+)\.js"></script>', include, text)
        text = re.sub(r'\n{3,}', '\n\n', text)
        text = text.replace('<title>MERIDIAN ', '<title>MERIDIAN Performance ')
        text = text.replace('MERIDIAN &nbsp;', 'MERIDIAN Performance &nbsp;')
        text = text.replace('aria-label="Meridian ', 'aria-label="Meridian Performance ')
        text = text.replace('<small>'+version, '<small>PERFORMANCE · '+version)
    if suffix == '.cmd':
        text = text.replace('MERIDIAN '+version, PRODUCTS[PERFORMANCE]+' '+version)
        text = text.replace('Basic system and flight instruments', 'Basic system instruments')
    if name in ('src/renderer/setup.js', 'src/tray-labels.cjs'):
        text = text.replace('Steady warning lights', 'Reduce motion').replace('警示灯常亮', '减少动效')
    return text.encode()
