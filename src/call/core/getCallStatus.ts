import type { Room } from './Room';

const MEDIA_CALL_STATUS = {
  new: 'connecting',
  connecting: 'connecting',
  connected: 'inCall',
  disconnected: 'reconnecting',
  failed: 'failed',
  closed: 'closed',
} as const satisfies Record<RTCPeerConnectionState, string>;

export const getCallStatus = (room: Room) => {
  if (room.disconnectReason) return room.disconnectReason;
  const participant = room.remoteParticipant;
  if (participant) {
    // Whatever the state while an ICE restart is under way, it is not over.
    if (participant.isRestarting) return 'reconnecting';
    // Media is up but their state is not in yet: still connecting, so no
    // tile shows a guess of their camera or screen.
    if (
      participant.connectionState === 'connected' &&
      !participant.hasDeviceState
    )
      return 'connecting';
    return MEDIA_CALL_STATUS[participant.connectionState];
  }
  return room.isSignalingOpen ? 'waiting' : 'connecting';
};

export type CallStatus = ReturnType<typeof getCallStatus>;
