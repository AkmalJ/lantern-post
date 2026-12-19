// LANTERN POST playtest: real CDP mouse clicks and key events through
// board -> garage preview -> Buy & Fit -> refit -> fly, cockpit/flaps/
// pause/mute checks, then an input-state autopilot that steps the real
// flight model (headless SwiftShader runs in slow motion, so wall-clock
// flying alone cannot finish a sortie; the autopilot sets the same
// mouse/key state a player would and steps LP.updateFlight).
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = process.env.CHROME ||
  `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`;
const mime = { '.html': 'text/html', '.js': 'text/javascript' };
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const file = path.join(root, 'game', url.pathname === '/' ? 'index.html' : url.pathname);
    res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'text/plain' });
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const chrome = spawn(CHROME, [
  '--headless', '--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader',
  '--remote-debugging-port=0', '--window-size=1280,720', 'about:blank'
], { stdio: ['ignore', 'pipe', 'pipe'] });
let wsUrl = null;
await new Promise((resolve, reject) => {
  let buf = '';
  chrome.stderr.on('data', d => {
    buf += d;
    const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
    if (m) { wsUrl = m[1]; resolve(); }
  });
  setTimeout(() => reject(new Error('chrome start timeout')), 20000);
});
const browser = new WebSocket(wsUrl);
await new Promise(r => browser.addEventListener('open', r, { once: true }));
let msgId = 0; const pending = new Map(); const pageErrors = [];
browser.addEventListener('message', e => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') pageErrors.push(JSON.stringify(m.params).slice(0, 300));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    pageErrors.push('console: ' + JSON.stringify(m.params.args).slice(0, 300));
  }
});
const send = (method, params = {}) => new Promise(resolve => {
  const id = ++msgId; pending.set(id, resolve);
  browser.send(JSON.stringify({ id, method, params }));
});
const target = await send('Target.createTarget', { url: 'about:blank' });
const session = await send('Target.attachToTarget',
  { targetId: target.result.targetId, flatten: true });
