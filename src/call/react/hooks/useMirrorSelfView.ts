import { useSyncExternalStore } from 'react';
import { loadMirrorSelfView, saveMirrorSelfView } from '../localMedia';

// Whether your own video is shown mirrored. Display only: the other person
// always gets the camera as it is, so text you hold up reads correctly to them.
// One shared value so the self view follows the switch in camera settings.
let isMirrored = loadMirrorSelfView();
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const setMirrorSelfView = (mirrored: boolean) => {
  isMirrored = mirrored;
  saveMirrorSelfView(mirrored);
  for (const listener of listeners) listener();
};

export const useMirrorSelfView = () =>
  useSyncExternalStore(subscribe, () => isMirrored);
