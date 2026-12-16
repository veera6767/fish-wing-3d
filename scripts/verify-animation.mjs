import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const targetUrl = process.argv[2] || 'http://127.0.0.1:4173/fish-wing-3d/';
const outDir = path.resolve(process.argv[3] || './verify-screenshots');
const profileDir = path.join(outDir, '.chrome-profile');
fs.mkdirSync(profileDir, { recursive: true });

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error('Could not find Chrome executable. Set CHROME_PATH.');
}

const chromePath = findChrome();
const port = 9240;

const chrome = spawn(
  chromePath,
  [
    '--headless=new',
    '--window-size=1440,900',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`,
    '--enable-webgl',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank',
  ],
  { stdio: 'ignore' }
);

async function getWsUrl() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      const list = await res.json();
      const page = list.find((t) => t.type === 'page');
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Timed out waiting for Chrome DevTools');
}

const report = {
  targetUrl,
  consoleErrors: [],
  consoleWarnings: [],
  exceptions: [],
  failedRequests: [],
  stlLoads: 0,
  sweeps: {},
  checks: {},
};

let msgId = 0;
const pending = new Map();

try {
  const wsUrl = await getWsUrl();
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve);
    ws.addEventListener('error', reject);
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++msgId;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

  ws.addEventListener('message', (ev) => {
    const data = JSON.parse(ev.data);
    if (data.id && pending.has(data.id)) {
      const { resolve, reject } = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) reject(new Error(JSON.stringify(data.error)));
      else resolve(data.result);
      return;
    }
    if (data.method === 'Runtime.consoleAPICalled') {
      const text = data.params.args.map((a) => a.value ?? a.description).join(' ');
      if (data.params.type === 'error') report.consoleErrors.push(text);
      else if (data.params.type === 'warning') report.consoleWarnings.push(text);
    } else if (data.method === 'Runtime.exceptionThrown') {
      report.exceptions.push(data.params.exceptionDetails.text);
    } else if (data.method === 'Log.entryAdded') {
      const e = data.params.entry;
      if (e.level === 'error') report.consoleErrors.push(e.text);
      else if (e.level === 'warning' && e.source !== 'rendering') report.consoleWarnings.push(e.text);
    } else if (data.method === 'Network.responseReceived') {
      const r = data.params.response;
      if (r.url.includes('.stl')) report.stlLoads++;
      if (r.status >= 400) report.failedRequests.push({ url: r.url, status: r.status });
    }
  });

  async function snap(name) {
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(outDir, name), Buffer.from(data, 'base64'));
  }

  async function evalExpr(expression) {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true });
    return r.result?.value;
  }

  async function setServo(deg) {
    await evalExpr(`(() => {
      const sl = document.querySelector('input[aria-label="Servo angle"]');
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(sl, '${deg}');
      sl.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await new Promise((r) => setTimeout(r, 120));
  }

  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });

  await send('Page.navigate', { url: targetUrl });
  await new Promise((r) => setTimeout(r, 5000));

  const stlCountBeforeSweep = report.stlLoads;
  const angles = [0, 15, 30, 45, 60, 75, 90, 75, 60, 45, 30, 15, 0];

  for (const design of ['wind-tunnel', 'original']) {
    if (design === 'original') {
      await evalExpr(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Original box fuselage')?.click()`);
      await new Promise((r) => setTimeout(r, 1000));
    }

    report.sweeps[design] = [];
    for (let i = 0; i < angles.length; i++) {
      const a = angles[i];
      await setServo(a);
      const state = await evalExpr(`(() => {
        const dbg = window.__WING_DEBUG__ ? window.__WING_DEBUG__() : null;
        const header = document.querySelector('header')?.innerText || '';
        const spanMatch = header.match(/SPAN\\s*\\n?\\s*(\\d+ mm)/);
        return {
          requested: ${a},
          slVal: document.querySelector('input[aria-label="Servo angle"]')?.value,
          spanText: spanMatch ? spanMatch[1] : null,
          hasNaN: dbg ? dbg.hasNaN : null
        };
      })()`);
      report.sweeps[design].push(state);
      if (state.hasNaN) throw new Error(`NaN geometry detected in ${design} at ${a}°`);
      if (a === 0 && state.spanText !== '14 mm') throw new Error(`Expected 14 mm at 0°, got ${state.spanText}`);
      if (a === 90 && state.spanText !== '314 mm') throw new Error(`Expected 314 mm at 90°, got ${state.spanText}`);

      if (a === 0 || a === 45 || a === 90) {
        const dir = i <= 6 ? 'up' : 'down';
        await snap(`${design}_${dir}_${a}.png`);
      }
    }
  }

  // Ensure sweeping wind-tunnel did NOT re-fetch STLs
  await evalExpr(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Wind-tunnel fuselage')?.click()`);
  await new Promise((r) => setTimeout(r, 1500));
  const stlBeforeSlider = report.stlLoads;
  await setServo(15);
  await setServo(60);
  await setServo(90);
  const stlAfterSlider = report.stlLoads;
  report.checks.stlStableDuringServoSweep = stlBeforeSlider === stlAfterSlider && stlCountBeforeSweep === 2;

  // Test Auto-cycle smooth start from 0 deg (must stay near 0 right after enabling, no jump)
  await setServo(0);
  await evalExpr(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Auto-cycle'))?.click()`);
  await new Promise((r) => setTimeout(r, 120));
  const autoStartVal = Number(await evalExpr(`document.querySelector('input[aria-label="Servo angle"]')?.value`));
  await new Promise((r) => setTimeout(r, 1100));
  const autoMidVal = Number(await evalExpr(`document.querySelector('input[aria-label="Servo angle"]')?.value`));
  await evalExpr(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Auto-cycle'))?.click()`);
  report.checks.autoCycleSmooth = { autoStartVal, autoMidVal, noInitialJump: autoStartVal < 20, advanced: autoMidVal > autoStartVal };

  // Test Close (0 deg) button completes cleanly + slider interrupt
  await setServo(90);
  await evalExpr(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Close (0°)'))?.click()`);
  let afterCloseVal = 90;
  for (let i = 0; i < 65; i++) {
    await new Promise((r) => setTimeout(r, 150));
    afterCloseVal = Number(await evalExpr(`document.querySelector('input[aria-label="Servo angle"]')?.value`));
    if (afterCloseVal === 0) break;
  }
  report.checks.closeButtonCompleted = afterCloseVal === 0;

  // Test slider interrupts Open button
  await evalExpr(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Open (90°)'))?.click()`);
  await new Promise((r) => setTimeout(r, 180));
  await setServo(32);
  await new Promise((r) => setTimeout(r, 400));
  report.checks.sliderCancelsButton = Number(await evalExpr(`document.querySelector('input[aria-label="Servo angle"]')?.value`)) === 32;

  // Test Explode -> Collapse completes cleanly to 0
  await evalExpr(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('EXPLODED VIEW'))?.click()`);
  let exp1 = 0;
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 150));
    exp1 = await evalExpr(`window.__WING_DEBUG__().explode`);
    if (exp1 > 0.95) break;
  }
  await evalExpr(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('COLLAPSE'))?.click()`);
  let exp0 = 1;
  for (let i = 0; i < 25; i++) {
    await new Promise((r) => setTimeout(r, 150));
    exp0 = await evalExpr(`window.__WING_DEBUG__().explode`);
    if (exp0 === 0) break;
  }
  report.checks.explodeAndCollapse = { exp1, exp0, cleanCollapse: exp0 < 0.01 };

  // Test 20 consecutive design switches for geometry/texture leak check
  const memBefore = await evalExpr(`window.__WING_DEBUG__().geometries`);
  for (let k = 0; k < 20; k++) {
    const label = k % 2 === 0 ? 'Original box fuselage' : 'Wind-tunnel fuselage';
    await evalExpr(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === '${label}')?.click()`);
    await new Promise((r) => setTimeout(r, 120));
  }
  await new Promise((r) => setTimeout(r, 800));
  const memAfter = await evalExpr(`window.__WING_DEBUG__().geometries`);
  report.checks.switchLeakCheck = { memBefore, memAfter, bounded: memAfter <= memBefore + 6 };

  ws.close();
} finally {
  chrome.kill();
}

console.log(JSON.stringify(report, null, 2));

if (
  report.consoleErrors.length > 0 ||
  report.consoleWarnings.length > 0 ||
  report.exceptions.length > 0 ||
  report.failedRequests.length > 0 ||
  !report.checks.stlStableDuringServoSweep ||
  !report.checks.autoCycleSmooth?.noInitialJump ||
  !report.checks.autoCycleSmooth?.advanced ||
  !report.checks.closeButtonCompleted ||
  !report.checks.sliderCancelsButton ||
  !report.checks.explodeAndCollapse?.cleanCollapse ||
  !report.checks.switchLeakCheck?.bounded
) {
  process.exit(1);
}
