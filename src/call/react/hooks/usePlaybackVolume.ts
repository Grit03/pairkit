import { useSyncExternalStore } from 'react';
import {
  loadPlaybackVolume,
  savePlaybackVolume,
  type PlaybackSource,
} from '../settings';

// How loud you hear their voice and their shared screen, each on its own.
// Playback only: it changes nothing the other person sends.
// Shared values, so the tile's slider and the element that plays the sound
// (which live apart) stay in step.
const volumes: Record<PlaybackSource, number> = {
  voice: loadPlaybackVolume('voice'),
  screenShare: loadPlaybackVolume('screenShare'),
};
// The level to go back to when unmuting with the speaker button.
const lastAudible: Record<PlaybackSource, number> = {
  voice: volumes.voice || 1,
  screenShare: volumes.screenShare || 1,
};
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const setPlaybackVolume = (source: PlaybackSource, volume: number) => {
  volumes[source] = volume;
  if (volume > 0) lastAudible[source] = volume;
  savePlaybackVolume(source, volume);
  for (const listener of listeners) listener();
};

export const togglePlaybackMute = (source: PlaybackSource) =>
  setPlaybackVolume(source, volumes[source] > 0 ? 0 : lastAudible[source]);

export const usePlaybackVolume = (source: PlaybackSource) =>
  useSyncExternalStore(subscribe, () => volumes[source]);
