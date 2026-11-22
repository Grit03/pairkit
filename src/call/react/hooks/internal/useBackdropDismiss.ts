import { useRef, type MouseEvent, type PointerEvent } from 'react';

const isOutside = (
  event: MouseEvent<HTMLElement> | PointerEvent<HTMLElement>,
) => {
  const box = event.currentTarget.getBoundingClientRect();
  return (
    event.clientX < box.left ||
    event.clientX > box.right ||
    event.clientY < box.top ||
    event.clientY > box.bottom
  );
};

// Closes a modal <dialog> on a click on its backdrop.
// A click lands on the <dialog> element itself both on the backdrop and on
// the dialog's own padding and the gaps between its children, so the target
// alone can't tell them apart: the pointer position must be outside the box.
// The press must start outside too, so selecting or dragging from inside and
// letting go over the backdrop keeps the dialog open.
export const useBackdropDismiss = (onDismiss: () => void) => {
  const pressedOutsideRef = useRef(false);

  return {
    onPointerDown: (event: PointerEvent<HTMLDialogElement>) => {
      pressedOutsideRef.current =
        event.target === event.currentTarget && isOutside(event);
    },
    onClick: (event: MouseEvent<HTMLDialogElement>) => {
      const pressedOutside = pressedOutsideRef.current;
      pressedOutsideRef.current = false;
      if (
        pressedOutside &&
        event.target === event.currentTarget &&
        isOutside(event)
      )
        onDismiss();
    },
  };
};
