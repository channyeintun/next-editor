import { Suspense, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { useSearchParams } from "react-router";
import type { Recording } from "../core/src";
import {
  useNextEditorActions,
  useNextEditorMetadata,
  useNextEditorPlayback,
} from "../hooks/useNextEditorContext";
import { useWhiteboardContext } from "../contexts/WhiteboardContext";
import { usePostRecordingTarget } from "../hooks/usePostRecordingTarget";
import { usePlaybackSettings } from "../hooks/usePlaybackSettings";
import { useDemoEmbedLargeControls } from "../hooks/useDemoEmbedLargeControls";
import { useOnPlaybackEnded } from "../hooks/useOnPlaybackEnded";
import { useApplyPersistedPlaybackSettings } from "../hooks/useApplyPersistedPlaybackSettings";
import { useAutoplayOnLoad } from "../hooks/useAutoplayOnLoad";
import MediaControls from "./MediaControls";
import DragDropOverlay from "./DragDropOverlay";
import { PdfSurface } from "./pdf/PdfSurface";
import SlidePanel from "./SlidePanel";
import LessonStartIndicator from "./lessonStart/LessonStartIndicator";
import { NextEditorProvider } from "../contexts/NextEditorProvider.tsx";
import { PreviewAdapterHandleProvider } from "../contexts/PreviewAdapterHandleContext";
import { SlidesStoreProvider } from "../contexts/SlidesStoreContext";
import { WhiteboardStoreProvider } from "../contexts/WhiteboardStoreContext";
import { RuntimePanelStoreProvider } from "../contexts/RuntimePanelStoreContext";
import { SlidesProvider } from "../contexts/SlidesContext";
import { WhiteboardProvider } from "../contexts/WhiteboardContext";
import { NodeRuntimeProvider } from "../contexts/NodeRuntimeProvider";
import { WorkspaceProvider } from "../contexts/WorkspaceProvider";
import { CollaborationProvider, useOptionalCollaboration } from "../contexts/CollaborationContext";
import { CollaborationVoiceProvider } from "../contexts/CollaborationVoiceContext";
import { PreviewPanelProvider } from "../contexts/PreviewPanelContext";
import { useDragAndDropUrl } from "../hooks/useDragAndDropUrl";
import { useUrlLoader } from "../hooks/useUrlLoader";
import { useUrlQuery } from "../hooks/useUrlQuery";
import { isReadOnlyView } from "../utils/embed";
import ScreenClipPlayback from "./ScreenClipPlayback";
import CameraOverlay from "./CameraOverlay";
import CaptionsOverlay from "./CaptionsOverlay";
import CursorComponent from "./Cursor.tsx";
import EditorShellSkeleton, { EditorPlayerBarSkeleton } from "./EditorShellSkeleton.tsx";
import RecordingLoadError from "./RecordingLoadError.tsx";
import RecordingDraftRecovery from "./RecordingDraftRecovery";
import { useLinkedStartTime } from "../hooks/useLinkedStartTime";
import { ApiClientStoreProvider } from "../contexts/ApiClientStoreContext";
import { CaptionStoreProvider } from "../contexts/CaptionStoreContext";
import {
  useAuthorInteractionFlag,
  useProductTourOnce,
  type ProductTourOnceOptions,
} from "./tour/useProductTourOnce";
import CollaborationSurfaceBridge from "./CollaborationSurfaceBridge";
import CollaborationFollowOverlay from "./CollaborationFollowOverlay";
import { loadWhiteboardPanel } from "./whiteboardPanelLoader";
import { loadCodeEditor } from "./codeEditorLoader";
import { CODE_EDITOR_CHUNK, useCodeEditorComponent } from "./useCodeEditorComponent";
import { lazyWithRecovery } from "../routeRecovery";

// Only after the import useCodeEditorComponent waits on has failed for good:
// it imports again, and reports a second failure to the route's error boundary.
const LazyCodeEditor = lazyWithRecovery(loadCodeEditor, CODE_EDITOR_CHUNK);
// Bundles Excalidraw (~180KB gzip) — deferred until the panel is actually opened,
// not just until this component mounts (see the `isOpen` gate around its render).
const WhiteboardPanel = lazyWithRecovery(loadWhiteboardPanel, "WhiteboardPanel");

// Rendered beside CodeEditor, so it commits only together with CodeEditor:
// most tour targets (header, runner dock, agent tab) live there, and with
// Monaco downloading alongside the route rather than ahead of it, CodeEditor
// can mount well after this shell. Started from the shell, the tour would pick
// its steps from the record bar alone, then mark itself seen.
// Its `authorInteracted` flag comes from the shell (EditorLayout), which mounts
// before CodeEditor does, so a key or pointer press during the chunk load
// still keeps the tour from taking focus.
function ProductTourOnce(options: ProductTourOnceOptions) {
  useProductTourOnce(options);
  return null;
}

export interface EditorProps {
  /** Force read-only playback (hides import/export, record mode, tour). Falls back
   *  to the `?readOnly=true` query param when omitted. */
  readOnly?: boolean;
  /** Recording to load (`.ne` path or URL). Overrides the `?url=` query param. */
  recordingUrl?: string;
  /** Enlarge playback controls for small embeds. Falls back to `?largeControls=true`. */
  largeControls?: boolean;
  /** Fill the parent (`h-full`) instead of the viewport (`h-dvh`), so the editor can
   *  sit below other app chrome. Defaults to viewport. */
  fill?: boolean;
  /** Render an app-supplied UI once a recording finishes (e.g. an upload modal).
   *  Fires exactly once per stop — not for a recording loaded via URL/import, which
   *  never transitions isRecording true->false. Kept generic so this component has
   *  no knowledge of what it renders (infra owns the actual modal). */
  renderPostRecordingModal?: (ctx: { recording: Recording; onClose: () => void }) => ReactNode;
  /** Replaces the editor header's "Editor" label — e.g. the /learn/:slug detail
   *  page's "Lessons > {title}" breadcrumb, so that page doesn't need its own header. */
  breadcrumb?: ReactNode;
  /** Fires once when playback reaches the end of the recording. Used by the /learn
   *  playlist flow to auto-advance to the next lesson; the editor itself has no
   *  notion of a playlist. */
  onEnded?: () => void;
  /** Whether this recording is being played as part of a playlist — passed through
   *  to MediaControls to control the "Continue to Next" setting's visibility. */
  playlistMode?: boolean;
  /** One-shot force-autoplay, independent of the persisted Autoplay setting — set by
   *  the playlist auto-advance flow so the next lesson always starts playing. */
  autoplayOverride?: boolean;
  /** Extra UI mounted inside the full provider stack, as a sibling of the editor
   *  layout — the dev-only studio render console uses this to reach the editor,
   *  workspace, and runtime contexts without duplicating the provider tree. */
  overlay?: ReactNode;
  /** Disable runtime startup caused by workspace load or preview open (Studio owns it). */
  runtimeAutoStart?: boolean;
  /**
   * Keep every take as a recoverable draft while it records, and offer back takes a
   * closed or crashed tab left unsaved. Off for studio renders, which are not the
   * author's to lose. Defaults to on; a read-only editor records nothing either way.
   */
  recordingDrafts?: boolean;
  /**
   * Save the workspace to the one persisted project every tab shares. Off for
   * studio renders, whose performed workspace is not the user's project and
   * would overwrite it on Ctrl-S. Defaults to on. A read-only editor (a /learn
   * lesson, an embed, a `?readOnly=true` link) never saves, whatever this says:
   * its workspace is a lesson's, not the viewer's. Read once, at mount.
   */
  persistWorkspace?: boolean;
  /** Optional ref to the editor layout root element (used by video export Region Capture). */
  surfaceRef?: RefObject<HTMLDivElement | null>;
  /** Hide the playback bar and start indicator overlay (used for clean video exports). */
  hideControls?: boolean;
  /** Suppress persisted autoplay and autoplayOverride on load (used when an export controller drives playback). */
  disableAutoplay?: boolean;
  /** Suppress pushing persisted speed/volume onto the machine (so export keeps 1× speed without altering user settings). */
  disablePersistedPlaybackSettings?: boolean;
  /** Block pointer interactions inside the editor while an automated video export is running. */
  interactionDisabled?: boolean;
}

function EditorLayout({
  readOnly: readOnlyProp,
  recordingUrl,
  largeControls: largeControlsProp,
  fill = false,
  renderPostRecordingModal,
  breadcrumb,
  onEnded,
  playlistMode = false,
  autoplayOverride = false,
  recordingDrafts = true,
  surfaceRef,
  hideControls = false,
  disableAutoplay = false,
  disablePersistedPlaybackSettings = false,
  interactionDisabled = false,
}: EditorProps = {}) {
  const { editorActor, playbackSpeed, volume } = useNextEditorPlayback();
  // One loader for the `?url=` lesson and for drops, so whichever load is newest wins and its
  // state is the one shown. A URL lesson's narration waits for Monaco's chunk, or for Play.
  const recordingLoader = useUrlLoader();
  const requestedRecordingId = useUrlQuery(recordingLoader, recordingUrl);
  const { isDragging } = useDragAndDropUrl(recordingLoader);
  const {
    isLoading: recordingLoading,
    error: loadError,
    retry: retryLoad,
    clearError: dismissLoadError,
  } = recordingLoader;
  // A dismissed load error leaves an empty workspace with no lesson coming, so it must not
  // keep the player-bar placeholder that stands in while one loads. A new load clears it.
  const [loadErrorDismissed, setLoadErrorDismissed] = useState(false);
  if (recordingLoading && loadErrorDismissed) setLoadErrorDismissed(false);

  const { isRecording, isPlaying, currentRecording, hasEnded } = useNextEditorMetadata();
  const { isOpen: isWhiteboardOpen } = useWhiteboardContext();
  const { play, seekTo, setPlaybackSpeed, setVolume, loadRecording } = useNextEditorActions();
  const { autoplay, speed: persistedSpeed, volume: persistedVolume } = usePlaybackSettings();
  const {
    target: postRecordingTarget,
    clear: clearPostRecordingTarget,
    offer: offerPostRecordingTarget,
  } = usePostRecordingTarget(isRecording, currentRecording);
  const collaboration = useOptionalCollaboration();

  // Props win; otherwise fall back to URL params so the /code route keeps working.
  // Read params through the router (not `window.location.search`) so we share one
  // source of truth with the rest of the app and react to in-app param changes.
  const [searchParams] = useSearchParams();
  const readOnly = readOnlyProp ?? isReadOnlyView(searchParams);
  const authorInteracted = useAuthorInteractionFlag();
  const { CodeEditor: LoadedCodeEditor, failed: codeEditorFailed } = useCodeEditorComponent();
  const CodeEditor = LoadedCodeEditor ?? (codeEditorFailed ? LazyCodeEditor : null);

  // Enlarge the playback controls for small embeds (e.g. a scaled-down demo iframe).
  const largeControlsOverride = useDemoEmbedLargeControls();
  const largeControls =
    largeControlsOverride ?? largeControlsProp ?? searchParams.get("largeControls") === "true";

  // A dropped file or the previous lesson can still be playing under this URL.
  const matchesLesson = recordingUrl === undefined || currentRecording?.id === requestedRecordingId;
  useOnPlaybackEnded(hasEnded && matchesLesson, onEnded);
  useApplyPersistedPlaybackSettings({
    currentRecording: disablePersistedPlaybackSettings ? null : currentRecording,
    playbackSpeed,
    volume,
    persistedSpeed,
    persistedVolume,
    setPlaybackSpeed,
    setVolume,
  });

  // Opens a linked lesson at its moment (?t=). Before autoplay, which then plays from there.
  const getLinkedStart = useLinkedStartTime(currentRecording, searchParams.get("t"), seekTo);
  useAutoplayOnLoad({
    readOnly,
    recordingLoading,
    loadError,
    currentRecording,
    autoplay: !disableAutoplay && autoplay,
    autoplayOverride: !disableAutoplay && autoplayOverride,
    isPlaying,
    recordingUrl,
    editorActor,
    play,
    getLinkedStart,
  });

  return (
    <div
      ref={surfaceRef}
      className={`${fill ? "h-full flex-1 min-h-0" : "h-dvh"} relative flex flex-col text-white overflow-hidden`}
      data-cursor-replay-target="app"
      data-cursor-replay-scale="edges"
    >
      <div
        className="group/surface flex-1 relative overflow-hidden"
        data-cursor-replay-target="editor-surface"
      >
        <ScreenClipPlayback clips={currentRecording?.screenClips} cursor={<CursorComponent />}>
          <PdfSurface author={!readOnly}>
            {/* CodeEditor statically pulls in Monaco, so its chunk is by far the
            heaviest thing on the critical path. The skeleton stands in for it
            while that chunk loads, so the shell, the player bar, and the
            lesson's loading indicator paint immediately instead of the
            whole UI popping in at once when Monaco lands. The boundary keeps
            the same skeleton for anything inside CodeEditor that suspends. */}
            <Suspense fallback={<EditorShellSkeleton breadcrumb={breadcrumb} fill />}>
              {CodeEditor ? (
                <>
                  <CodeEditor isAuthoring={!readOnly} breadcrumb={breadcrumb} />
                  <ProductTourOnce
                    recordingLoading={recordingLoading}
                    loadError={loadError}
                    readOnly={readOnly}
                    authorInteracted={authorInteracted}
                  />
                </>
              ) : (
                <EditorShellSkeleton breadcrumb={breadcrumb} fill />
              )}
            </Suspense>
            {/* Keep the lesson inside the surface, clear of the player even when maximized. */}
            <SlidePanel positioning="absolute" />
            {isWhiteboardOpen ? (
              <Suspense fallback={null}>
                <WhiteboardPanel positioning="absolute" />
              </Suspense>
            ) : null}
            <CollaborationFollowOverlay />
          </PdfSurface>
        </ScreenClipPlayback>
        <CameraOverlay />
        <CaptionsOverlay />
        {recordingDrafts && !readOnly && !collaboration?.provider ? (
          <RecordingDraftRecovery
            onRecovered={(recording) => {
              loadRecording(recording);
              offerPostRecordingTarget(recording);
            }}
          />
        ) : null}

        {/* Announces the load to screen readers, including one a Retry or a drop
            starts. Mounted before the load begins rather than with it: a status
            region inserted already filled is often not announced. What a sighted
            viewer gets is the border traced round the play triangle
            (LessonStartIndicator), which is hidden from assistive technology. */}
        <p role="status" className="sr-only">
          {recordingLoading ? "Loading recording…" : ""}
        </p>

        {/* While a lesson loads the editor still holds what was there before it: clicks
            stop here, above it, and the indicator shows the progress. The error panel
            lives inside the (relative) editor surface so it centers on the editor
            region in both viewport and `fill` layouts. */}
        {recordingLoading ? (
          <div
            aria-hidden="true"
            data-testid="lesson-loading-cover"
            className="absolute inset-0 z-10"
          />
        ) : loadError ? (
          // Dismiss is always offered, so a link that keeps failing never leaves the panel
          // covering the whole editor; Retry sits beside it unless the load was a dropped
          // file, which can't be re-fetched.
          <RecordingLoadError
            message={loadError}
            onRetry={retryLoad}
            onDismiss={() => {
              dismissLoadError();
              setLoadErrorDismissed(true);
            }}
          />
        ) : null}
      </div>

      {/* MediaControls renders nothing until a recording exists, so a surface
          that is fetching one (the /learn detail view) would otherwise grow a
          player bar mid-load and shove the code surface upward. */}
      {!hideControls && recordingUrl && !currentRecording && !loadError && !loadErrorDismissed ? (
        <EditorPlayerBarSkeleton />
      ) : null}

      {!hideControls ? (
        <MediaControls
          recordMode={!readOnly}
          large={largeControls}
          positioning="relative"
          playlistMode={playlistMode}
          // An edited take is offered for upload like one that just finished.
          onRecordingEdited={offerPostRecordingTarget}
        />
      ) : null}

      <DragDropOverlay isDragging={isDragging} />

      {!hideControls ? (
        <LessonStartIndicator
          lessonLoading={recordingLoading}
          loadFailed={Boolean(loadError)}
          autoplayWanted={readOnly && !disableAutoplay && (autoplay || autoplayOverride)}
        />
      ) : null}

      {interactionDisabled ? (
        <div
          aria-hidden="true"
          data-testid="export-interaction-shield"
          className="absolute inset-0 z-200 cursor-default"
        />
      ) : null}

      {postRecordingTarget && !collaboration?.provider && renderPostRecordingModal
        ? renderPostRecordingModal({
            // The loaded take once it changes in place (chapters renamed after the stop).
            recording:
              currentRecording?.id === postRecordingTarget.id
                ? currentRecording
                : postRecordingTarget,
            onClose: clearPostRecordingTarget,
          })
        : null}
    </div>
  );
}

export default function Editor({
  overlay,
  runtimeAutoStart = true,
  recordingDrafts = true,
  persistWorkspace = true,
  ...props
}: EditorProps = {}) {
  // Resolved as EditorLayout resolves it, so the read-only rule reaches the provider.
  const [searchParams] = useSearchParams();
  const readOnly = props.readOnly ?? isReadOnlyView(searchParams);
  return (
    <WorkspaceProvider
      pendingRecordingUrl={props.recordingUrl}
      persist={persistWorkspace && !readOnly}
    >
      <NodeRuntimeProvider allowAmbientStart={runtimeAutoStart}>
        <SlidesStoreProvider>
          <WhiteboardStoreProvider>
            <RuntimePanelStoreProvider>
              <PreviewAdapterHandleProvider>
                <CaptionStoreProvider>
                  <ApiClientStoreProvider>
                    <NextEditorProvider recordingDrafts={recordingDrafts}>
                      <CollaborationProvider>
                        <CollaborationVoiceProvider>
                          <SlidesProvider>
                            <WhiteboardProvider>
                              <PreviewPanelProvider>
                                <CollaborationSurfaceBridge />
                                <EditorLayout {...props} recordingDrafts={recordingDrafts} />
                                {overlay}
                              </PreviewPanelProvider>
                            </WhiteboardProvider>
                          </SlidesProvider>
                        </CollaborationVoiceProvider>
                      </CollaborationProvider>
                    </NextEditorProvider>
                  </ApiClientStoreProvider>
                </CaptionStoreProvider>
              </PreviewAdapterHandleProvider>
            </RuntimePanelStoreProvider>
          </WhiteboardStoreProvider>
        </SlidesStoreProvider>
      </NodeRuntimeProvider>
    </WorkspaceProvider>
  );
}
