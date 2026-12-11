// Below their voice, so a sound never talks over them.
const SOUND_VOLUME = 0.5;

// One element per sound, kept after its first play so replaying it loads
// nothing again.
const players = new Map<string, HTMLAudioElement>();

// Plays a short sound (an imported asset's URL) from the start, even if it
// is still playing, so sounds close together are each heard.
export const playSound = (url: string) => {
  let player = players.get(url);
  if (!player) {
    player = new Audio(url);
    player.volume = SOUND_VOLUME;
    players.set(url, player);
  }
  player.currentTime = 0;
  player.play().catch(console.error);
};
