// An interruption can heal on its own. Recovery starts only once an
// established media connection fails, and lasts until it connects again.
export type ConnectionPhase =
  | 'joining'
  | 'connected'
  | 'interrupted'
  | 'recovering';

export const nextConnectionPhase = (
  previous: ConnectionPhase,
  state: RTCPeerConnectionState,
): ConnectionPhase => {
  if (state === 'connected') return 'connected';
  if (previous === 'joining') return 'joining';
  if (state === 'failed' || previous === 'recovering') return 'recovering';
  return 'interrupted';
};