const sessionId = session.result.sessionId;
const ssend = (method, params = {}) => new Promise(resolve => {
  const id = ++msgId; pending.set(id, resolve);
  browser.send(JSON.stringify({ id, method, params, sessionId }));
});
await ssend('Page.enable'); await ssend('Runtime.enable');
await ssend('Emulation.setDeviceMetricsOverride',
  { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function evaluate(expression) {
  const r = await ssend('Runtime.evaluate',
    { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 500));
  return r.result?.result?.value;
}
const state = () => evaluate('window.__LP.debugState()');
async function click(x, y, label) {
  await ssend('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await sleep(120);
  await ssend('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await ssend('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  await sleep(450);
  const s = await state();
  console.log(`click ${label} (${x},${y}) -> screen=${s.screen} stamps=${s.stamps} plane=${s.planeId} preview=${s.previewPlaneId}`);
  return s;
}
async function key(code, label) {
  await ssend('Input.dispatchKeyEvent', { type: 'keyDown', code, key: code.replace('Key', '').replace('Digit', '') });
  await sleep(90);
  await ssend('Input.dispatchKeyEvent', { type: 'keyUp', code, key: code.replace('Key', '').replace('Digit', '') });
  await sleep(350);
  const s = await state();
  console.log(`key ${label} -> camera=${s.camera} flaps=${s.flaps} paused=${s.paused} muted=${s.muted} gain=${s.masterGain} phase=${s.phase}`);
  return s;
}

await ssend('Page.navigate', { url: `http://127.0.0.1:${port}/index.html` });
await evaluate(`new Promise(res => { const c = () => window.__LP && window.__LP.ctx
  ? requestAnimationFrame(() => setTimeout(res, 400)) : setTimeout(c, 60); c(); })`);
let s = await state();
console.log('boot', JSON.stringify(s));
await click(640, 335, 'SORTIE BOARD');
await click(884, 595, 'PLANE GARAGE (board)');
s = await click(182, 341, 'preview Sungai Heron card');
console.log('preview stats', JSON.stringify(s.stats));
s = await click(640, 636, 'BUY & FIT Heron');
console.log(`after buy: stamps=${s.stamps} planeId=${s.planeId} tank=${s.tank} owned=${s.ownedPlanes}`);
await click(640, 691, 'REFITS (garage)');
s = await click(240, 225, 'buy Dawn-Tuned Kestrel refit');
console.log(`after refit: stamps=${s.stamps} fitted=${JSON.stringify(s.fittedRefits)} power=${s.stats.power}`);
s = await click(1086, 665, 'FLY SORTIE (refits)');
console.log(`fly: screen=${s.screen} phase=${s.phase} fuel=${s.fuel} tank=${s.tank}`);
await key('KeyC', 'C cockpit');
await key('KeyF', 'F flaps');
await key('KeyP', 'P pause');
s = await click(640, 385, 'RESUME');
await key('KeyM', 'M mute');
s = await state();
console.log(`mute check: muted=${s.muted} masterGain=${s.masterGain} (must be exactly 0)`);
await key('KeyM', 'M unmute');
await key('KeyC', 'C chase');
await key('KeyF', 'F flaps up');

// Autopilot: set the same mouse/key input state a player sets, step the
// real flight model in chunks, answer the decision with a real key event.
const autopilotChunk = `(() => {
  const LP = window.__LP, S = LP.S, p = S.plane;
  const clamp = LP.clamp;
  for (let i = 0; i < 360; i++) {
    if (S.screen !== 'fly' || S.phase === 'done' || S.phase === 'crashed') break;
    if (S.decision === 'pending') break;
    const next = LP.nextGate();
    const resolved = S.gates.filter(g => g.state !== 'todo').length;
    let tx, ty, tz, throttleTarget = 0.8;
    S._apDropSteps = S._apDropSteps || 0;
    if (S.phase === 'roll') { tx = 0; ty = 130; tz = -700; throttleTarget = 1; }
    else if (resolved === 2 && S.pouchesLeft === 2 && S._apDropSteps < 1100) {
      // detour over the first drop green before gate 3
      S._apDropSteps++;
      tx = LP.DROPS[0].x; ty = 150; tz = LP.DROPS[0].z + 60;
    } else if (resolved >= 4 && S.pouchesLeft >= 1 && S._apDropSteps < 2200) {
      S._apDropSteps++;
      const dr = S.pouchesLeft === 2 ? LP.DROPS[0] : LP.DROPS[1];
      tx = dr.x; ty = 145; tz = dr.z + 60;
    } else if (next) {
      // aim at an approach point south of the ring, then the ring itself
      const distGate = Math.hypot(next.x - p.x, next.z - p.z);
      tx = next.x; ty = next.y; tz = distGate > 330 ? next.z + 240 : next.z;
    }
    else if (p.z < -2620 || S._apGoAround) {
      // overshot the strip: go around and re-align from the south
      S._apGoAround = p.z < -1700;
      tx = 0; ty = 150; tz = -1500; throttleTarget = 0.72; S.flaps = false;
    } else {
      // far aim point keeps heading honest; glide down to touchdown,
      // holding height until roughly on the centreline
      tx = 0; tz = -2780;
      ty = p.z > -2420 ? Math.max(6, (-2420 - p.z) * 0.075 + 6) : 6;
      if (Math.abs(p.x) > 45) ty = Math.max(ty, 32);
      throttleTarget = p.z > -1900 ? 0.42 : 0.24;
      S.flaps = p.z < -1750;
    }
    const desired = Math.atan2(tx - p.x, -(tz - p.z));
    let err = desired - p.heading;
    while (err > Math.PI) err -= Math.PI * 2;
    while (err < -Math.PI) err += Math.PI * 2;
    S.mouse.x = 640 + clamp(err * 1.7, -1, 1) * 520;
    const altErr = ty - p.y;
    S.mouse.y = 360 - clamp(altErr / 20, -1, 1) * 270;
    S.keys['KeyW'] = p.throttle < throttleTarget - 0.03;
    S.keys['KeyS'] = p.throttle > throttleTarget + 0.03;
    const lead = LP.predictedDropLanding();
    if (lead && S.pouchesLeft > 0) {
      for (const dr of LP.DROPS) {
        if (Math.hypot(lead.x - dr.x, lead.z - dr.z) < 95) { LP.dropPouch(); break; }
      }
    }
    S.time += 1 / 30;
    LP.updateFlight(1 / 30);
  }
  return LP.debugState();
})()`;
let simChunks = 0;
for (; simChunks < 26; simChunks++) {
  s = await evaluate(autopilotChunk);
  console.log(`autopilot chunk ${simChunks}: phase=${s.phase} airborne=${s.airborne} speed=${s.speed} alt=${s.altitude} x=${s.x} z=${s.z} hdg=${s.heading} pitch=${s.pitch} vy=${s.vy} thr=${s.throttle} gates=${s.gatesHit} mail=${s.mailDone} pouches=${s.pouchesLeft} decision=${s.decision} windMul=${s.windMul} fuel=${s.fuel} screen=${s.screen} grade=${s.grade}`);
  if (s.decision === 'pending') {
    await key('Digit2', '2 PUSH decision');
    s = await state();
    console.log(`decision answered: decision=${s.decision} windMul=${s.windMul}`);
  }
  if (s.screen !== 'fly' || s.phase === 'done' || s.phase === 'crashed') break;
}
s = await state();
console.log('final', JSON.stringify(s));
console.log('page errors:', pageErrors.length ? pageErrors : 'none');
chrome.kill(); server.close();
process.exit(pageErrors.length ? 1 : 0);
