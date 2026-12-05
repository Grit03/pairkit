import { ChevronDown, LoaderCircle, VideoOff } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { listCameras } from '../../core/localTracks';
import {
  acquireTrack,
  getMediaErrorMessage,
  isPermissionDenied,
} from '../localMedia';
import {
  loadAlwaysPreviewCamera,
  loadCameraDeviceId,
  saveAlwaysPreviewCamera,
  saveCameraDeviceId,
} from '../settings';
import {
  setMirrorSelfView,
  useMirrorSelfView,
} from '../hooks/useMirrorSelfView';
import { ModalDialog } from './ModalDialog';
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
  const [deviceId, setDeviceId] = useState(loadCameraDeviceId);
  const [attempt, setAttempt] = useState(0);
  const [preview, setPreview] = useState<Preview>({ status: 'loading' });
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [alwaysPreview, setAlwaysPreview] = useState(loadAlwaysPreviewCamera);
  const isMirrored = useMirrorSelfView();
  const handedOverRef = useRef<MediaStreamTrack | null>(null);

  // Opens the chosen camera. Switching cameras (or closing) stops the
  // previous preview, once it has opened, unless it was handed over.
  useEffect(() => {
    const controller = new AbortController();
    const opening = acquireTrack('camera', deviceId);
    opening.then(
      async (track) => {
        if (controller.signal.aborted) return;
        setPreview({ status: 'ready', track });
        // Camera names are only readable once one is open.
        const found = await listCameras();
        if (!controller.signal.aborted) setCameras(found);
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setPreview({ status: 'error', error });
      },
    );
    return () => {
      controller.abort();
      opening.then(
        (track) => {
          if (track !== handedOverRef.current) track.stop();
        },
        () => {},
      );
    };
  }, [deviceId, attempt]);

  // Loading is set here, in the event, not in the effect it triggers.
  // https://react.dev/learn/you-might-not-need-an-effect#sending-a-post-request
  const changeCamera = (nextDeviceId: string) => {
    setPreview({ status: 'loading' });
    setDeviceId(nextDeviceId);
  };

  const retry = () => {
    setPreview({ status: 'loading' });
    setAttempt((count) => count + 1);
  };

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

  return (
    <ModalDialog title="비디오 설정" onClose={onCancel}>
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
              <button type="button" onClick={retry}>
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
            onChange={(event) => changeCamera(event.target.value)}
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
    </ModalDialog>
  );
}
