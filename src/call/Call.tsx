import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { usePeerCall, type CallStatus } from './usePeerCall';

type CallContextValue = {
  state: {
    localStream: MediaStream | null;
    remoteStream: MediaStream | null;
    status: CallStatus;
    isMicOn: boolean;
    isCameraOn: boolean;
    isMini: boolean;
  };
  actions: {
    toggleMic: () => void;
    toggleCamera: () => void;
    toggleMini: () => void;
    leave: () => void;
  };
};

// Must match MINI_SIZE.height in main.ts.
const MINI_WINDOW_HEIGHT = 203;

const CallContext = createContext<CallContextValue | null>(null);

const useCall = () => {
  const context = use(CallContext);
  if (!context)
    throw new Error('Call.* must be rendered inside <Call.Provider>');
  return context;
};

const setTracksEnabled = (
  tracks: MediaStreamTrack[] | undefined,
  isEnabled: boolean,
) => tracks?.forEach((track) => (track.enabled = isEnabled));

function CallProvider({
  roomCode,
  onLeave,
  children,
}: {
  roomCode: string;
  onLeave: () => void;
  children: ReactNode;
}) {
  const { localStream, remoteStream, status, requestRemoteMaxHeight } =
    usePeerCall(roomCode);
  const [isMicOn, setIsMicOn] = useState(true);
  const [isCameraOn, setIsCameraOn] = useState(true);
  const [isMini, setIsMini] = useState(false);

  // Muting disables the track (sends silence/black) without renegotiating.
  const toggleMic = useCallback(() => {
    setTracksEnabled(localStream?.getAudioTracks(), !isMicOn);
    setIsMicOn(!isMicOn);
  }, [localStream, isMicOn]);

  const toggleCamera = useCallback(() => {
    setTracksEnabled(localStream?.getVideoTracks(), !isCameraOn);
    setIsCameraOn(!isCameraOn);
  }, [localStream, isCameraOn]);

  const toggleMini = useCallback(() => setIsMini((wasMini) => !wasMini), []);

  useEffect(() => {
    window.desktop.setMiniMode(isMini);
    // Ask the peer for only the pixels the mini window can show.
    requestRemoteMaxHeight(
      isMini ? Math.round(MINI_WINDOW_HEIGHT * window.devicePixelRatio) : null,
    );
  }, [isMini, requestRemoteMaxHeight]);

  // Restore the normal window if the call ends while floating.
  useEffect(() => () => window.desktop.setMiniMode(false), []);

  const value = useMemo<CallContextValue>(
    () => ({
      state: { localStream, remoteStream, status, isMicOn, isCameraOn, isMini },
      actions: { toggleMic, toggleCamera, toggleMini, leave: onLeave },
    }),
    [
      localStream,
      remoteStream,
      status,
      isMicOn,
      isCameraOn,
      isMini,
      toggleMic,
      toggleCamera,
      toggleMini,
      onLeave,
    ],
  );

  return (
    <CallContext value={value}>
      <div className="call" data-mini={isMini}>
        {children}
      </div>
    </CallContext>
  );
}

function VideoView({
  stream,
  className,
  muted,
}: {
  stream: MediaStream | null;
  className: string;
  muted?: boolean;
}) {
  const attachStream = useCallback(
    (video: HTMLVideoElement | null) => {
      if (!video) return;
      video.srcObject = stream;
      return () => {
        video.srcObject = null;
      };
    },
    [stream],
  );
  return (
    <video
      ref={attachStream}
      className={className}
      autoPlay
      playsInline
      muted={muted}
    />
  );
}

function RemoteVideo() {
  const { state } = useCall();
  return <VideoView stream={state.remoteStream} className="remote-video" />;
}

function LocalVideo() {
  const { state } = useCall();
  // Always muted so you don't hear yourself.
  return <VideoView stream={state.localStream} className="local-video" muted />;
}

const STATUS_LABELS: Partial<Record<CallStatus, string>> = {
  preparing: '카메라 준비 중',
  waiting: '상대를 기다리는 중',
  new: '연결 준비 중',
  connecting: '연결 중',
  disconnected: '연결이 불안정해요',
  failed: '연결에 실패했어요',
  'room-full': '이미 두 명이 통화 중인 방이에요',
  'signaling-lost': '서버에 연결할 수 없어요',
  error: '카메라나 마이크를 사용할 수 없어요',
};

function Status() {
  const { state } = useCall();
  const label = STATUS_LABELS[state.status];
  if (!label) return null;
  return (
    <div className="call-status">
      <p>{label}</p>
      {state.status === 'error' ? (
        <button onClick={window.desktop.openMediaSettings}>
          권한 설정 열기
        </button>
      ) : null}
    </div>
  );
}

function Controls() {
  const { state, actions } = useCall();
  return (
    <div className="call-controls">
      <button onClick={actions.toggleMic}>
        {state.isMicOn ? '음소거' : '음소거 해제'}
      </button>
      <button onClick={actions.toggleCamera}>
        {state.isCameraOn ? '카메라 끄기' : '카메라 켜기'}
      </button>
      <button onClick={actions.toggleMini}>
        {state.isMini ? '크게 보기' : '작게 띄우기'}
      </button>
      <button className="leave" onClick={actions.leave}>
        나가기
      </button>
    </div>
  );
}

export const Call = {
  Provider: CallProvider,
  RemoteVideo,
  LocalVideo,
  Status,
  Controls,
};
