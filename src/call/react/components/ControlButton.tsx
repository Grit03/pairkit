import type { ButtonHTMLAttributes } from 'react';

type ControlButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  // Shown as a tooltip and read by screen readers (icon-only button).
  label: string;
  // 'off': a muted mic or stopped camera, tinted red like Discord/Meet.
  // 'active': something you are sending that others see (screen share).
  tone?: 'default' | 'off' | 'active' | 'danger';
};

// One round icon button in the call control bar.
export function ControlButton({
  label,
  tone = 'default',
  className,
  children,
  ...buttonProps
}: ControlButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      data-tooltip={label}
      data-tone={tone}
      className={className ? `control ${className}` : 'control'}
      {...buttonProps}
    >
      {children}
    </button>
  );
}
