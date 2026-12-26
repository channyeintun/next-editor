import { useRef, type ReactNode, type RefObject } from "react";
import { useModalFocus } from "../hooks/useModalFocus";

interface ModalShellProps {
  /** How wide the card may grow. */
  maxWidthClassName: "max-w-md" | "max-w-xl" | "max-w-3xl";
  centered?: boolean;
  /** The id of the element that titles the dialog, usually its heading. */
  labelledBy: string;
  /**
   * Whether the dialog takes over the page (the default): it is then announced
   * as modal, takes focus on open, keeps Tab inside, closes on Escape and gives
   * focus back on close. A dialog that only mirrors a recording during playback
   * passes false, so the player behind it stays reachable.
   */
  modal?: boolean;
  /**
   * Called for a click on the backdrop whose press and release were both
   * there and, while the dialog is modal, for Escape. A click inside the card
   * never reaches it.
   */
  onDismiss: () => void;
  /** Where focus goes on close, ahead of the element that had it on open. */
  returnFocusTo?: RefObject<HTMLElement | null>;
  children: ReactNode;
}

/**
 * The dimmed, blurred full-screen backdrop and the centered card that the
 * editor's settings dialogs are drawn in.
 */
export default function ModalShell({
  maxWidthClassName,
  centered = false,
  labelledBy,
  modal = true,
  onDismiss,
  returnFocusTo,
  children,
}: ModalShellProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const { onKeyDown } = useModalFocus(cardRef, {
    active: modal,
    onEscape: onDismiss,
    returnFocusTo,
  });
  // The browser clicks the nearest element under both the press and the
  // release, so a drag between the card and the backdrop, either way, clicks
  // the backdrop. Only a press and a release both on the backdrop dismiss.
  const pressedBackdrop = useRef(false);

  return (
    <div
      // Interactive dialogs cover the player bar (101) and lesson start (110).
      // A recording's non-modal mirror leaves the player exposed.
      className={`fixed inset-0 ${modal ? "z-120" : "z-50"} bg-[#0b0d12]/62 backdrop-blur-[2px] ${centered ? "flex items-center p-3 sm:p-6" : "px-4 py-8"}`}
      onMouseDown={(event) => {
        pressedBackdrop.current = event.target === event.currentTarget;
      }}
      onMouseUp={(event) => {
        if (event.target !== event.currentTarget) pressedBackdrop.current = false;
      }}
      onClick={(event) => {
        if (pressedBackdrop.current && event.target === event.currentTarget) onDismiss();
      }}
      onKeyDown={onKeyDown}
    >
      <div
        ref={cardRef}
        role="dialog"
        aria-labelledby={labelledBy}
        aria-modal={modal ? true : undefined}
        // Focusable only while modal: a click on a playback mirror must leave
        // focus where the player's shortcuts still hear the keys.
        tabIndex={modal ? -1 : undefined}
        className={`mx-auto flex max-h-full w-full ${maxWidthClassName} flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#151821] shadow-[0_24px_48px_rgba(2,6,23,0.55)] outline-none`}
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
