// Real Chrome DevTools Protocol E2E playtest: clicks through the entire game on live serve.ts
// and verifies zero console errors, zero uncaught exceptions, and zero non-local network requests.

import { spawn } from 'node:child_process';

const ROOT = '/Users/a1/makefun-pointclick1206';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const HTTP_PORT = 18766;
const CDP_PORT = 19222;

const server = spawn('node', [`${ROOT}/serve.ts`, '--port', String(HTTP_PORT)], {
  stdio: ['ignore', 'pipe', 'pipe'],
});
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('serve timeout')), 5000);
  server.stdout.on('data', (d) => {
    if (String(d).includes('Serving game/')) { clearTimeout(t); resolve(); }
  });
});

const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--user-data-dir=/tmp/saltmarsh-cdp-profile',
    `--remote-debugging-port=${CDP_PORT}`,
    '--window-size=1280,800',
    `http://127.0.0.1:${HTTP_PORT}/`,
  ],
  { stdio: 'ignore' },
);

let ws;
try {
  let target = null;
  for (let i = 0; i < 40; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
      const list = await res.json();
      target = list.find((t) => t.type === 'page' && t.url.includes(`127.0.0.1:${HTTP_PORT}`));
      if (target) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  if (!target) throw new Error('Could not connect to Chrome CDP target');

  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve);
    ws.addEventListener('error', reject);
  });

  let nextId = 1;
  const pending = new Map();
  const consoleErrors = [];
  const externalRequests = [];

  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(String(ev.data));
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(JSON.stringify(msg.params.exceptionDetails));
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      consoleErrors.push(JSON.stringify(msg.params.args));
    }
    if (msg.method === 'Network.requestWillBeSent') {
      const url = msg.params.request.url;
      if (!url.startsWith(`http://127.0.0.1:${HTTP_PORT}`) && !url.startsWith('data:')) {
        externalRequests.push(url);
      }
    }
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

  await send('Runtime.enable');
  await send('Network.enable');
  await send('Page.enable');
  await send('Page.reload');

  // Wait for game ready
  for (let i = 0; i < 40; i += 1) {
    const r = await send('Runtime.evaluate', { expression: 'Boolean(window.__SALT_MARSH_READY__)' });
    if (r.result.value === true) break;
    await new Promise((res) => setTimeout(res, 100));
  }

  // Click Start button via real DOM click & verify title hides and canvas runs live
  const evalRes = await send('Runtime.evaluate', {
    awaitPromise: true,
    expression: `(async () => {
      document.getElementById('start-button').click();
      await new Promise(r => setTimeout(r, 120));
      const hidden = document.getElementById('title-overlay').classList.contains('hidden');
      const state = window.__SALT_MARSH_STATE__;
      if (!hidden || !state || !state.started) throw new Error('Game did not start');
      const canvas = document.getElementById('game-canvas');
      const rect = canvas.getBoundingClientRect();
      const clickAt = (sx, sy) => {
        const cx = rect.left + (sx / 1280) * rect.width;
        const cy = rect.top + (sy / 800) * rect.height;
        canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: cx, clientY: cy, bubbles: true }));
        canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: cx, clientY: cy, button: 0, bubbles: true }));
      };
      // Click lockbox on pier -> walk & read manifest
      clickAt(510, 485);
      await new Promise(r => setTimeout(r, 950));
      // Select Sextant Lens (slot 2) & click Brass Tide-Gauge
      clickAt(450, 760);
      await new Promise(r => setTimeout(r, 120));
      clickAt(412, 300);
      await new Promise(r => setTimeout(r, 700));
      // Talk to Bram -> he remembers tide-mark!
      clickAt(780, 400);
      await new Promise(r => setTimeout(r, 1000));
      return {
        started: state.started,
        sceneId: state.sceneId,
        readManifest: state.memories.read_manifest,
        foundTideMark: state.memories.found_tide_mark,
        bramDialogue: state.dialogue.fullText,
        inventory: [...state.inventory],
      };
    })()`,
    returnByValue: true,
  });

  if (evalRes.exceptionDetails) {
    throw new Error('Runtime eval failed: ' + JSON.stringify(evalRes.exceptionDetails));
  }
  const out = evalRes.result.value;
  console.log('CHROME LIVE E2E RESULT:', JSON.stringify(out, null, 2));
  if (!out.readManifest || !out.foundTideMark || !out.bramDialogue.includes('Fourth Harmonic')) {
    throw new Error('Interactive Chrome playtest assertion failed');
  }
  if (consoleErrors.length > 0) throw new Error('Console errors: ' + consoleErrors.join('; '));
  if (externalRequests.length > 0) throw new Error('External network requests: ' + externalRequests.join(', '));
  console.log('ZERO CONSOLE ERRORS & ZERO EXTERNAL NETWORK REQUESTS IN REAL CHROME!');
} finally {
  if (ws) ws.close();
  chrome.kill('SIGTERM');
  server.kill('SIGTERM');
}
