import type { ButtonHTMLAttributes } from 'react';
import { ariaShortcut, formatShortcut } from '../shortcuts';

type ControlButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  // Shown as a tooltip and read by screen readers (icon-only button).
  label: string;
  // 'off': a muted mic or stopped camera, tinted red.
  // 'active': something you are sending that others see (screen share).
  tone?: 'default' | 'off' | 'active' | 'danger';
  // Letter of the button's keyboard shortcut, added to the tooltip.
  shortcut?: string;
};

// One round icon button in the call control bar.
export function ControlButton({
  label,
  tone = 'default',
  shortcut,
  className,
  children,
  ...buttonProps
}: ControlButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-keyshortcuts={shortcut && ariaShortcut(shortcut)}
      data-tooltip={shortcut ? `${label} (${formatShortcut(shortcut)})` : label}
      data-tone={tone}
      className={className ? `control ${className}` : 'control'}
      {...buttonProps}
    >
      {children}
    </button>
  );
}
