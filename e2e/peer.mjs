// Launches a packaged PairKit, joins a room through the real UI over the
// Chrome DevTools Protocol, and waits until the call connects.
// Usage: node e2e/peer.mjs <exe> <port> <room> <camera|nocamera> <waitSec> <out.png>
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const [exe, port, room, cameraMode, waitSec, outPng, holdSec = '15'] = process.argv.slice(2);
const log = (...a) => console.log(`[${room}:${port}]`, ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const app = spawn(
  exe,
  [
    `--remote-debugging-port=${port}`,
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
    `--user-data-dir=${mkdtempSync(path.join(tmpdir(), 'pairkit-'))}`,
  ],
  { stdio: 'ignore' },
);

let target;
for (let i = 0; i < 60 && !target; i++) {
  await sleep(1000);
  try {
    const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    target = list.find((t) => t.type === 'page');
  } catch {}
}
if (!target) throw new Error('no page target');

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let nextId = 1;
const pending = new Map();
ws.onmessage = (e) => {
  const msg = JSON.parse(e.data);
  if (pending.has(msg.id)) pending.get(msg.id)(msg.result), pending.delete(msg.id);
};
const send = (method, params = {}) =>
  new Promise((r) => {
    const id = nextId++;
    pending.set(id, r);
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) =>
  (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }))
    ?.result?.value;
const waitFor = async (expression, seconds) => {
  for (let i = 0; i < seconds * 2; i++) {
    if (await evaluate(expression)) return true;
    await sleep(500);
  }
  return false;
};

await waitFor(`!!document.querySelector('.lobby input')`, 30);
await evaluate(`(() => {
  localStorage.setItem('pairkit:always-preview-camera', 'false');
  const input = document.querySelector('.lobby input');
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(room)});
  input.dispatchEvent(new Event('input', { bubbles: true }));
  document.querySelector('.lobby-join').click();
})()`);
log('joined');

if (cameraMode === 'camera') {
  await waitFor(`!!document.querySelector('[aria-label="카메라 켜기"]')`, 30);
  await evaluate(`document.querySelector('[aria-label="카메라 켜기"]').click()`);
  log('camera clicked');
  await sleep(5000);
  log('diag', JSON.stringify(await evaluate(`(async () => {
    const devices = await navigator.mediaDevices.enumerateDevices();
    let gum;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: true });
      gum = s.getVideoTracks().map((t) => t.label + ' ' + JSON.stringify(t.getSettings()));
      s.getTracks().forEach((t) => t.stop());
    } catch (e) { gum = 'error ' + e.name + ': ' + e.message; }
    let access;
    try { access = await window.desktop?.requestMediaAccess?.('camera'); } catch (e) { access = 'error ' + e.message; }
    return {
      devices: devices.map((d) => d.kind + ':' + d.label),
      gum, access, desktopApi: Object.keys(window.desktop ?? {}),
      toasts: [...document.querySelectorAll('[role=alert],[role=status],.toast')].map((e) => e.innerText),
      buttons: [...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')),
    };
  })()`)));
}

const connected = await waitFor(
  `document.querySelector('.call-timer')?.dataset.unstable === 'false'`,
  Number(waitSec),
);
log('connected:', connected);
if (connected && process.platform === 'win32') {
  // Screen share with the computer's sound, through the picker UI first.
  await evaluate(`document.querySelector('[aria-label="화면 공유"]')?.click()`);
  const pickerHasAudio = await waitFor(`document.body.innerText.includes('컴퓨터 소리도 공유')`, 15);
  await sleep(1000);
  const pickerShot = await send('Page.captureScreenshot', { format: 'png' });
  if (pickerShot?.data) writeFileSync(outPng.replace('.png', '-picker.png'), Buffer.from(pickerShot.data, 'base64'));
  await evaluate(`document.querySelector('dialog [aria-label="닫기"]')?.click()`);
  log('picker shows system audio option:', pickerHasAudio);
  log('share', JSON.stringify(await evaluate(`(async () => {
    const list = await window.desktop.getScreenSources();
    const screen = list.sources.find((s) => s.kind === 'screen');
    await window.desktop.chooseScreenSource(screen.id, true);
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, restrictOwnAudio: true },
      });
      const audio = stream.getAudioTracks().map((t) => ({ label: t.label, readyState: t.readyState, settings: t.getSettings() }));
      stream.getTracks().forEach((t) => t.stop());
      return { canShareSystemAudio: list.canShareSystemAudio, permission: list.permission, sources: list.sources.length,
        supportsRestrictOwnAudio: !!navigator.mediaDevices.getSupportedConstraints().restrictOwnAudio, audio };
    } catch (e) { return { canShareSystemAudio: list.canShareSystemAudio, error: e.name + ': ' + e.message }; }
  })()`)));
}
if (connected) await sleep(Number(holdSec) * 1000);

const report = await evaluate(`({
  status: document.querySelector('.call-status')?.innerText ?? null,
  timer: document.querySelector('.call-timer')?.innerText ?? null,
  videos: [...document.querySelectorAll('video')].map((v) => ({
    className: v.className, width: v.videoWidth, height: v.videoHeight,
    readyState: v.readyState, playing: !v.paused,
  })),
})`);
log(JSON.stringify(report));
const shot = await send('Page.captureScreenshot', { format: 'png' });
if (shot?.data) writeFileSync(outPng, Buffer.from(shot.data, 'base64'));
app.kill();
process.exit(connected ? 0 : 1);
