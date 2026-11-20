import {
  createContext,
  use,
  useCallback,
  useMemo,
  type ReactNode,
} from 'react';
import type { CallSessionStatus } from './session/CallSession';
import { useCallSession } from './useCallSession';
import { useLocalMedia } from './useLocalMedia';
import { useMiniWindow } from './useMiniWindow';

// Until local media is ready its status wins; after that the session's does.
type CallStatus = 'preparing' | 'unavailable' | CallSessionStatus;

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

const CallContext = createContext<CallContextValue | null>(null);

const useCall = () => {
  const context = use(CallContext);
  if (!context)
    throw new Error('Call.* must be rendered inside <Call.Provider>');
  return context;
};

function CallProvider({
  roomCode,
  onLeave,
  children,
}: {
  roomCode: string;
  onLeave: () => void;
  children: ReactNode;
}) {
  const media = useLocalMedia();
  const miniWindow = useMiniWindow();
  const session = useCallSession(roomCode, media.stream, {
    // A small window needs fewer pixels: ask the other side to send less.
    incomingVideoMaxHeight: miniWindow.videoHeightInDevicePixels,
  });

  const status: CallStatus =
    media.status === 'ready' ? session.status : media.status;

  const value = useMemo<CallContextValue>(
    () => ({
      state: {
        localStream: media.stream,
        remoteStream: session.remoteStream,
        status,
        isMicOn: media.isMicOn,
        isCameraOn: media.isCameraOn,
        isMini: miniWindow.isMini,
      },
      actions: {
        toggleMic: media.toggleMic,
        toggleCamera: media.toggleCamera,
        toggleMini: miniWindow.toggleMini,
        leave: onLeave,
      },
    }),
    [
      media.stream,
      media.isMicOn,
      media.isCameraOn,
      media.toggleMic,
      media.toggleCamera,
      session.remoteStream,
      status,
      miniWindow.isMini,
      miniWindow.toggleMini,
      onLeave,
    ],
  );

  return (
    <CallContext value={value}>
      <div className="call" data-mini={miniWindow.isMini}>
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
  unavailable: '카메라나 마이크를 사용할 수 없어요',
};

function Status() {
  const { state } = useCall();
  const label = STATUS_LABELS[state.status];
  if (!label) return null;
  return (
    <div className="call-status">
      <p>{label}</p>
      {state.status === 'unavailable' ? (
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
