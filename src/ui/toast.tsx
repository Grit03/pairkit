import { CircleAlert, CircleCheck, X } from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

type ToastVariant = 'error' | 'success';

// One follow-up the user can take right from the notice (e.g. open settings).
type ToastAction = { label: string; onClick: () => void };

type Toast = {
  id: number;
  message: string;
  variant: ToastVariant;
  action?: ToastAction;
};

type ShowToast = (
  message: string,
  variant?: ToastVariant,
  action?: ToastAction,
) => void;

const TOAST_DURATION_MS = 4000;
const MAX_VISIBLE_TOASTS = 3;

const ToastContext = createContext<ShowToast | null>(null);

let nextToastId = 0;

// Short, non-blocking notices for things that failed (or finished) in the
// background, e.g. the room code could not be copied.
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback<ShowToast>(
    (message, variant = 'error', action) => {
      setToasts((current) => {
        // The same notice twice in a row (double click) stays a single toast.
        if (current.some((toast) => toast.message === message)) return current;
        const toast = { id: nextToastId++, message, variant, action };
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
  onDismiss: (id: number) => void;
}) {
  const [isPaused, setIsPaused] = useState(false);

  // Hovering keeps the toast up so it can actually be read.
  useEffect(() => {
    if (isPaused) return;
    const timer = setTimeout(() => onDismiss(toast.id), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [isPaused, onDismiss, toast.id]);

  const Icon = toast.variant === 'error' ? CircleAlert : CircleCheck;

  return (
    <li
      className="toast"
      data-variant={toast.variant}
      // Errors interrupt the screen reader, other notices wait their turn.
      role={toast.variant === 'error' ? 'alert' : 'status'}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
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
