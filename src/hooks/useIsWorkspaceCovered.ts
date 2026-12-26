import { usePdfOpen } from "../components/pdf/PdfSurface";
import { useContext } from "react";
import { ScreenClipOpenContext } from "../contexts/ScreenClipOpenContext";
import { useSlidesContext } from "../contexts/SlidesContext";
import { useWhiteboardContext } from "../contexts/WhiteboardContext";

/**
 * A maximized deck, whiteboard or screen clip makes the workspace inert.
 * Keyboard focus and screen readers cannot reach controls hidden under
 * the overlay. The player bar sits outside.
 */
export function useIsWorkspaceCovered(): boolean {
  const pdfOpen = usePdfOpen();
  const slides = useSlidesContext();
  const whiteboard = useWhiteboardContext();
  const clipOpen = useContext(ScreenClipOpenContext);
  return (
    (slides.previewState.isOpen && slides.previewState.isMaximized === true) ||
    whiteboard.isOpen ||
    clipOpen ||
    pdfOpen
  );
}

/**
 * Whether slides, the whiteboard or a screen clip are open, so this member's published surface
 * is that overlay (see CollaborationSurfaceBridge) and the editor's selection,
 * cursor and viewport are not published over it. Unlike useIsWorkspaceCovered,
 * an open deck counts even when it is not maximized.
 */
export function useIsEditorCovered(): boolean {
  const pdfOpen = usePdfOpen();
  const slides = useSlidesContext();
  const whiteboard = useWhiteboardContext();
  const clipOpen = useContext(ScreenClipOpenContext);
  return slides.previewState.isOpen || whiteboard.isOpen || clipOpen || pdfOpen;
}
