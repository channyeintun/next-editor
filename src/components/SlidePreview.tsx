import { useEffect, useEffectEvent, useRef } from "react";
import { ChevronLeft, ChevronRight, Minimize2, RefreshCw, X } from "lucide-react";
import type { Slide, SlideEvent } from "../types/slides";
import { useNextEditorMetadata } from "../hooks/useNextEditorContext";
import CustomSlideRenderer from "./CustomSlideRenderer";
import HoverRing from "./hoverRing/HoverRing";
import { useOptionalCollaboration } from "../contexts/CollaborationContext";
import { IFRAME_INTERACTION_MESSAGE_TYPE } from "../core/src/utils/iframeInteractionProtocol";

interface SlidePreviewProps {
  slides: Slide[];
  currentSlideIndex: number;
  onSlideEvent?: (event: SlideEvent) => boolean | void;
  onClose?: () => void;
  isOpen: boolean;
  verticalIndex?: number;
  positioning?: "fixed" | "relative" | "absolute" | "sticky";
}

/** Controls that move with the arrow keys themselves: a field's caret, a slider's value. */
const OWN_ARROW_TARGETS = "input, textarea, [role='slider']";

/**
 * Closing unmounts the focused overlay control, so focus goes back to the Slides
 * button instead of dropping to the page (on the next frame, once the overlay is gone).
 */
const returnFocusToSlidesButton = () =>
  requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-tour="slides"]')?.focus());

