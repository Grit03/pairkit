import { useId } from 'react';

// The PairKit mark: two overlapping rings, two people in one call.
// Drawn inline so it follows the brand gradient in index.css.
export function LogoMark({ className }: { className?: string }) {
  const gradientId = useId();
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--brand-from)" />
          <stop offset="1" stopColor="var(--brand-to)" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="14" fill={`url(#${gradientId})`} />
      <circle
        cx="19"
        cy="24"
        r="9"
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        strokeOpacity="0.95"
      />
      <circle cx="29" cy="24" r="9" fill="#fff" fillOpacity="0.32" />
      <circle
        cx="29"
        cy="24"
        r="9"
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        strokeOpacity="0.95"
      />
    </svg>
  );
}
