import {
  AppWindow,
  Monitor,
  RefreshCw,
  ShieldAlert,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ScreenShareMode } from '../../core/mediaQuality';
import type { ScreenSource, ScreenSourceList } from '../../../preload';
import {
  loadScreenShareMode,
  loadShareSystemAudio,
  saveScreenShareMode,
  saveShareSystemAudio,
} from '../localMedia';

type SourceKind = ScreenSource['kind'];

type Listing =
  | { status: 'loading' }
  | { status: 'ready'; list: ScreenSourceList }
  | { status: 'error' };

const KIND_TABS: { kind: SourceKind; label: string }[] = [
  { kind: 'screen', label: '전체 화면' },
  { kind: 'window', label: '창' },
];

export const SCREEN_SHARE_MODES: {
  mode: ScreenShareMode;
  title: string;
  detail: string;
}[] = [
  { mode: 'text', title: '선명하게', detail: '문서·코드 · 최대 1440p 15fps' },
  {
    mode: 'motion',
    title: '부드럽게',
    detail: '영상·애니메이션 · 1080p 30fps',
  },
];

// Placeholder cards while the list loads: the same size as real ones, so
// nothing below them moves when the thumbnails arrive.
const SKELETON_COUNT = 3;

// Whether the OS can share the computer's sound only arrives with the list.
// Remembered for the next open, and assumed while loading (true on Windows
// and recent macOS), so the sound row does not pop in after the thumbnails.
let lastKnownCanShareSystemAudio = true;

type ScreenSharePickerProps = {
  onConfirm: (
    sourceId: string,
    mode: ScreenShareMode,
    withSystemAudio: boolean,
    canShareSystemAudio: boolean,
  ) => void;
  onCancel: () => void;
};

