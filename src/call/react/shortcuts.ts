// A shortcut is the platform's command key (⌘ on macOS, Ctrl elsewhere)
// plus Shift plus one letter, e.g. 'M'.
const isMac = navigator.userAgent.includes('Macintosh');

// Matched by physical key (event.code), so it still works while a Korean
// input mode turns the M key into ㅡ.
export const matchesShortcut = (event: KeyboardEvent, letter: string) =>
  event.code === `Key${letter}` &&
  event.shiftKey &&
  !event.altKey &&
  (isMac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey);

// Shown in tooltips: ⌘⇧M on macOS, Ctrl+Shift+M elsewhere.
export const formatShortcut = (letter: string) =>
  isMac ? `⌘⇧${letter}` : `Ctrl+Shift+${letter}`;

// The aria-keyshortcuts form of the same shortcut.
export const ariaShortcut = (letter: string) =>
  `${isMac ? 'Meta' : 'Control'}+Shift+${letter}`;
