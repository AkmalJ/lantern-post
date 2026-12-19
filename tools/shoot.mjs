// LANTERN POST screenshot tool: serves game/ locally, drives headless
// Chromium over CDP, captures the four entry frames as 1280x720 JPEGs
// at or under 262144 bytes each, plus optional menu screens.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = process.env.CHROME ||
  `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`;

const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let file = path.join(root, 'game', url.pathname === '/' ? 'index.html' : url.pathname);
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const chrome = spawn(CHROME, [
  '--headless', '--disable-gpu-sandbox', '--no-sandbox', '--use-gl=swiftshader',
  '--enable-unsafe-swiftshader', '--remote-debugging-port=0',
  '--window-size=1280,720', '--hide-scrollbars', 'about:blank'
], { stdio: ['ignore', 'pipe', 'pipe'] });
let wsUrl = null;
await new Promise((resolve, reject) => {
  let buf = '';
  chrome.stderr.on('data', d => {
    buf += d;
    const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
    if (m) { wsUrl = m[1]; resolve(); }
  });
  setTimeout(() => reject(new Error('chrome did not start: ' + buf)), 20000);
});
// browser-level WS -> create target
const browser = new WebSocket(wsUrl);
await new Promise(r => browser.addEventListener('open', r, { once: true }));
let msgId = 0; const pending = new Map();
browser.addEventListener('message', e => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
});
const send = (method, params = {}) => new Promise(resolve => {
  const id = ++msgId; pending.set(id, resolve);
  browser.send(JSON.stringify({ id, method, params }));
});
const target = await send('Target.createTarget', { url: 'about:blank' });
const targetId = target.result.targetId;
const session = await send('Target.attachToTarget', { targetId, flatten: true });
const sessionId = session.result.sessionId;
const ssend = (method, params = {}) => new Promise(resolve => {
  const id = ++msgId; pending.set(id, resolve);
  browser.send(JSON.stringify({ id, method, params, sessionId }));
});
await ssend('Page.enable');
await ssend('Runtime.enable');
await ssend('Emulation.setDeviceMetricsOverride',
  { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

async function evaluate(expression) {
  const r = await ssend('Runtime.evaluate',
    { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails));
  return r.result?.result?.value;
}
async function shoot(query, outFile) {
  await ssend('Page.navigate', { url: `http://127.0.0.1:${port}/index.html?${query}` });
  await evaluate(`new Promise(res => {
    const check = () => window.__LP && window.__LP.ctx
      ? requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(res, 1300)))
      : setTimeout(check, 60);
    check();
  })`);
  for (const quality of [84, 78, 72, 66, 60, 54]) {
    const shot = await ssend('Page.captureScreenshot',
      { format: 'jpeg', quality, captureBeyondViewport: false });
    const buf = Buffer.from(shot.result.data, 'base64');
    if (buf.length <= 262144 || quality === 54) {
      await writeFile(outFile, buf);
      console.log(`${path.basename(outFile)} ${buf.length} bytes q${quality}`);
      return buf.length;
    }
  }
}

const shotsDir = path.join(root, 'screenshots');
await mkdir(shotsDir, { recursive: true });
await shoot('shot=1', path.join(shotsDir, '1-cover-winding-mail-run.jpg'));
await shoot('shot=2', path.join(shotsDir, '2-cockpit-approach.jpg'));
await shoot('shot=3', path.join(shotsDir, '3-bank-decision.jpg'));
await shoot('shot=4', path.join(shotsDir, '4-dusk-mail-away.jpg'));
if (process.argv.includes('--screens')) {
  const dir = '/tmp/lantern-post-screens';
  await mkdir(dir, { recursive: true });
  for (const s of ['title', 'board', 'garage', 'refits', 'howto', 'turnaround', 'recorder']) {
    await shoot(`screen=${s}`, path.join(dir, `${s}.jpg`));
  }
}
chrome.kill();
server.close();
process.exit(0);
