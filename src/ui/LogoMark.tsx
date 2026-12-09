import { useId } from 'react';

// The app mark: two sails over one hull, two people in one call. Same paths
// as assets/icon.*, drawn inline so it follows the brand tokens in index.css.
export function LogoMark({ className }: { className?: string }) {
  const gradientId = useId();
  return (
    <svg className={className} viewBox="92 92 840 840" aria-hidden>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--brand-highlight)" />
          <stop offset="0.48" stopColor="var(--brand-mid)" />
          <stop offset="1" stopColor="var(--brand-deep)" />
        </linearGradient>
      </defs>
      <rect
        x="92"
        y="92"
        width="840"
        height="840"
        rx="202"
        fill={`url(#${gradientId})`}
      />
      <path
        d="M482 266 C383 344 296 456 270 572 H469 C480 483 493 365 482 266Z"
        fill="var(--brand-ice)"
      />
      <path
        d="M520 254 C628 340 718 454 746 572 H507 C524 476 537 357 520 254Z"
        fill="#fff"
      />
      <path
        d="M252 614 H772 C718 691 660 732 589 732 H435 C363 732 306 691 252 614Z"
        fill="#fff"
      />
    </svg>
  );
}
