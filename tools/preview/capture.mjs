/* Frame capture for the README preview GIF.
 *
 *   node tools/preview/capture.mjs --interval 80 --total 7200
 *
 * Launches an isolated headless Edge, loads shell.html through CDP, reloads it
 * once the socket is attached (so the timeline always starts from frame zero),
 * then screenshots at a fixed cadence. PNG frames land in tools/preview/frames.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';

const here = path.dirname(fileURLToPath(import.meta.url));
const shellPath = path.join(here, 'shell.html');
const frameDir = path.join(here, 'frames');
const profileDir = path.join(here, '.edge-profile');

const args = process.argv.slice(2);
function arg(name, fallback) {
  const i = args.indexOf('--' + name);
  return i === -1 ? fallback : args[i + 1];
}
const interval = Number(arg('interval', 70));
const total = Number(arg('total', 7200));
const width = Number(arg('width', 1280));
const height = Number(arg('height', 800));
const dsf = Number(arg('dsf', 2));
const stillAt = arg('still', null) === null ? null : Number(arg('still', 5200));
const port = Number(arg('port', 9333));
const attachOnly = arg('attach', null) !== null;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function findBrowser() {
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ];
  const hit = candidates.find((p) => existsSync(p));
  if (!hit) throw new Error('no Edge/Chrome found');
  return hit;
}

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url + ' -> ' + res.status);
  return res.json();
}

async function waitForTarget(timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const list = await getJson('http://127.0.0.1:' + port + '/json/list');
      const page = list.find((t) => t.type === 'page' && /shell\.html/.test(t.url)) ||
        list.find((t) => t.type === 'page' && !/^(edge|chrome|devtools|chrome-extension):/.test(t.url));
      if (page && page.webSocketDebuggerUrl) return page;
    } catch {
      /* browser not up yet */
    }
    await sleep(150);
  }
  throw new Error('CDP target did not appear');
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl, { maxPayload: 256 * 1024 * 1024 });
    ws.once('open', () => resolve(ws));
    ws.once('error', reject);
  });
}

function rpc(ws, onEvent) {
  let id = 0;
  const pending = new Map();
  const events = [];
  ws.on('message', (buf) => {
    const msg = JSON.parse(String(buf));
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    } else if (msg.method) {
      events.push(msg.method);
      if (onEvent) onEvent(msg);
    }
  });
  return {
    events,
    send(method, params) {
      const mid = ++id;
      return new Promise((resolve, reject) => {
        pending.set(mid, { resolve, reject });
        ws.send(JSON.stringify({ id: mid, method, params: params || {} }));
      });
    },
  };
}