// Picker: pick a whole screen or one window, and whether text
// or motion matters more. Our own windows are never listed (see main.ts).
export function ScreenSharePicker({
  onConfirm,
  onCancel,
}: ScreenSharePickerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [listing, setListing] = useState<Listing>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [kind, setKind] = useState<SourceKind>('screen');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState(loadScreenShareMode);
  const [shareSystemAudio, setShareSystemAudio] =
    useState(loadShareSystemAudio);

  // StrictMode runs this twice: open only once.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  // One listing per open (or per refresh): thumbnails are a capture of every
  // window, so they are not refreshed on a timer.
  useEffect(() => {
    let isCurrent = true;
    window.desktop.getScreenSources().then(
      (list) => {
        if (!isCurrent) return;
        lastKnownCanShareSystemAudio = list.canShareSystemAudio;
        setListing({ status: 'ready', list });
        // Keep the choice if it is still there, else preselect the main screen.
        setSelectedId((current) =>
          list.sources.some(({ id }) => id === current)
            ? current
            : (list.sources.find((source) => source.kind === 'screen')?.id ??
              null),
        );
      },
      (error: unknown) => {
        console.error(error);
        if (isCurrent) setListing({ status: 'error' });
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [attempt]);

  const sources = listing.status === 'ready' ? listing.list.sources : [];
  const visibleSources = sources.filter((source) => source.kind === kind);
  const isPermissionDenied =
    listing.status === 'ready' && listing.list.permission === 'denied';
  const canShare =
    selectedId !== null && sources.some(({ id }) => id === selectedId);
  // Windows and macOS 14.2+ (see canShareSystemAudio in main/screenSharing.ts).
  const canShareSystemAudio =
    listing.status === 'ready' && listing.list.canShareSystemAudio;
  const showsSystemAudio =
    listing.status === 'ready'
      ? listing.list.canShareSystemAudio
      : lastKnownCanShareSystemAudio;

  // Loading is set here, in the event, not in the effect it triggers.
  // https://react.dev/learn/you-might-not-need-an-effect#sending-a-post-request
  const refresh = () => {
    setListing({ status: 'loading' });
    setAttempt((count) => count + 1);
  };

  const share = (sourceId = selectedId) => {
    if (!sourceId) return;
    saveScreenShareMode(mode);
    if (canShareSystemAudio) saveShareSystemAudio(shareSystemAudio);
    onConfirm(
      sourceId,
      mode,
      canShareSystemAudio && shareSystemAudio,
      canShareSystemAudio,
    );
  };

  return createPortal(
    <dialog
      ref={dialogRef}
      className="dialog screen-picker"
      aria-labelledby={titleId}
      // Light dismiss: a click on the backdrop (never inside the dialog,
      // padding included) or Esc closes it, then onClose runs.
      // https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog#closedby
      closedby="any"
      onClose={onCancel}
    >
      <header className="dialog-header">
        <h2 id={titleId}>화면 공유</h2>
        <div className="screen-picker-header-actions">
          <button
            type="button"
            className="dialog-icon-button"
            onClick={refresh}
            aria-label="목록 새로고침"
            disabled={listing.status === 'loading'}
          >
            <RefreshCw aria-hidden />
          </button>
          <button
            type="button"
            className="dialog-icon-button"
            onClick={onCancel}
            aria-label="닫기"
          >
            <X aria-hidden />
          </button>
        </div>
      </header>

      {isPermissionDenied && listing.status === 'ready' ? (
        <PermissionNotice
          canRelaunch={listing.list.canRelaunch}
          onRetry={refresh}
        />
      ) : (
        <>
          <div className="screen-picker-tabs" role="tablist">
            {KIND_TABS.map((tab) => (
              <button
                key={tab.kind}
                type="button"
                role="tab"
                aria-selected={kind === tab.kind}
                onClick={() => {
                  setKind(tab.kind);
                  // The selection always stays on the tab being looked at.
                  setSelectedId(
                    sources.find((source) => source.kind === tab.kind)?.id ??
                      null,
                  );
                }}
              >
                {tab.kind === 'screen' ? (
                  <Monitor aria-hidden />
                ) : (
                  <AppWindow aria-hidden />
                )}
                {tab.label}
              </button>
            ))}
          </div>

          <div
            className="screen-picker-grid"
            role="tabpanel"
            aria-busy={listing.status === 'loading'}
          >
            {listing.status === 'loading' ? (
              <>
                <span className="visually-hidden" role="status">
                  공유할 화면을 불러오는 중
                </span>
                {Array.from({ length: SKELETON_COUNT }, (_, index) => (
                  <span
                    key={index}
                    className="screen-picker-source screen-picker-skeleton"
                    aria-hidden
                  >
                    <span className="screen-picker-thumbnail" />
                    <span className="screen-picker-name">&nbsp;</span>
                  </span>
                ))}
              </>
            ) : null}
            {listing.status === 'error' ? (
              <p className="screen-picker-status" role="alert">
                공유할 화면을 불러오지 못했어요.
              </p>
            ) : null}
            {listing.status === 'ready' && visibleSources.length === 0 ? (
              <p className="screen-picker-status">
                {kind === 'window'
                  ? '공유할 수 있는 창이 없어요.'
                  : '공유할 수 있는 화면이 없어요.'}
              </p>
            ) : null}
            {visibleSources.map((source) => (
              <button
                key={source.id}
                type="button"
                className="screen-picker-source"
                aria-pressed={source.id === selectedId}
                onClick={() => setSelectedId(source.id)}
                onDoubleClick={() => share(source.id)}
              >
                <span className="screen-picker-thumbnail">
                  {source.thumbnail ? (
                    <img src={source.thumbnail} alt="" draggable={false} />
                  ) : (
                    <AppWindow aria-hidden />
                  )}
                </span>
                <span className="screen-picker-name">{source.name}</span>
              </button>
            ))}
          </div>

          <fieldset className="screen-picker-modes">
            <legend>화질</legend>
            {SCREEN_SHARE_MODES.map((option) => (
              <label key={option.mode} className="screen-picker-mode">
                <input
                  type="radio"
                  name="screen-share-mode"
                  value={option.mode}
                  checked={mode === option.mode}
                  onChange={() => setMode(option.mode)}
                />
                <span>
                  <strong>{option.title}</strong>
                  <small>{option.detail}</small>
                </span>
              </label>
            ))}
          </fieldset>

          {showsSystemAudio ? (
            <label className="screen-picker-audio">
              <Volume2 aria-hidden />
              <span>
                <strong>컴퓨터 소리도 공유</strong>
                <small>영상, 음악 소리가 상대에게 들려요</small>
              </span>
              <input
                type="checkbox"
                role="switch"
                checked={shareSystemAudio}
                disabled={!canShareSystemAudio}
                onChange={(event) => setShareSystemAudio(event.target.checked)}
              />
            </label>
          ) : null}
        </>
      )}

      <footer className="dialog-footer">
        <button type="button" className="dialog-secondary" onClick={onCancel}>
          취소
        </button>
        <button
          type="button"
          className="dialog-primary"
          onClick={() => share()}
          disabled={!canShare || isPermissionDenied}
        >
          공유 시작
        </button>
      </footer>
    </dialog>,
    document.body,
  );
}

// macOS only: screen recording is off for PairKit. There is no API to ask,
// and a new grant only applies after the app restarts.
function PermissionNotice({
  canRelaunch,
  onRetry,
}: {
  canRelaunch: boolean;
  onRetry: () => void;
}) {
  return (
    <div className="screen-picker-permission" role="alert">
      <ShieldAlert aria-hidden />
      <p className="screen-picker-permission-title">
        화면 기록 권한이 필요해요
      </p>
      <ol>
        <li>아래 버튼으로 시스템 설정을 열어요.</li>
        <li>
          <strong>화면 및 시스템 오디오 녹음</strong>에서 PairKit을 켜요.
        </li>
        <li>PairKit을 다시 시작하면 공유할 수 있어요.</li>
      </ol>
      <div className="dialog-actions">
        <button
          type="button"
          onClick={() => window.desktop.openMediaSettings('screen')}
        >
          권한 설정 열기
        </button>
        {canRelaunch ? (
          <button type="button" onClick={() => window.desktop.relaunchApp()}>
            앱 다시 시작
          </button>
        ) : null}
        <button type="button" onClick={onRetry}>
          다시 확인
        </button>
      </div>
    </div>
  );
}