function SlidePreview({
  slides,
  currentSlideIndex,
  onSlideEvent,
  onClose,
  isOpen,
  verticalIndex = 0,
  positioning = "fixed",
}: SlidePreviewProps) {
  const isPlaying = useNextEditorMetadata((m) => m.isPlaying);
  const collaboration = useOptionalCollaboration();

  const slideContentRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  const currentSlide = slides[currentSlideIndex];

  const emitSlideEvent = (
    type: SlideEvent["type"],
    slideId?: string,
    isMaximizedState?: boolean,
    indexv?: number,
  ) => {
    onSlideEvent?.({
      type,
      timestamp: performance.now(),
      slideId,
      isMaximized: isMaximizedState,
      indexv,
    });
  };

  // Only when focus was inside the overlay: Escape pressed elsewhere (the Slides
  // button, the media controls) leaves focus where it is.
  const overlayHasFocus = () => overlayRef.current?.contains(document.activeElement) ?? false;

  const handleClose = () => {
    const hadFocus = overlayHasFocus();
    collaboration?.stopFollowing("local-slide-input");
    onClose?.();
    if (hadFocus) returnFocusToSlidesButton();
  };

  const handleMinimize = () => {
    const hadFocus = overlayHasFocus();
    collaboration?.stopFollowing("local-slide-input");
    emitSlideEvent("slide_minimize", currentSlide?.id, false);
    if (hadFocus) returnFocusToSlidesButton();
  };

  // Handle messages from slide frames that run the shared interaction-capture
  // script (see src/utils/iframeInteractionCapture.ts). An effect event, so the
  // listener below stays subscribed while it reads the latest playback state,
  // room and slide.
  const handleSlideFrameMessage = useEffectEvent((event: MessageEvent) => {
    if (isPlaying) return;

    // The code preview's capture script posts to this same window from a same-origin
    // frame. Without this check every preview hover, scroll and mousemove (once per
    // animation frame) was recorded a second time as a slide event, deck open or not.
    // No slide frame on screen (the deck is closed) means no slide interaction.
    const isFromSlideFrame = (source: MessageEventSource | null) =>
      source !== null &&
      Array.from(slideContentRef.current?.querySelectorAll("iframe") ?? []).some(
        (frame) => frame.contentWindow === source,
      );

    // Only frames belonging to this page may drive recording state. Slide and
    // preview frames are sandboxed, so they post from an opaque ("null")
    // origin; everything legitimate is one of those or same-origin. Without
    // this, any page framing the app — the worker sets no frame-ancestors —
    // as well as window.opener and the untrusted runtime preview frame could
    // cancel follow-mode and forge interaction events into a live recording.
    if (event.origin !== "null" && event.origin !== window.location.origin) return;
    if (!isFromSlideFrame(event.source)) return;

    const { type, payload } = event.data || {};
    // payload was dereferenced unguarded, so a bare {type:"IFRAME_INTERACTION"}
    // threw a TypeError inside the listener.
    if (type === IFRAME_INTERACTION_MESSAGE_TYPE && payload && typeof payload === "object") {
      collaboration?.stopFollowing("local-slide-input");
      const interaction = {
        type: payload.type,
        timestamp: performance.now(),
        target: payload.target,
        data: payload.data,
      };

      // Send the interaction event without stale position data
      onSlideEvent?.({
        type: "slide_interaction",
        timestamp: performance.now(),
        slideId: currentSlide?.id,
        interaction,
      });
    }
  });

  useEffect(() => {
    const listener = (event: MessageEvent) => handleSlideFrameMessage(event);
    window.addEventListener("message", listener);
    return () => window.removeEventListener("message", listener);
  }, []);

  // Number of build steps on a slide (0 for html/markdown slides).
  const stepCountOf = (slide?: Slide): number =>
    slide?.contentType === "google-svg" ? (slide.steps?.length ?? 0) : 0;

  const isFirst = currentSlideIndex === 0 && verticalIndex === 0;
  const isLast =
    currentSlideIndex === slides.length - 1 && verticalIndex >= stepCountOf(currentSlide);

  const goToNextSlide = () => {
    if (isPlaying) return;
    collaboration?.stopFollowing("local-slide-input");

    // Reveal the next build step of the current slide before advancing.
    const currentStepCount = stepCountOf(currentSlide);
    if (currentStepCount > 0 && verticalIndex < currentStepCount) {
      const nextIndexv = verticalIndex + 1;
      emitSlideEvent("slide_change", currentSlide?.id, true, nextIndexv);
      return;
    }

    if (currentSlideIndex < slides.length - 1) {
      const newIndex = currentSlideIndex + 1;
      emitSlideEvent("slide_change", slides[newIndex]?.id, true, 0);
    }
  };

  const goToPrevSlide = () => {
    if (isPlaying) return;
    collaboration?.stopFollowing("local-slide-input");

    // Hide the last revealed build step of the current slide first.
    if (stepCountOf(currentSlide) > 0 && verticalIndex > 0) {
      const nextIndexv = verticalIndex - 1;
      emitSlideEvent("slide_change", currentSlide?.id, true, nextIndexv);
      return;
    }

    if (currentSlideIndex > 0) {
      const newIndex = currentSlideIndex - 1;
      // Standalone back-stepping lands fully revealed. A room-wide slide switch
      // always starts from the shared baseline build state.
      const prevIndexv = collaboration?.provider ? 0 : stepCountOf(slides[newIndex]);
      emitSlideEvent("slide_change", slides[newIndex]?.id, true, prevIndexv);
    }
  };

  // Keyboard navigation while the slide preview is open. An effect event, so the
  // listener is added once per opening rather than again on every render.
  const handleDeckKeyDown = useEffectEvent((e: KeyboardEvent) => {
    // A screen clip can cover an open deck without unmounting it.
    if (overlayRef.current?.closest("[inert]")) return;
    switch (e.key) {
      case "ArrowLeft":
      case "ArrowRight":
        // During playback the recording drives the slides, so the arrows stay the
        // player's seek keys (it skips keys taken here); a field or a slider keeps
        // its own arrows.
        if (isPlaying) return;
        if (e.target instanceof Element && e.target.closest(OWN_ARROW_TARGETS)) return;
        e.preventDefault();
        if (e.key === "ArrowLeft") goToPrevSlide();
        else goToNextSlide();
        break;
      case "Escape":
        e.preventDefault();
        handleClose();
        break;
    }
  });

  useEffect(() => {
    if (!isOpen) return;

    const listener = (e: KeyboardEvent) => handleDeckKeyDown(e);
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  if (!currentSlide) {
    const loading = Boolean(collaboration?.provider && collaboration.isTeachingLoading);
    return (
      <>
        <div className={`${positioning} inset-0 z-90 bg-[#0b0d12]/90`} onClick={handleClose} />
        <div className={`${positioning} pointer-events-none inset-0 z-100 @container-size`}>
          <div
            ref={overlayRef}
            role="region"
            aria-label="Presentation slides"
            className="pointer-events-auto absolute inset-1/2 flex aspect-video max-h-full w-[min(100%,80rem,calc(100cqh*16/9))] -translate-1/2 items-center justify-center rounded-2xl bg-slate-900 text-slate-300 shadow-2xl"
          >
            <div className="flex flex-col items-center gap-3 text-sm" role="status">
              <p>{loading ? "Loading shared slide…" : "Shared slide unavailable"}</p>
              <div className="flex items-center gap-2">
                {!loading && collaboration?.provider && collaboration.canRetryAssets ? (
                  <button
                    type="button"
                    onClick={() => collaboration.retryAssets()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs hover:bg-white/15"
                  >
                    <RefreshCw size={14} className="text-slate-400" /> Retry
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={handleClose}
                  data-slides-initial-focus
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs hover:bg-white/15"
                >
                  <X size={14} className="text-slate-400" /> Close
                </button>
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  const isNavigationEnabled = !isPlaying;

  return (
    <>
      <div
        className={`${positioning} inset-0 z-90 bg-[#0b0d12]/90 opacity-0 animate-[fade-in_0.2s_ease-out_forwards] motion-reduce:animate-none motion-reduce:opacity-100`}
        onClick={handleClose}
      />

      {/* A labelled, non-modal region: the media controls and captions stacked above
          it stay operable, and [role=dialog] would switch off the player's keys.
          Sized against the overlay wrapper's height (`cqh`) as well as width so a
          shorter fill container (such as the video export viewport below its header bar)
          scales the 16:9 frame down instead of clipping its top and bottom. */}
      <div className={`${positioning} pointer-events-none inset-0 z-100 @container-size`}>
        <div
          ref={overlayRef}
          role="region"
          aria-label="Presentation slides"
          className="pointer-events-auto absolute inset-1/2 -translate-1/2 bg-slate-900 rounded-2xl overflow-hidden flex flex-col shadow-2xl transition-shadow aspect-video max-h-full w-[min(100%,80rem,calc(100cqh*16/9))]"
          data-cursor-replay-target="slide-preview"
          data-cursor-replay-scale="content"
          onClick={(e) => {
            e.stopPropagation();
          }}
        >
          {/* Slide content area */}
          <div
            ref={slideContentRef}
            className="relative w-full flex-1 bg-black"
            data-cursor-replay-target="slide-content"
            data-cursor-replay-scale="content"
            onClick={(e) => e.stopPropagation()}
          >
            <CustomSlideRenderer
              slides={slides}
              currentSlideIndex={currentSlideIndex}
              currentVerticalIndex={verticalIndex}
            />

            <div className="absolute right-4 top-4 z-10 flex items-center gap-2">
              <button
                type="button"
                onClick={handleMinimize}
                aria-label="Minimize slides"
                className="flex size-9 items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-black/80"
              >
                <Minimize2 className="size-4.5" />
                <HoverRing />
              </button>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close slides"
                data-slides-initial-focus
                className="flex size-9 items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-black/80"
              >
                <X className="size-4.5" />
                <HoverRing />
              </button>
            </div>

            {isNavigationEnabled && (slides.length > 1 || stepCountOf(currentSlide) > 0) && (
              <>
                <button
                  type="button"
                  onClick={goToPrevSlide}
                  disabled={isFirst}
                  aria-label="Previous slide"
                  className="absolute left-4 top-1/2 -translate-y-1/2 flex size-10 items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-black/80 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ChevronLeft className="size-5" />
                  <HoverRing />
                </button>
                <button
                  type="button"
                  onClick={goToNextSlide}
                  disabled={isLast}
                  aria-label="Next slide"
                  className="absolute right-4 top-1/2 -translate-y-1/2 flex size-10 items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-black/80 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ChevronRight className="size-5" />
                  <HoverRing />
                </button>
              </>
            )}

            {/* Slide counter. Reads "Slide 3 of 10" when the user moves; silent during
              playback so it never talks over the narration. */}
            <div
              aria-live={isPlaying ? "off" : "polite"}
              aria-atomic="true"
              className="absolute bottom-4 right-4 rounded-full bg-black/70 px-3 py-1 text-xs font-medium text-white"
            >
              <span className="sr-only">Slide </span>
              {currentSlideIndex + 1}
              <span aria-hidden="true"> / </span>
              <span className="sr-only"> of </span>
              {slides.length}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default SlidePreview;