async function main() {
  rmSync(frameDir, { recursive: true, force: true });
  mkdirSync(frameDir, { recursive: true });
  for (const f of args) void f;

  let child = null;
  if (!attachOnly) {
    rmSync(profileDir, { recursive: true, force: true });
    const browser = findBrowser();
    const fileUrl = 'file:///' + shellPath.replace(/\\/g, '/').replace(/ /g, '%20');
    child = spawn(browser, [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-features=Translate,MediaRouter',
      '--autoplay-policy=no-user-gesture-required',
      '--window-size=' + width + ',' + height,
      '--remote-debugging-port=' + port,
      '--user-data-dir=' + profileDir,
      fileUrl,
    ], { stdio: 'ignore' });
  }

  const cleanup = () => {
    try { if (child) child.kill(); } catch { /* already gone */ }
    if (!attachOnly) {
      setTimeout(() => { try { rmSync(profileDir, { recursive: true, force: true }); } catch { /* locked */ } }, 600);
    }
  };
  process.on('exit', cleanup);

  try {
    const target = await waitForTarget(15000);
    const ws = await connect(target.webSocketDebuggerUrl);
    const svgBody = readFileSync(path.join(here, '../../docs/sample-image.svg')).toString('base64');
    const cdp = rpc(ws, (msg) => {
      if (msg.method !== 'Fetch.requestPaused') return;
      const { requestId, request } = msg.params;
      const reply = /sample-image\.svg/.test(request.url)
        ? cdp.send('Fetch.fulfillRequest', {
          requestId,
          responseCode: 200,
          responseHeaders: [
            { name: 'Content-Type', value: 'image/svg+xml' },
            { name: 'Cache-Control', value: 'no-store' },
          ],
          body: svgBody,
        })
        : cdp.send('Fetch.continueRequest', { requestId });
      reply.catch(() => {});
    });

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Fetch.enable', {
      patterns: [{ urlPattern: '*sample-image.svg*', requestStage: 'Request' }],
    });
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor: dsf, mobile: false,
    });

    const loaded = new Promise((resolve) => {
      const timer = setTimeout(resolve, 4000);
      const check = setInterval(() => {
        if (cdp.events.includes('Page.loadEventFired')) {
          clearInterval(check);
          clearTimeout(timer);
          resolve();
        }
      }, 30);
    });
    await cdp.send('Page.reload', { ignoreCache: true });
    await loaded;

    if (stillAt !== null) {
      await sleep(stillAt);
      const shot = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
      const file = path.join(here, 'still.png');
      writeFileSync(file, Buffer.from(shot.data, 'base64'));
      console.log('still ->', file);
      ws.close();
      if (child) child.kill();
      return;
    }

    const evaluate = async (expression) => {
      const r = await cdp.send('Runtime.evaluate', { expression, returnByValue: true });
      return r.result ? r.result.value : undefined;
    };

    // The page sets window.__ASK__ at timeline marks; answer with a real mouse
    // click at the element's centre so React sees a trusted event.
    const CLICK_TARGETS = {
      flash: ['.dsa-flash', 0, 0],
      check: ['.dsa-check-item', 2, 14],
      option: ['.dsa-opt-card', 1, 0],
    };
    async function answerAsk() {
      const ask = await evaluate('window.__ASK__ || ""');
      if (!ask) return;
      await evaluate('window.__ASK__ = ""');
      const spec = CLICK_TARGETS[ask];
      if (!spec) return;
      if (ask === 'check') {
        // Tick every unchecked item; verify after each click and retry once if
        // a click was swallowed mid-scroll.
        for (let attempt = 0; attempt < 3; attempt += 1) {
          const left = await evaluate(`document.querySelectorAll('.dsa-check-item input:not(:checked)').length`);
          if (!left) break;
          const spot = await evaluate(`(() => {
            const el = document.querySelector('.dsa-check-item input:not(:checked)');
            if (!el) return null;
            el.scrollIntoView({ block: 'nearest' });
            const r = el.getBoundingClientRect();
            return JSON.stringify({ x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) });
          })()`);
          if (!spot) break;
          const p2 = JSON.parse(spot);
          for (const type of ['mousePressed', 'mouseReleased']) {
            await cdp.send('Input.dispatchMouseEvent', { type, x: p2.x, y: p2.y, button: 'left', clickCount: 1 });
          }
          await sleep(220);
        }
        return;
      }
      const sel = spec[0], idx = spec[1], dx = spec[2];
      const pos = await evaluate(`(() => {
        const el = document.querySelectorAll(${JSON.stringify(sel)})[${idx}];
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return JSON.stringify({ x: Math.round(r.left + ${dx} + (${dx} ? 0 : r.width / 2)), y: Math.round(r.top + r.height / 2) });
      })()`);
      if (!pos) return;
      const { x, y } = JSON.parse(pos);
      const hit = await evaluate(`(() => { const e = document.elementFromPoint(${x}, ${y}); return e ? e.tagName + '.' + e.className + ' | ' + (e.textContent || '').slice(0, 40) : 'none'; })()`);
      console.log('click ' + ask + ' @' + x + ',' + y + ' -> ' + hit);
      for (const type of ['mousePressed', 'mouseReleased']) {
        await cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
      }
    }

    const start = Date.now();
    let i = 0;
    const stamps = [];
    while (Date.now() - start < total) {
      await answerAsk();
      const shot = await cdp.send('Page.captureScreenshot', {
        format: 'png', fromSurface: true, optimizeForSpeed: true,
      });
      const name = 'f' + String(i).padStart(4, '0') + '.png';
      writeFileSync(path.join(frameDir, name), Buffer.from(shot.data, 'base64'));
      stamps.push(Date.now() - start);
      writeFileSync(path.join(frameDir, 'stamps.json'), JSON.stringify(stamps));
      i += 1;
      const nextAt = start + i * interval;
      const wait = nextAt - Date.now();
      if (wait > 0) await sleep(wait);
    }
    console.log(JSON.stringify({ frames: i, ms: Date.now() - start, interval, lastStamp: stamps[stamps.length - 1] }));
    ws.close();
    if (child) child.kill();
  } finally {
    setTimeout(cleanup, 100);
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
