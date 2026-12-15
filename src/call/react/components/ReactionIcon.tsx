import type { ReactElement } from 'react';
import type { Reaction } from '../../core/chat';

const FACE = '#ffc83d';
const FEATURE = '#5b3a1a';

// What a reaction is called, for its button and for screen readers.
export const REACTION_LABELS: Record<Reaction, string> = {
  heart: '하트',
  'thumbs-up': '좋아요',
  laugh: '웃겨요',
  wow: '놀라워요',
  sad: '슬퍼요',
};

const Face = () => <circle cx="12" cy="12" r="10" fill={FACE} />;

// Drawn here in flat colors, so it looks the same on every system instead
// of following the system emoji font.
const DRAWINGS: Record<Reaction, ReactElement> = {
  heart: (
    <path
      d="M12 20.5C6.6 16.4 2.5 13 2.5 8.6 2.5 5.8 4.6 3.6 7.3 3.6c1.9 0 3.6 1 4.7 2.7 1.1-1.7 2.8-2.7 4.7-2.7 2.7 0 4.8 2.2 4.8 5 0 4.4-4.1 7.8-9.5 11.9Z"
      fill="#f2545b"
    />
  ),
  'thumbs-up': (
    <>
      <rect x="2" y="10" width="4.5" height="11" rx="1.5" fill="#f0a430" />
      <path
        d="M8 10.5 11.6 3.9c.6-1.1 2.2-1 2.6.2.4 1 .2 2.4-.3 3.9l-.3.9h5.3c1.4 0 2.4 1.3 2 2.6l-1.6 7.2c-.3 1.3-1.4 2.2-2.7 2.2H8Z"
        fill={FACE}
      />
    </>
  ),
  laugh: (
    <>
      <Face />
      <path
        d="M6.8 9.6 8.6 8l1.8 1.6M13.6 9.6 15.4 8l1.8 1.6"
        stroke={FEATURE}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path
        d="M6.8 12.6h10.4c0 3.2-2.3 5.6-5.2 5.6s-5.2-2.4-5.2-5.6Z"
        fill={FEATURE}
      />
      <path
        d="M9.4 17.2c.7-1 1.6-1.4 2.6-1.4s1.9.4 2.6 1.4c-.8.6-1.7 1-2.6 1s-1.8-.4-2.6-1Z"
        fill="#f2545b"
      />
    </>
  ),
  wow: (
    <>
      <Face />
      <path
        d="M6.8 6.8 9.4 6M17.2 6.8 14.6 6"
        stroke={FEATURE}
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <ellipse cx="8.6" cy="9.8" rx="1.3" ry="1.7" fill={FEATURE} />
      <ellipse cx="15.4" cy="9.8" rx="1.3" ry="1.7" fill={FEATURE} />
      <ellipse cx="12" cy="16" rx="2.4" ry="2.9" fill={FEATURE} />
    </>
  ),
  sad: (
    <>
      <Face />
      <path
        d="M6.6 8.4 9.4 7.2M17.4 8.4 14.6 7.2"
        stroke={FEATURE}
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <circle cx="8.6" cy="10.6" r="1.3" fill={FEATURE} />
      <circle cx="15.4" cy="10.6" r="1.3" fill={FEATURE} />
      <path
        d="M8.8 17c.8-1.1 1.9-1.6 3.2-1.6s2.4.5 3.2 1.6"
        stroke={FEATURE}
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M17.6 13c.9 1.3 1.6 2.3 1.6 3.1a1.6 1.6 0 0 1-3.2 0c0-.8.7-1.8 1.6-3.1Z"
        fill="#4aa3ff"
      />
    </>
  ),
};

export function ReactionIcon({ reaction }: { reaction: Reaction }) {
  return (
    <svg className="reaction-icon" viewBox="0 0 24 24" aria-hidden>
      {DRAWINGS[reaction]}
    </svg>
  );
}
