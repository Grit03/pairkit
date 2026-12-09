// <sailus-call-preview>: a clickable copy of the app's call screen for the
// install page. No real call: the videos are drawings and the buttons only
// change what is shown. Markup and styles follow src/call/react and
// src/index.css, so a change to the call screen needs a change here too.

// Lucide (ISC) icons, the set the app itself uses.
const ICONS = {
  mic: '<path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/>',
  micOff:
    '<path d="M12 19v3"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M16.95 16.95A7 7 0 0 1 5 12v-2"/><path d="M18.89 13.23A7 7 0 0 0 19 12v-2"/><path d="m2 2 20 20"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/>',
  video:
    '<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
  videoOff:
    '<path d="M10.66 6H14a2 2 0 0 1 2 2v2.5l5.248-3.062A.5.5 0 0 1 22 7.87v8.196"/><path d="M16 16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2"/><path d="m2 2 20 20"/>',
  monitorUp:
    '<path d="m9 10 3-3 3 3"/><path d="M12 13V7"/><rect width="20" height="14" x="2" y="3" rx="2"/><path d="M12 17v4"/><path d="M8 21h8"/>',
  monitorX:
    '<path d="m14.5 12.5-5-5"/><path d="m9.5 12.5 5-5"/><rect width="20" height="14" x="2" y="3" rx="2"/><path d="M12 17v4"/><path d="M8 21h8"/>',
  columns:
    '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M12 3v18"/>',
  rectangle: '<rect width="20" height="12" x="2" y="6" rx="2"/>',
  pip: '<path d="M21 9V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10c0 1.1.9 2 2 2h4"/><rect width="10" height="7" x="12" y="13" rx="2"/>',
  maximize:
    '<path d="M15 3h6v6"/><path d="m21 3-7 7"/><path d="m3 21 7-7"/><path d="M9 21H3v-6"/>',
  phoneOff:
    '<path d="M10.1 13.9a14 14 0 0 0 3.732 2.668 1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2 18 18 0 0 1-12.728-5.272"/><path d="M22 2 2 22"/><path d="M4.76 13.582A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 .244.473"/>',
  layoutGrid:
    '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
  monitor:
    '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
};
const icon = (name) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

// A person in front of a wall, standing in for a camera frame.
const person = (wall, shirt) => `
  <svg class="person" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="160" height="90" fill="${wall}"/>
    <rect x="112" y="14" width="30" height="40" rx="2" fill="rgb(255 255 255 / 0.05)"/>
    <circle cx="80" cy="44" r="11" fill="#d9b8a0"/>
    <path d="M80 31c-7 0-12 5-12 11 3-4 8-6 12-6s9 2 12 6c0-6-5-11-12-11z" fill="#2b2220"/>
    <path d="M54 90c2-14 12-23 26-23s24 9 26 23z" fill="${shirt}"/>
  </svg>`;

// A code editor, standing in for the shared screen.
const CODE = [
  [8, 34, '#c792ea'],
  [16, 52, '#8196ee'],
  [16, 40, '#a5acbd'],
  [24, 60, '#3dd68c'],
  [24, 28, '#f5b74f'],
  [16, 18, '#a5acbd'],
  [8, 12, '#c792ea'],
  [0, 0, ''],
  [8, 44, '#8196ee'],
  [16, 30, '#a5acbd'],
  [16, 56, '#3dd68c'],
  [8, 12, '#c792ea'],
];
const screen = () => `
  <svg class="person" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <rect width="320" height="180" fill="#1b1f2b"/>
    <rect width="320" height="14" fill="#262b3a"/>
    <circle cx="10" cy="7" r="3" fill="#ff5f57"/><circle cx="20" cy="7" r="3" fill="#febc2e"/>
    <circle cx="30" cy="7" r="3" fill="#28c840"/>
    <rect y="14" width="64" height="166" fill="#202534"/>
    ${[0, 1, 2, 3, 4].map((i) => `<rect x="10" y="${26 + i * 12}" width="${30 + (i % 3) * 8}" height="4" rx="2" fill="#4a5268"/>`).join('')}
    ${CODE.map(([indent, width, color], i) => (width ? `<rect x="${80 + indent * 2}" y="${26 + i * 11}" width="${width * 2}" height="5" rx="2.5" fill="${color}" opacity="0.85"/>` : '')).join('')}
  </svg>`;

