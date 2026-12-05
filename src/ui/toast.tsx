import { CircleAlert, CircleCheck, X } from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';

type ToastVariant = 'error' | 'success';

// One follow-up the user can take right from the notice (e.g. open settings).
type ToastAction = { label: string; onClick: () => void };

type Toast = {
  id: string;
  message: string;
  variant: ToastVariant;
  action?: ToastAction;
};

type ShowToast = (
  message: string,
  variant?: ToastVariant,
  action?: ToastAction,
) => void;

const MAX_VISIBLE_TOASTS = 3;
// The CSS animation that sets how long a toast stays (see index.css).
const LIFETIME_ANIMATION = 'toast-lifetime';

const ToastContext = createContext<ShowToast | null>(null);

// Short, non-blocking notices for things that failed (or finished) in the
// background, e.g. the room code could not be copied.
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback<ShowToast>(
    (message, variant = 'error', action) => {
      setToasts((current) => {
        // The same notice twice in a row (double click) stays a single toast.
        if (current.some((toast) => toast.message === message)) return current;
        const toast = { id: crypto.randomUUID(), message, variant, action };
        return [...current, toast].slice(-MAX_VISIBLE_TOASTS);
      });
    },
    [],
  );

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      <ol className="toast-region" aria-label="알림">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </ol>
    </ToastContext.Provider>
  );
}

function ToastItem({
  toast,
  onDismiss,
}: {
  toast: Toast;
  onDismiss: (id: string) => void;
}) {
  const Icon = toast.variant === 'error' ? CircleAlert : CircleCheck;

  return (
    <li
      className="toast"
      data-variant={toast.variant}
      // Errors interrupt the screen reader, other notices wait their turn.
      role={toast.variant === 'error' ? 'alert' : 'status'}
      // Its lifetime runs in CSS, which also pauses it on hover and focus.
      onAnimationEnd={(event) => {
        if (event.animationName === LIFETIME_ANIMATION) onDismiss(toast.id);
      }}
    >
      <Icon className="toast-icon" aria-hidden />
      <span className="toast-message">{toast.message}</span>
      {toast.action ? (
        <button
          type="button"
          className="toast-action"
          onClick={() => {
            toast.action?.onClick();
            onDismiss(toast.id);
          }}
        >
          {toast.action.label}
        </button>
      ) : null}
      <button
        type="button"
        className="toast-close"
        onClick={() => onDismiss(toast.id)}
        aria-label="알림 닫기"
      >
        <X aria-hidden />
      </button>
    </li>
  );
}

export function useToast() {
  const showToast = useContext(ToastContext);
  if (!showToast)
    throw new Error('useToast must be used inside <ToastProvider>');
  return showToast;
}
