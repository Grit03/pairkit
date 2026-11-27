import { ChevronDown, LoaderCircle, VideoOff, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { listCameras } from '../../core/localTracks';
import {
  acquireTrack,
  getMediaErrorMessage,
  isPermissionDenied,
  loadAlwaysPreviewCamera,
  loadCameraDeviceId,
  saveAlwaysPreviewCamera,
  saveCameraDeviceId,
} from '../localMedia';
import {
  setMirrorSelfView,
  useMirrorSelfView,
} from '../hooks/useMirrorSelfView';
import { VideoTrack } from './VideoTrack';

type Preview =
  | { status: 'loading' }
  | { status: 'ready'; track: MediaStreamTrack }
  | { status: 'error'; error: unknown };

type CameraPreviewDialogProps = {
  // Receives the previewed track, already open: no second camera start.
  onConfirm: (track: MediaStreamTrack) => void;
  onCancel: () => void;
};

// Camera settings: see yourself and pick a camera before the
// other person does. Only the track handed to onConfirm outlives the dialog.
export function CameraPreviewDialog({
  onConfirm,
  onCancel,
}: CameraPreviewDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [deviceId, setDeviceId] = useState(loadCameraDeviceId);
  const [attempt, setAttempt] = useState(0);
  const [preview, setPreview] = useState<Preview>({ status: 'loading' });
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [alwaysPreview, setAlwaysPreview] = useState(loadAlwaysPreviewCamera);
  const isMirrored = useMirrorSelfView();
  const handedOverRef = useRef<MediaStreamTrack | null>(null);

  // showModal: focus moves in, Esc closes, the call behind becomes inert.
  // https://developer.mozilla.org/en-US/docs/Web/API/HTMLDialogElement/showModal
  // StrictMode runs this twice: open only once.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  // Opens the chosen camera. Switching cameras closes the previous preview.
  useEffect(() => {
    let isCurrent = true;
    let openedTrack: MediaStreamTrack | null = null;
    setPreview({ status: 'loading' });
    acquireTrack('camera', deviceId).then(
      async (track) => {
        if (!isCurrent) return track.stop();
        openedTrack = track;
        setPreview({ status: 'ready', track });
        // Camera names are only readable once one is open.
        const found = await listCameras();
        if (isCurrent) setCameras(found);
      },
      (error: unknown) => {
        if (isCurrent) setPreview({ status: 'error', error });
      },
    );
    return () => {
      isCurrent = false;
      if (openedTrack && openedTrack !== handedOverRef.current)
        openedTrack.stop();
    };
  }, [deviceId, attempt]);

  const previewStream = useMemo(
    () =>
      preview.status === 'ready' ? new MediaStream([preview.track]) : null,
    [preview],
  );
  // The camera actually open, which may differ from a saved one that is gone.
  const activeDeviceId =
    preview.status === 'ready'
      ? (preview.track.getSettings().deviceId ?? '')
      : (deviceId ?? '');

  const confirm = () => {
    if (preview.status !== 'ready') return;
    handedOverRef.current = preview.track;
    saveCameraDeviceId(preview.track.getSettings().deviceId);
    onConfirm(preview.track);
  };

  const changeAlwaysPreview = (checked: boolean) => {
    setAlwaysPreview(checked);
    saveAlwaysPreviewCamera(checked);
  };

  return createPortal(
    <dialog
      ref={dialogRef}
      className="dialog"
      aria-labelledby={titleId}
      // Light dismiss: a click on the backdrop (never inside the dialog,
      // padding included) or Esc closes it, then onClose runs.
      // https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog#closedby
      closedby="any"
      onClose={onCancel}
    >
      <header className="dialog-header">
        <h2 id={titleId}>비디오 설정</h2>
        <button
          type="button"
          className="dialog-icon-button"
          onClick={onCancel}
          aria-label="닫기"
        >
          <X aria-hidden />
        </button>
      </header>

      <div
        className="camera-preview-stage"
        data-status={preview.status}
        data-mirrored={isMirrored}
      >
        {preview.status === 'ready' ? (
          <VideoTrack
            stream={previewStream}
            className="camera-preview-video"
            muted
          />
        ) : null}
        {preview.status === 'loading' ? (
          <LoaderCircle
            className="dialog-spinner"
            aria-label="카메라 여는 중"
          />
        ) : null}
        {preview.status === 'error' ? (
          <div className="camera-preview-error" role="alert">
            <VideoOff aria-hidden />
            <p>{getMediaErrorMessage('camera', preview.error)}</p>
            <div className="dialog-actions">
              {isPermissionDenied(preview.error) ? (
                <button
                  type="button"
                  onClick={() => window.desktop.openMediaSettings('camera')}
                >
                  권한 설정 열기
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setAttempt((count) => count + 1)}
              >
                다시 시도
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <label className="camera-preview-field">
        <span>카메라</span>
        <span className="camera-preview-select">
          <select
            value={activeDeviceId}
            onChange={(event) => setDeviceId(event.target.value)}
            disabled={cameras.length === 0}
          >
            {cameras.length === 0 ? (
              <option value={activeDeviceId}>
                {preview.status === 'loading' ? '불러오는 중' : '카메라 없음'}
              </option>
            ) : (
              cameras.map((camera, index) => (
                <option key={camera.deviceId} value={camera.deviceId}>
                  {camera.label || `카메라 ${index + 1}`}
                </option>
              ))
            )}
          </select>
          <ChevronDown aria-hidden />
        </span>
      </label>

      <label className="camera-preview-toggle">
        <span>
          <strong>내 화면 좌우 반전</strong>
          <small>거울처럼 보여요. 상대에게는 반전 없이 보내요</small>
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={isMirrored}
          onChange={(event) => setMirrorSelfView(event.target.checked)}
        />
      </label>

      <label className="camera-preview-toggle">
        <span>
          <strong>항상 비디오 미리보기</strong>
          <small>카메라를 켤 때마다 이 창을 띄워요</small>
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={alwaysPreview}
          onChange={(event) => changeAlwaysPreview(event.target.checked)}
        />
      </label>

      <footer className="dialog-footer">
        <button type="button" className="dialog-secondary" onClick={onCancel}>
          취소
        </button>
        <button
          type="button"
          className="dialog-primary"
          onClick={confirm}
          disabled={preview.status !== 'ready'}
        >
          카메라 켜기
        </button>
      </footer>
    </dialog>,
    document.body,
  );
}