const STYLE = `
  :host {
    --stage: #0c0e15; --surface-1: #171b26; --surface-2: #212636;
    --surface-3: #2c3246; --surface-hover: #384058;
    --border: rgb(255 255 255 / 0.08); --text: #edf0fc; --muted: #a5acbd;
    --danger: #e5484d; --danger-hover: #f2555a;
    --off-bg: rgb(229 72 77 / 0.18); --off-fg: #ff7a7e; --live: #3dd68c;
    --glass: rgb(23 27 38 / 0.62); --glass-border: rgb(255 255 255 / 0.1);
    display: block;
    container-type: inline-size;
    color: var(--text);
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Pretendard', sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  button { border: 0; background: none; color: inherit; font: inherit; cursor: pointer; }
  button:focus-visible { outline: 2px solid #8196ee; outline-offset: 2px; }
  /* The screen the window sits on. It keeps its size in the mini window,
     where the desktop shows around the floating call. */
  .desktop {
    position: relative; aspect-ratio: 16 / 10; container-type: size;
    overflow: hidden; border-radius: 12px; box-shadow: 0 24px 64px rgb(0 0 0 / 0.5);
  }
  .wallpaper {
    position: absolute; inset: 0; opacity: 0; transition: opacity 0.3s;
    background:
      radial-gradient(ellipse at 20% 110%, #e9a6c8 0%, transparent 55%),
      radial-gradient(ellipse at 90% 90%, #f3c58f 0%, transparent 50%),
      radial-gradient(ellipse at 70% 10%, #5c73d4 0%, transparent 60%),
      linear-gradient(160deg, #26306b, #6a5bb5 55%, #c27fb5);
  }
  .desktop[data-mini='true'] .wallpaper { opacity: 1; }
  .menubar {
    display: flex; align-items: center; gap: 16px; height: 26px; padding: 0 14px;
    background: rgb(20 22 40 / 0.35); backdrop-filter: blur(20px);
    font-size: 12px; color: #fff; white-space: nowrap; user-select: none;
  }
  .menubar b { font-weight: 700; }
  .menubar time { margin-left: auto; }
  .work-window {
    position: absolute; left: 6%; top: 12%; width: 60%; aspect-ratio: 16 / 9;
    overflow: hidden; border-radius: 10px; box-shadow: 0 16px 40px rgb(0 0 0 / 0.4);
  }
  .dock {
    position: absolute; left: 50%; bottom: 8px; translate: -50% 0;
    display: flex; gap: 8px; padding: 6px 8px; border-radius: 16px;
    border: 1px solid rgb(255 255 255 / 0.25);
    background: rgb(255 255 255 / 0.2); backdrop-filter: blur(20px);
  }
  .dock i, .dock img { width: 34px; height: 34px; border-radius: 9px; }
  .dock i:nth-child(1) { background: linear-gradient(#6ec3ff, #1f7ae0); }
  .dock i:nth-child(2) { background: linear-gradient(#ffd56a, #f29b28); }
  .dock i:nth-child(3) { background: linear-gradient(#7ae58c, #27b24a); }
  .dock i:nth-child(4) { background: linear-gradient(#3a3f52, #1b1e2b); }
  .call {
    position: absolute; right: 0; bottom: 0; width: 100%; height: 100%;
    display: flex; flex-direction: column;
    overflow: hidden; border: 1px solid var(--glass-border); border-radius: 12px;
    background: var(--stage);
    transition: width 0.3s, height 0.3s, right 0.3s, bottom 0.3s;
  }
  /* The mini window: a 16:9 call floating above the dock, bottom right. */
  .call[data-mini='true'] {
    --mini-width: max(200px, 34cqw);
    right: 16px; bottom: 64px;
    width: var(--mini-width); height: calc(var(--mini-width) * 9 / 16);
    box-shadow: 0 16px 40px rgb(0 0 0 / 0.45);
    cursor: grab; touch-action: none; user-select: none;
  }
  .call[data-dragging='true'] { cursor: grabbing; transition: none; }
  .call-header {
    position: relative; flex: none; display: flex; align-items: center;
    justify-content: space-between; gap: 12px; height: 45px; padding: 0 12px;
    border-bottom: 1px solid var(--border);
  }
  .call-header-start, .call-header-end { display: flex; align-items: center; gap: 8px; }
  .traffic { display: flex; gap: 8px; margin-right: 14px; }
  .traffic i { width: 12px; height: 12px; border-radius: 50%; background: #ff5f57; }
  .traffic i:nth-child(2) { background: #febc2e; }
  .traffic i:nth-child(3) { background: #28c840; }
  .call-header-title {
    position: absolute; left: 50%; translate: -50% 0;
    color: var(--muted); font-size: 13px; font-weight: 600;
  }
  .room-code, .call-timer {
    display: inline-flex; align-items: center; gap: 8px; height: 28px; padding: 0 10px;
    border-radius: 8px; background: var(--surface-2); font-size: 13px;
    font-variant-numeric: tabular-nums;
  }
  .room-code { letter-spacing: 0.06em; }
  .room-code svg { width: 14px; height: 14px; color: var(--muted); }
  .call-timer-dot, .badge-dot {
    width: 8px; height: 8px; border-radius: 50%;
    background: var(--live); box-shadow: 0 0 8px var(--live);
  }
  .badge {
    display: inline-flex; align-items: center; gap: 8px; height: 28px; padding: 0 4px 0 12px;
    border-radius: 8px; background: rgb(61 214 140 / 0.16); color: var(--live);
    font-size: 13px; font-weight: 600;
  }
  .badge button {
    height: 22px; padding: 0 10px; border-radius: 6px;
    background: var(--danger); color: #fff; font-size: 12px; font-weight: 600;
  }
  .call-stage { position: relative; flex: 1; min-height: 0; }
  .remote-tile { position: absolute; inset: 0; background: var(--surface-2); }
  .person { display: block; width: 100%; height: 100%; }
  .self-view {
    position: absolute; right: 20px; bottom: 88px; width: clamp(120px, 22%, 280px);
    aspect-ratio: 16 / 9; overflow: hidden; border: 1px solid var(--border);
    border-radius: 12px; background: var(--surface-2); box-shadow: 0 8px 32px rgb(0 0 0 / 0.45);
  }
  .camera-placeholder {
    position: absolute; inset: 0; display: grid; place-items: center;
    background: var(--surface-2); color: var(--muted);
  }
  .camera-placeholder svg { width: 28px; height: 28px; }
  [data-camera-off='false'] > .camera-placeholder { display: none; }
  .tile-label {
    position: absolute; left: 8px; bottom: 8px; display: inline-flex; align-items: center;
    gap: 4px; padding: 2px 8px; border-radius: 6px; background: rgb(0 0 0 / 0.55); font-size: 12px;
  }
  .tile-label svg { width: 12px; height: 12px; }
  [data-muted] svg { color: var(--off-fg); }
  .remote-tile .tile-label { display: none; }
  .call[data-layout='split'] .call-stage {
    display: flex; flex-wrap: wrap; align-content: center; align-items: center;
    justify-content: center; gap: 12px; padding: 16px 16px 84px;
  }
  .call[data-layout='split'] .remote-tile, .call[data-layout='split'] .self-view {
    position: relative; inset: auto; width: calc(50% - 6px); overflow: hidden;
    aspect-ratio: 16 / 9; border: 1px solid var(--border); border-radius: 12px; box-shadow: none;
  }
  .call[data-layout='split'] .remote-tile .tile-label { display: inline-flex; }
  .call[data-mini='true'] .call-header, .call[data-mini='true'] .self-view { display: none; }
  /* Tiles while a screen is shared. In the other layouts the wrappers step
     aside (display: contents) and the camera tiles sit as above. */
  .tile-layout, .tile-stage, .tile-strip, .tile { display: contents; }
  .tile-focus, .tile[data-tile='my-screen'] { display: none; }
  .screen-stage { position: absolute; inset: 0; background: #000; }
  .call[data-layout='screen'] .tile-layout {
    position: absolute; inset: 0; display: flex; gap: 12px; padding: 12px;
  }
  .call[data-layout='screen'] .tile {
    display: block; position: relative; overflow: hidden;
    border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2);
  }
  .call[data-layout='screen'] .tile .self-view {
    inset: 0; width: auto; aspect-ratio: auto; border: 0; border-radius: 0; box-shadow: none;
  }
  .call[data-layout='screen'] .remote-tile .tile-label { display: inline-flex; }
  [data-view='focus'] .tile-stage { display: block; position: relative; flex: 1; min-width: 0; }
  [data-view='focus'] .tile-stage .tile { position: absolute; inset: 0; }
  [data-view='focus'] .tile-strip {
    display: flex; flex: none; flex-direction: column; justify-content: center;
    gap: 12px; width: clamp(120px, 20%, 260px); padding-bottom: 72px;
  }
  .call[data-layout='screen'] .tile-strip .tile,
  .call[data-layout='screen'] [data-view='grid'] .tile { flex: none; aspect-ratio: 16 / 9; }
  .call[data-layout='screen'] [data-view='grid'] {
    flex-wrap: wrap; align-content: center; justify-content: center;
    padding: 16px 16px 84px; container-type: size;
  }
  .call[data-layout='screen'] [data-view='grid'] .tile {
    width: min((100cqw - 12px) / 2, (100cqh - 12px) / 2 * 16 / 9);
  }
  .tile-strip .tile-focus, .call[data-layout='screen'] [data-view='grid'] .tile-focus {
    display: block; position: absolute; inset: 0; z-index: 1;
    border-radius: inherit; transition: box-shadow 0.15s;
  }
  .tile-focus:hover, .tile-focus:focus-visible { box-shadow: inset 0 0 0 2px #8196ee; }
  .call-controls {
    position: absolute; left: 50%; bottom: 20px; transform: translateX(-50%);
    display: flex; align-items: center; gap: 8px; padding: 6px;
    border: 1px solid var(--glass-border); border-radius: 999px;
    background: var(--glass); backdrop-filter: blur(20px) saturate(140%);
    box-shadow: 0 8px 32px rgb(0 0 0 / 0.45), inset 0 1px 0 rgb(255 255 255 / 0.06);
  }
  .divider { width: 1px; height: 22px; margin: 0 2px; background: var(--border); }
  .control {
    position: relative; display: grid; place-items: center; width: 42px; height: 42px;
    border-radius: 50%; background: var(--surface-3);
    transition: background 0.15s, color 0.15s, transform 0.1s;
  }
  .control:hover { background: var(--surface-hover); }
  .control:active { transform: scale(0.95); }
  .control svg { width: 20px; height: 20px; }
  .control[data-tone='off'] { background: var(--off-bg); color: var(--off-fg); }
  .control[data-tone='active'] { background: rgb(61 214 140 / 0.18); color: var(--live); }
  .control[data-tone='danger'] { width: 56px; border-radius: 999px; background: var(--danger); color: #fff; }
  .control[data-tone='danger']:hover { background: var(--danger-hover); }
  .control::after {
    content: attr(data-tooltip); position: absolute; bottom: calc(100% + 12px); left: 50%;
    translate: -50% 4px; padding: 5px 9px; border-radius: 6px; background: var(--surface-1);
    border: 1px solid var(--border); font-size: 12px; white-space: nowrap;
    opacity: 0; pointer-events: none; transition: opacity 0.12s, translate 0.12s;
  }
  .control:hover::after, .control:focus-visible::after {
    opacity: 1; translate: -50% 0; transition-delay: 0.35s;
  }
  .call[data-mini='true'] .divider,
  .call[data-mini='true'] [data-action='split'],
  .call[data-mini='true'] .control[data-action='share'][data-tone='default'] { display: none; }
  .call[data-mini='true'] .call-controls { bottom: 12px; gap: 4px; padding: 4px; }
  .call[data-mini='true'] .control { width: 32px; height: 32px; }
  .call[data-mini='true'] .control[data-tone='danger'] { width: 40px; }
  .call[data-mini='true'] .control svg { width: 16px; height: 16px; }
  .ended {
    position: absolute; inset: 0; display: none; place-content: center; justify-items: center;
    gap: 12px; background: var(--stage); color: var(--muted); font-size: 14px;
  }
  .call[data-ended='true'] .ended { display: grid; }
  .call[data-ended='true'] .call-controls { display: none; }
  .ended button {
    height: 36px; padding: 0 16px; border-radius: 8px;
    background: #4e64c2; color: #fff; font-weight: 600;
  }
  @container (max-width: 560px) {
    .desktop { aspect-ratio: 3 / 4; }
    .call[data-mini='true'] { --mini-width: 64cqw; right: 12px; }
    .work-window { width: 88%; }
    .menubar span:nth-of-type(n + 3) { display: none; }
    .call-header-title, .call-timer { display: none; }
    .traffic { margin-right: 4px; }
    .room-code { white-space: nowrap; }
    .badge-text { display: none; }
    .call-controls { gap: 4px; }
    .control { width: 36px; height: 36px; }
    .control svg { width: 18px; height: 18px; }
    .self-view { right: 12px; bottom: 84px; }
    .call[data-layout='split'] .remote-tile, .call[data-layout='split'] .self-view { width: 100%; }
    [data-view='focus'] { flex-direction: column; }
    [data-view='focus'] .tile-strip {
      flex-direction: row; width: auto; padding: 0 0 72px;
    }
    .call[data-layout='screen'] .tile-strip .tile { flex: 1; }
  }
`;

