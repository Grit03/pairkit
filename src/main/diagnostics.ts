import {
  app,
  clipboard,
  ipcMain,
  shell,
  systemPreferences,
  type IpcMainEvent,
  type IpcMainInvokeEvent,
  type WebContentsConsoleMessageEventParams,
} from 'electron';
import type { LogLevel } from 'electron-log';
import log from 'electron-log/main';
import { open } from 'node:fs/promises';
import { createFloodGate } from './floodGate';

// Main-process half of diagnostics: one log file per computer, holding the
// app's own events and everything the call window prints to its console.
// When a call goes wrong, the user copies the report (or opens the folder)
// and sends it over a messenger: no server, no DevTools needed.
// File: ~/Library/Logs/PairKit/main.log (macOS),
// %APPDATA%\PairKit\logs\main.log (Windows).
// https://github.com/megahertz/electron-log

// When the file passes this, it is renamed to main.old.log and a new one
// starts, so at most twice this stays on disk.
const MAX_LOG_BYTES = 5 * 1024 * 1024;
// The copied report keeps only the end of the log: long enough for the last
// call, short enough to paste into a messenger.
const REPORT_TAIL_BYTES = 100 * 1024;

const getLogPath = () => log.transports.file.getFile().path;

type MediaAccessType = Parameters<
  typeof systemPreferences.getMediaAccessStatus
>[0];

// The OS permissions that decide whether camera, mic or screen frames exist,
// per platform that has them (Linux has none).
// https://www.electronjs.org/docs/latest/api/system-preferences#systempreferencesgetmediaaccessstatusmediatype-windows-macos
const MEDIA_ACCESS_TYPES: Partial<
  Record<NodeJS.Platform, readonly MediaAccessType[]>
> = {
  darwin: ['camera', 'microphone', 'screen'],
  win32: ['camera', 'microphone'],
};

const getMediaPermissions = () =>
  Object.fromEntries(
    (MEDIA_ACCESS_TYPES[process.platform] ?? []).map((type) => [
      type,
      systemPreferences.getMediaAccessStatus(type),
    ]),
  );

// getGPUInfo is typed as unknown: its shape depends on the GPU and driver.
const hasGpuDevices = (info: unknown): info is { gpuDevice: unknown[] } =>
  typeof info === 'object' &&
  info !== null &&
  'gpuDevice' in info &&
  Array.isArray(info.gpuDevice);

// Which GPU and driver: hardware video encoders and decoders depend on both.
// https://www.electronjs.org/docs/latest/api/app#appgetgpuinfoinfotype
const getGpuDevices = () =>
  app.getGPUInfo('basic').then(
    (info) => (hasGpuDevices(info) ? info.gpuDevice : []),
    (error: unknown) => `unavailable: ${String(error)}`,
  );

// The page's console levels, as electron-log names them.
const LOG_LEVEL_OF_CONSOLE = {
  error: 'error',
  warning: 'warn',
  info: 'info',
  debug: 'debug',
} as const satisfies Record<
  WebContentsConsoleMessageEventParams['level'],
  LogLevel
>;

const describeEnvironment = async () => ({
  app: `${app.getName()} ${app.getVersion()}${app.isPackaged ? '' : ' (dev)'}`,
  os: `${process.platform} ${process.getSystemVersion()} ${process.arch}`,
  electron: process.versions.electron,
  chrome: process.versions.chrome,
  permissions: getMediaPermissions(),
  // 'enabled', 'disabled_software', ... per feature (video_decode, ...).
  gpuFeatures: app.getGPUFeatureStatus(),
  gpuDevices: await getGpuDevices(),
});

// The last `bytes` of the file, starting at a whole line.
const readLogTail = async (path: string, bytes: number) => {
  const file = await open(path, 'r');
  try {
    const { size } = await file.stat();
    const start = Math.max(0, size - bytes);
    const buffer = Buffer.alloc(size - start);
    await file.read(buffer, 0, buffer.length, start);
    const text = buffer.toString('utf8');
    return start === 0 ? text : text.slice(text.indexOf('\n') + 1);
  } finally {
    await file.close();
  }
};

const buildReport = async () => {
  const path = getLogPath();
  const tail = await readLogTail(path, REPORT_TAIL_BYTES).catch(
    (error: unknown) => `(로그를 읽지 못했어요: ${String(error)})`,
  );
  return [
    'PairKit 진단 정보',
    `만든 시각: ${new Date().toISOString()}`,
    `로그 파일: ${path}`,
    JSON.stringify(await describeEnvironment(), null, 2),
    '--- 최근 로그 ---',
    tail,
  ].join('\n');
};

// Call once, before the app is ready, so no early event is missed.
// `isAppUrl` decides which pages may ask for the report.
export const setupDiagnosticsMain = (isAppUrl: (url: string) => boolean) => {
  log.transports.file.maxSize = MAX_LOG_BYTES;
  // The file gets everything. The terminal (development) only gets problems:
  // the periodic call stats would drown everything else there.
  log.transports.console.level = 'warn';
  // Crashes in the main process end up in the file too, without a dialog.
  log.errorHandler.startCatching({ showDialog: false });

  // A dead GPU process stops every video decoder, hardware encoder and
  // <video> painting at once, and nothing in the page reports it.
  // https://www.electronjs.org/docs/latest/api/app#event-child-process-gone
  app.on('child-process-gone', (_event, details) =>
    log.error('[process gone]', details),
  );
  app.on('render-process-gone', (_event, _contents, details) =>
    log.error('[render process gone]', details),
  );

  // The call window's console goes to the file as it is, one scope per
  // window (development opens two). DevTools windows are left out.
  // https://www.electronjs.org/docs/latest/api/web-contents#event-console-message
  app.on('web-contents-created', (_event, contents) => {
    if (contents.getType() !== 'window') return;
    const windowLog = log.scope(`window ${contents.id}`);
    const gate = createFloodGate((skipped) =>
      windowLog.warn('[log flood] skipped', JSON.stringify(skipped)),
    );
    contents.on(
      'console-message',
      ({ level, message, sourceId, lineNumber }) => {
        // Where an error came from; other lines are clear on their own.
        const location =
          level === 'error' ? [`(${sourceId}:${lineNumber})`] : [];
        gate.pass(`${level} ${message}`, () =>
          windowLog[LOG_LEVEL_OF_CONSOLE[level]](message, ...location),
        );
      },
    );
    contents.once('destroyed', gate.flush);
  });

  // The GPU state is only real once the GPU process has started: read at
  // 'ready' it says software rendering for everything.
  // https://www.electronjs.org/docs/latest/api/app#event-gpu-info-update
  app.once('gpu-info-update', () => {
    void describeEnvironment().then((environment) =>
      log.info('[app started]', environment),
    );
  });

  const isTrusted = (event: IpcMainEvent | IpcMainInvokeEvent) =>
    isAppUrl(event.senderFrame?.url ?? '');

  ipcMain.handle('copy-diagnostics', async (event) => {
    if (!isTrusted(event)) throw new Error('Rejected copy-diagnostics request');
    clipboard.writeText(await buildReport());
  });

  // The whole file (and the rotated one beside it), to attach as a file.
  ipcMain.on('open-log-folder', (event) => {
    if (isTrusted(event)) shell.showItemInFolder(getLogPath());
  });
};
