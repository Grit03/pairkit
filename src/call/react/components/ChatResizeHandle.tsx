import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { CHAT_MAX_WIDTH, CHAT_MIN_WIDTH, clampChatWidth } from '../settings';

// How far one arrow key press moves the edge.
const KEY_STEP = 20;

type ChatResizeHandleProps = {
  width: number;
  // Called on every move, so the chat follows the pointer.
  onResize: (width: number) => void;
  // Called once with the width it was let go at.
  onResizeEnd: (width: number) => void;
};

// The chat's left edge: drag it to make the chat wider or narrower.
export function ChatResizeHandle({
  width,
  onResize,
  onResizeEnd,
}: ChatResizeHandleProps) {
  const dragRef = useRef<{ startX: number; startWidth: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Pointer capture keeps the moves coming while the pointer is over the
  // video or outside the window.
  // https://developer.mozilla.org/en-US/docs/Web/API/Element/setPointerCapture
  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    // No text selection in the messages while dragging.
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { startX: event.clientX, startWidth: width };
    setIsDragging(true);
  };

  // The chat is on the right, so moving left makes it wider.
  const widthAt = (
    clientX: number,
    drag: { startX: number; startWidth: number },
  ) => clampChatWidth(drag.startWidth + drag.startX - clientX);

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag) onResize(widthAt(event.clientX, drag));
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    setIsDragging(false);
    onResizeEnd(widthAt(event.clientX, drag));
  };

  // A focusable separator is resized with the arrow keys, like a slider.
  // https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step =
      event.key === 'ArrowLeft'
        ? KEY_STEP
        : event.key === 'ArrowRight'
          ? -KEY_STEP
          : 0;
    if (!step) return;
    event.preventDefault();
    onResizeEnd(clampChatWidth(width + step));
  };

  return (
    <div
      className="chat-resize"
      role="separator"
      aria-orientation="vertical"
      aria-label="채팅 너비"
      aria-valuemin={CHAT_MIN_WIDTH}
      aria-valuemax={CHAT_MAX_WIDTH}
      aria-valuenow={width}
      tabIndex={0}
      data-dragging={isDragging}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKeyDown}
    />
  );
}
