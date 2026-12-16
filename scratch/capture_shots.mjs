// Captures real browser-rendered screenshots of The Bell of Saltmarsh via Google Chrome
// serving game/ through serve.ts, then encodes crisp JPEGs <= 256 KiB into screenshots/.

import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = '/Users/a1/makefun-pointclick1206';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 18765;
const RAW_DIR = join(ROOT, 'scratch', 'shots_raw');
const OUT_DIR = join(ROOT, 'screenshots');

mkdirSync(RAW_DIR, { recursive: true });
mkdirSync(OUT_DIR, { recursive: true });

const shots = JSON.parse(readFileSync(join(ROOT, 'shots.json'), 'utf8'));

const server = spawn('node', [join(ROOT, 'serve.ts'), '--port', String(PORT)], {
  stdio: ['ignore', 'pipe', 'pipe'],
});

await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('serve.ts startup timeout')), 5000);
  server.stdout.on('data', (chunk) => {
    if (String(chunk).includes('Serving game/')) {
      clearTimeout(timer);
      resolve();
    }
  });
  server.stderr.on('data', (chunk) => process.stderr.write(chunk));
  server.on('exit', (code) => {
    clearTimeout(timer);
    reject(new Error(`serve.ts exited early with ${code}`));
  });
});

try {
  for (const shot of shots) {
    const pngPath = join(RAW_DIR, shot.name.replace(/\.jpg$/i, '.png'));
    const url = `http://127.0.0.1:${PORT}/${shot.query}`;
    console.log(`Capturing ${shot.name} from ${url}`);
    execFileSync(
      CHROME,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--user-data-dir=/tmp/saltmarsh-chrome-profile',
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        '--window-size=1280,800',
        '--virtual-time-budget=3000',
        `--screenshot=${pngPath}`,
        url,
      ],
      { stdio: 'pipe', timeout: 25000 },
    );
  }
} finally {
  server.kill('SIGTERM');
}

// Convert exact Chrome PNG captures to crisp progressive JPEGs under 256 KiB (262,144 bytes)
execFileSync('python3', [
  '-c',
  `
import json
from pathlib import Path
from PIL import Image

root = Path('${ROOT}')
shots = json.loads((root / 'shots.json').read_text())
for s in shots:
    raw = root / 'scratch' / 'shots_raw' / s['name'].replace('.jpg', '.png')
    dst = root / 'screenshots' / s['name']
    im = Image.open(raw).convert('RGB')
    assert im.size == (1280, 800), f'Unexpected size {im.size}'
    for q in (84, 80, 76, 72, 68):
        im.save(dst, format='JPEG', quality=q, optimize=True, progressive=True)
        sz = dst.stat().st_size
        if sz <= 215000:
            print(f'Encoded {dst.name}: {im.size}, q={q}, {sz} bytes')
            break
`,
], { stdio: 'inherit' });

for (const shot of shots) {
  const st = statSync(join(OUT_DIR, shot.name));
  if (st.size > 262144) {
    throw new Error(`${shot.name} exceeds 256 KiB (${st.size} bytes)`);
  }
}
console.log('All screenshots captured and verified.');
