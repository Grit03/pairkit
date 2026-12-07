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
  if (room.remoteParticipant)
    return MEDIA_CALL_STATUS[room.remoteParticipant.connectionState];
  return room.isSignalingOpen ? 'waiting' : 'connecting';
};

export type CallStatus = ReturnType<typeof getCallStatus>;
