import {
  SCREEN_SHARE_MODES,
  SCREEN_SHARE_PRESETS,
  type ScreenShareMode,
} from '../core/mediaQuality';

// What each mode is for, in the user's words. Every mode needs one.
const MODE_COPY = {
  text: { title: '선명하게', useCase: '문서·코드' },
  motion: { title: '부드럽게', useCase: '영상·애니메이션' },
} as const satisfies Record<
  ScreenShareMode,
  { title: string; useCase: string }
>;

// The quality choices in the picker and the sharing menu. The numbers come
// from the presets, so the label never drifts from what is actually sent.
export const SCREEN_SHARE_OPTIONS = SCREEN_SHARE_MODES.map((mode) => {
  const { maxHeight, maxFramerate } = SCREEN_SHARE_PRESETS[mode];
  const { title, useCase } = MODE_COPY[mode];
  return {
    mode,
    title,
    detail: `${useCase} · 최대 ${maxHeight}p ${maxFramerate}fps`,
  };
});