const focusButton = (tile, label) =>
  `<button type="button" class="tile-focus" data-action="focus" data-tile="${tile}"
    aria-label="${label} 크게 보기" title="${label} 크게 보기"></button>`;

const clock = () =>
  new Intl.DateTimeFormat('ko', {
    month: 'short',
    day: 'numeric',
    weekday: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date());

const pad = (value) => String(value).padStart(2, '0');

class SailusCallPreview extends HTMLElement {
  #state = {
    mic: true,
    camera: true,
    share: false,
    split: false,
    grid: false,
    // The tile on the stage while sharing; the app starts with your screen.
    focused: 'my-screen',
    mini: false,
    ended: false,
  };
  #seconds = 754;
  #timer = null;
  // Where the mini window was dragged to, as { right, bottom } in px.
  #miniPosition = null;

  connectedCallback() {
    if (!this.shadowRoot) this.#render();
    this.#timer = setInterval(() => this.#tick(), 1000);
  }

  disconnectedCallback() {
    clearInterval(this.#timer);
  }

  #render() {
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <style>${STYLE}</style>
      <div class="desktop">
      <div class="wallpaper" aria-hidden="true">
        <div class="menubar"><b>Sailus</b><span>파일</span><span>편집</span><span>보기</span>
          <span>윈도우</span><time>${clock()}</time></div>
        <div class="work-window">${screen()}</div>
        <div class="dock"><i></i><i></i><i></i><i></i>
          <img src="${new URL('favicon.svg', import.meta.url)}" alt=""></div>
      </div>
      <div class="call" role="group" aria-label="Sailus 통화 화면 예시">
        <header class="call-header">
          <div class="call-header-start">
            <span class="traffic" aria-hidden="true"><i></i><i></i><i></i></span>
            <span class="room-code">sailus-demo${icon('copy')}</span>
          </div>
          <span class="call-header-title">Sailus</span>
          <div class="call-header-end">
            <span class="call-timer"><span class="call-timer-dot"></span><span data-timer></span></span>
            <span class="badge" hidden><span class="badge-dot"></span><span class="badge-text">내 화면을 공유하고 있어요</span>
              <button type="button" data-action="share">중지</button></span>
          </div>
        </header>
        <div class="call-stage">
          <div class="tile-layout">
            <div class="tile-stage"></div>
            <div class="tile-strip"></div>
          </div>
          <div class="tile" data-tile="my-screen">
            <div class="screen-stage">
              ${screen()}
              <span class="tile-label">${icon('monitor')}내 화면</span>
            </div>
            ${focusButton('my-screen', '내 화면')}
          </div>
          <div class="tile" data-tile="their-camera">
            <div class="remote-tile" data-camera-off="false">
              ${person('#3a4363', '#8196ee')}
              <span class="tile-label">상대방</span>
            </div>
            ${focusButton('their-camera', '상대방')}
          </div>
          <div class="tile" data-tile="my-camera">
            <div class="self-view" data-camera-off="false">
              ${person('#2f3a36', '#e0a96d')}
              <div class="camera-placeholder">${icon('videoOff')}</div>
              <span class="tile-label"><span data-muted></span>나</span>
            </div>
            ${focusButton('my-camera', '나')}
          </div>
          <div class="call-controls" role="toolbar" aria-label="통화 제어">
            <button type="button" class="control" data-action="mic"></button>
            <button type="button" class="control" data-action="camera"></button>
            <button type="button" class="control" data-action="share"></button>
            <button type="button" class="control" data-action="split"></button>
            <button type="button" class="control" data-action="mini"></button>
            <span class="divider" aria-hidden="true"></span>
            <button type="button" class="control" data-action="end" data-tone="danger"
              aria-label="통화 종료" data-tooltip="통화 종료">${icon('phoneOff')}</button>
          </div>
          <div class="ended">통화가 끝났어요
            <button type="button" data-action="restart">다시 보기</button></div>
        </div>
      </div>
      </div>`;
    root.addEventListener('click', (event) => {
      const button = event.target.closest('[data-action]');
      if (button) this.#act(button.dataset.action, button.dataset.tile);
    });
    root
      .querySelector('.call')
      .addEventListener('pointerdown', (event) => this.#drag(event));
    this.#update();
  }

  #act(action, tile) {
    const state = this.#state;
    const isSharing = state.share && !state.mini;
    if (action === 'end') state.ended = true;
    else if (action === 'restart') {
      Object.assign(state, { ended: false, share: false, mini: false });
      this.#seconds = 0;
    } else if (action === 'focus')
      Object.assign(state, { focused: tile, grid: false });
    else if (action === 'split' && isSharing) state.grid = !state.grid;
    else state[action] = !state[action];
    // Sharing again drops the clicked tile and puts your screen on the stage.
    if (action === 'share')
      Object.assign(state, { focused: 'my-screen', grid: false });
    this.#update();
  }

  #tick() {
    if (this.#state.ended) return;
    this.#seconds += 1;
    this.#showTime();
  }

  #showTime() {
    const minutes = Math.floor(this.#seconds / 60);
    this.shadowRoot.querySelector('[data-timer]').textContent =
      `${pad(minutes)}:${pad(this.#seconds % 60)}`;
  }

  #setButton(action, label, iconName, tone = 'default') {
    const button = this.shadowRoot.querySelector(
      `.control[data-action='${action}']`,
    );
    button.setAttribute('aria-label', label);
    button.dataset.tooltip = label;
    button.dataset.tone = tone;
    button.innerHTML = icon(iconName);
  }

  // Focus view: the focused tile on the stage, the rest in the strip.
  // null (grid, or no sharing) keeps every tile in one row, in order.
  #placeTiles(focused) {
    const root = this.shadowRoot;
    const layout = root.querySelector('.tile-layout');
    layout.dataset.view = focused ? 'focus' : 'grid';
    for (const id of ['my-screen', 'their-camera', 'my-camera']) {
      const tile = root.querySelector(`.tile[data-tile='${id}']`);
      const parent = id === focused || !focused ? '.tile-stage' : '.tile-strip';
      root.querySelector(parent).append(tile);
    }
  }

  // Moves the mini window with the pointer, kept inside the desktop and
  // below the menu bar. Buttons keep their clicks.
  #drag(event) {
    const call = event.currentTarget;
    if (!this.#state.mini || event.target.closest('button')) return;
    const desktop = this.shadowRoot
      .querySelector('.desktop')
      .getBoundingClientRect();
    const menuBar = this.shadowRoot.querySelector('.menubar').offsetHeight;
    const box = call.getBoundingClientRect();
    const grabX = event.clientX - box.left;
    const grabY = event.clientY - box.top;
    const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

    const move = (moveEvent) => {
      const left = clamp(
        moveEvent.clientX - grabX - desktop.left,
        0,
        desktop.width - box.width,
      );
      const top = clamp(
        moveEvent.clientY - grabY - desktop.top,
        menuBar,
        desktop.height - box.height,
      );
      this.#miniPosition = {
        right: desktop.width - left - box.width,
        bottom: desktop.height - top - box.height,
      };
      this.#placeMini();
    };
    const end = () => {
      call.dataset.dragging = false;
      call.removeEventListener('pointermove', move);
      call.removeEventListener('pointerup', end);
      call.removeEventListener('pointercancel', end);
    };
    call.setPointerCapture(event.pointerId);
    call.dataset.dragging = true;
    call.addEventListener('pointermove', move);
    call.addEventListener('pointerup', end);
    call.addEventListener('pointercancel', end);
  }

  // The dragged spot while mini; the full window ignores it.
  #placeMini() {
    const call = this.shadowRoot.querySelector('.call');
    const position = this.#state.mini ? this.#miniPosition : null;
    call.style.right = position ? `${position.right}px` : '';
    call.style.bottom = position ? `${position.bottom}px` : '';
  }

  #update() {
    const { mic, camera, share, split, grid, focused, mini, ended } =
      this.#state;
    const root = this.shadowRoot;
    const call = root.querySelector('.call');
    // Like getCallLayout: your own screen switches to tiles, except in mini.
    const isSharing = share && !mini;
    call.dataset.layout = isSharing
      ? 'screen'
      : split && !mini
        ? 'split'
        : 'default';
    this.#placeTiles(isSharing && !grid ? focused : null);
    call.dataset.mini = mini;
    this.#placeMini();
    root.querySelector('.desktop').dataset.mini = mini;
    call.dataset.ended = ended;
    root.querySelector('.self-view').dataset.cameraOff = !camera;
    root.querySelector('[data-muted]').innerHTML = mic ? '' : icon('micOff');
    root.querySelector('.badge').hidden = !share;

    this.#setButton(
      'mic',
      mic ? '음소거' : '음소거 해제',
      mic ? 'mic' : 'micOff',
      mic ? 'default' : 'off',
    );
    this.#setButton(
      'camera',
      camera ? '카메라 끄기' : '카메라 켜기',
      camera ? 'video' : 'videoOff',
      camera ? 'default' : 'off',
    );
    this.#setButton(
      'share',
      share ? '화면 공유 중지' : '화면 공유',
      share ? 'monitorX' : 'monitorUp',
      share ? 'active' : 'default',
    );
    if (isSharing)
      this.#setButton(
        'split',
        grid ? '하나만 크게 보기' : '모두 같은 크기로 보기',
        grid ? 'rectangle' : 'layoutGrid',
      );
    else
      this.#setButton(
        'split',
        split ? '기본 화면으로 보기' : '분할 화면으로 보기',
        split ? 'rectangle' : 'columns',
      );
    this.#setButton(
      'mini',
      mini ? '크게 보기' : '작게 띄우기',
      mini ? 'maximize' : 'pip',
    );
    this.#showTime();
  }
}

customElements.define('sailus-call-preview', SailusCallPreview);
