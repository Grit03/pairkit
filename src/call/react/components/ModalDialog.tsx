import { X } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

// showModal: focus moves in, Esc closes, the call behind becomes inert.
// A ref callback opens it as it mounts, with no effect. StrictMode attaches
// refs twice: open only once.
// https://developer.mozilla.org/en-US/docs/Web/API/HTMLDialogElement/showModal
const showModal = (dialog: HTMLDialogElement | null) => {
  if (dialog && !dialog.open) dialog.showModal();
};

type ModalDialogProps = {
  title: string;
  // Closing by any means: the close button, Esc or a click on the backdrop.
  onClose: () => void;
  // Extra icon buttons before the close button.
  headerActions?: ReactNode;
  className?: string;
  children: ReactNode;
};

// A modal over the call, with a title and a close button. It is open while
// it is rendered: the parent unmounts it to close it.
export function ModalDialog({
  title,
  onClose,
  headerActions,
  className,
  children,
}: ModalDialogProps) {
  const titleId = useId();

  return createPortal(
    <dialog
      ref={showModal}
      className={className ? `dialog ${className}` : 'dialog'}
      aria-labelledby={titleId}
      // Light dismiss: a click on the backdrop (never inside the dialog,
      // padding included) or Esc closes it, then onClose runs.
      // https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog#closedby
      closedby="any"
      onClose={onClose}
    >
      <header className="dialog-header">
        <h2 id={titleId}>{title}</h2>
        <div className="dialog-header-actions">
          {headerActions}
          <button
            type="button"
            className="dialog-icon-button"
            onClick={onClose}
            aria-label="닫기"
          >
            <X aria-hidden />
          </button>
        </div>
      </header>
      {children}
    </dialog>,
    document.body,
  );
}
