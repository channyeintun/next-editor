import { Suspense, useEffect, useId, useState } from "react";
import { Presentation, Circle } from "lucide-react";
import { useNextEditorMetadata } from "../hooks/useNextEditorContext";
import { useSlidesContext } from "../contexts/SlidesContext";
import { useOptionalCollaboration } from "../contexts/CollaborationContext";
import { useWhiteboardContext } from "../contexts/WhiteboardContext";
import { lazyWithRecovery } from "../routeRecovery";
import HoverRing from "./hoverRing/HoverRing";

// Only an author opens the deck manager (never in playback, a take or a room), so a
// learner's editor does not load it, or the Google Slides import behind it.
const SlidesManager = lazyWithRecovery(() => import("./SlidesManager"), "SlidesManager");

/**
 * After the user opens the presentation, focus moves into it (the next frame, once
 * it is on screen) so the next Tab reaches its controls, not the page behind it.
 * Opens driven by playback or by following a collaborator never move focus.
 */
const focusPresentation = () =>
  requestAnimationFrame(() =>
    document.querySelector<HTMLElement>("[data-slides-initial-focus]")?.focus(),
  );

export default function SlidesButton({
  presentationToggleOnly = false,
}: {
  /** Force the button into slide-visibility-toggle mode and hide the manager
   *  (used in read-only mode, where editing the deck isn't available). */
  presentationToggleOnly?: boolean;
}) {
  const { isRecording, usesPlaybackModel } = useNextEditorMetadata((m) => ({
    isRecording: m.isRecording,
    usesPlaybackModel: m.usesPlaybackModel,
  }));
  const [showManager, setShowManager] = useState(false);
  const managerId = useId();
  const collaboration = useOptionalCollaboration();
  const whiteboard = useWhiteboardContext();

  const {
    slides,
    previewState,
    saveFailed,
    setSlides,
    openPresentation,
    startPresentation,
    closePresentation,
  } = useSlidesContext();

  const hasSlides = slides.length > 0;
  const roomPresentationOnly = Boolean(collaboration?.provider || collaboration?.isCreatingRoom);
  // In recording/playback/presentation states, this button should only act as a slide visibility toggle.
  const showPresentationToggle =
    presentationToggleOnly ||
    roomPresentationOnly ||
    usesPlaybackModel ||
    isRecording ||
    previewState.isOpen;
  const isPresentationVisible = previewState.isOpen && previewState.isMaximized === true;
  const isManagerOpen = showManager && !showPresentationToggle;

  useEffect(() => {
    if (showPresentationToggle) {
      setShowManager(false);
    }
  }, [showPresentationToggle]);

  const handlePresentationToggle = () => {
    if (!hasSlides) {
      return;
    }

    // A playing lesson plays on: the replay keeps the viewer's deck as they left it until
    // the recording next opens, closes or resizes it (machine/viewerPanels.ts).
    collaboration?.stopFollowing("local-surface-change");

    if (isPresentationVisible) {
      closePresentation();
      return;
    }

    if (whiteboard.isOpen) whiteboard.setOpen(false);
    openPresentation();
    focusPresentation();
  };

  // Read-only/toggle-only mode is purely for showing an existing deck, so there's
  // nothing to render when the project has no slides.
  if ((presentationToggleOnly || roomPresentationOnly) && !hasSlides) {
    return null;
  }

  return (
    <div className="relative">
      <button
        data-tour="slides"
        data-cursor-replay-target="header-slides"
        data-cursor-replay-scale="content"
        type="button"
        onClick={() => {
          if (showPresentationToggle) {
            handlePresentationToggle();
            return;
          }

          setShowManager(!showManager);
        }}
        disabled={showPresentationToggle && !hasSlides}
        // As a slide-visibility toggle the name stays "Slides" and aria-pressed carries
        // the state (Show/Hide stays in the title); as the manager's trigger it is a
        // disclosure, so it reports aria-expanded and names the dropdown it opens.
        aria-pressed={showPresentationToggle ? isPresentationVisible : undefined}
        aria-expanded={showPresentationToggle ? undefined : isManagerOpen}
        aria-controls={isManagerOpen ? managerId : undefined}
        aria-label={showPresentationToggle ? "Slides" : "Manage presentation slides"}
        className={`flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
          showPresentationToggle
            ? isPresentationVisible
              ? "bg-[#273449] text-white"
              : "text-slate-400 hover:bg-white/5 hover:text-white"
            : showManager
              ? "bg-[#273449] text-white"
              : "text-slate-400 hover:bg-white/5 hover:text-white"
        } ${showPresentationToggle && !hasSlides ? "cursor-not-allowed opacity-50" : ""}`}
        title={
          showPresentationToggle
            ? isPresentationVisible
              ? "Hide slides"
              : "Show slides"
            : "Manage presentation slides"
        }
      >
        <Presentation
          className={`transition-transform duration-300 size-4 ${showManager || isPresentationVisible ? "scale-110" : ""}`}
        />
        {hasSlides && (
          <span
            className={`flex items-center justify-center min-w-4.5 h-4.5 px-1 rounded-md text-[10px] font-black ${
              showManager || isPresentationVisible
                ? "bg-[#5da4ff] text-slate-950"
                : "bg-slate-700 text-slate-200"
            }`}
          >
            {slides.length}
          </span>
        )}
        <HoverRing />
      </button>

      {/* Recording indicator for slides */}
      {isRecording && slides.length > 0 && (
        <div className="absolute -top-1 -right-1 flex">
          <Circle className="fill-rose-500 text-rose-500 animate-pulse size-2.5" />
        </div>
      )}

      {/* Slides Manager Dropdown */}
      {isManagerOpen && (
        <>
          {/* Backdrop for mobile/click away */}
          <div className="fixed inset-0 z-103 bg-black/5" onClick={() => setShowManager(false)} />
          <div
            id={managerId}
            className="fixed inset-x-4 top-20 z-104 animate-in fade-in slide-in-from-top-2 duration-300 ease-out origin-top sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-3 sm:w-auto sm:origin-top-right"
          >
            <Suspense fallback={null}>
              <SlidesManager
                slides={slides}
                saveFailed={saveFailed}
                onSlidesChange={setSlides}
                onStartPresentation={() => {
                  startPresentation();
                  setShowManager(false);
                  focusPresentation();
                }}
                onClose={() => setShowManager(false)}
              />
            </Suspense>
          </div>
        </>
      )}
    </div>
  );
}
