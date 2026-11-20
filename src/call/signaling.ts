export type SignalMessage = { senderId: string } & (
  | { type: 'join' }
  | { type: 'leave' }
  | { type: 'description'; description: RTCSessionDescriptionInit }
  | { type: 'candidate'; candidate: RTCIceCandidateInit | null }
);

export type SignalingChannel = {
  send: (message: SignalMessage) => void;
  subscribe: (onMessage: (message: SignalMessage) => void) => void;
  close: () => void;
};

// ponytail: BroadcastChannel only reaches windows of the same app on the same
// machine (fine for local testing). Swap for a WebSocket client with the same
// shape when the signaling server exists.
export const createLocalSignaling = (roomCode: string): SignalingChannel => {
  const channel = new BroadcastChannel(`coffeechat:${roomCode}`);
  return {
    send: (message) => channel.postMessage(message),
    subscribe: (onMessage) => {
      channel.onmessage = (event: MessageEvent<SignalMessage>) =>
        onMessage(event.data);
    },
    close: () => channel.close(),
  };
};
