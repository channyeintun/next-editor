import { changePdf } from "./pdfTrack";
import { setup, assign, raise, stateIn, stopChild, enqueueActions } from "xstate";
import type { EditorMachineContext, EditorMachineEvent, EditorMachineInput } from "./types";
import { createInitialContext } from "./types";
import { EDITOR_SYSTEM_IDS } from "./actorSystem";
import { timelineMachine } from "./timelineMachine";
import { audioRecordingActor, audioPlaybackActor } from "./audioActor";
import { cameraRecordingActor } from "./cameraActor";
import {
  finishScreenClip,
  releaseScreenClipStream,
  SCREEN_CLIP_RECORDER,
  startScreenClip,
  stopScreenClip,
} from "./screenClipCapture";
import { screenRecordingActor } from "./screenActor";
import { mouseTrackingActor } from "./mouseTrackingActor";
import { loadRecordingActor } from "./loadRecordingActor";
import { narrationLoadActor } from "./narrationLoadActor";
import {
  initRecordingSession,
  captureSlideEvent,
  capturePreviewEvent,
  capturePreviewInitialDocument,
  capturePreviewPatchBatch,
  captureWorkspaceEvent,
  captureRuntimeEvent,
  captureWhiteboardEvent,
  captureChatEvent,
  finalizeRecording,
  notifyRecordingStart,
  notifyRecordingStop,
  pauseRecordingSession,
  resumeRecordingSession,
  addChapterMarker,
} from "./captureActions";
import {
  getExternalAudioBlob,
  setMicrophoneDevice,
  startMicrophoneRecorder,
  prepareExternalAudioRecording,
  startExternalAudioPlayback,
  storeExternalAudioDuration,
  stopExternalAudioRecording,
  resetAudioAfterRecorderStop,
  storeAudioBlob,
  attachLateAudioBlob,
  storeAudioStarted,
  handleAudioRecordingError,
  handleExternalAudioError,
} from "./audioCaptureActions";
import {
  setCameraRecordingEnabled,
  startCameraRecorder,
  storeCameraBlob,
  storeCameraStarted,
  handleCameraError,
  clearCameraRecording,
} from "./cameraCaptureActions";
import { captureInitialFrame, captureFrame, capturePreviewRefreshFrame } from "./frameCapture";
import {
  setScreenStream,
  startScreenRecorder,
  notifyScreenRecordingReady,
  clearScreenRecording,
  handleScreenError,
  releaseScreenStream,
  releaseUnacceptedScreenStream,
} from "./screenCaptureActions";
import {
  getRunningRecorders,
  pauseRecordingMedia,
  resumeRecordingMedia,
  stopRecordingMedia,
  stopScreenRecording,
} from "./runningRecorders";
import { findRetakeTargetNow, retakeRecording } from "./retake";
import { hasAudioEdit } from "../utils/audioEditSpec";
import {
  setRecording,
  extendRecording,
  appendRecordingDelta,
  addCaptionTrack,
  setChapters,
  applyReplayStateAtTime,
  applyReplayStateAtTick,
  seekToTime,
  moveToPlaybackEnd,
  clearPlaybackAudioSpawned,
  setPlaybackSpeed,
  setVolume,
  resetPlayback,
  invalidateAppliedPlaybackState,
  detachPlaybackWorkspace,
  reattachPlaybackWorkspace,
  reopenRecordedFile,
  clearPendingPlaybackEditorSync,
  clearPendingEditorSyncForPausedSeek,
  invalidateRenderedPlaybackState,
  clearRecording,
  notifySeek,
  setEditorRef,
} from "./replayActions";
import {
  clearFrameAwaitingEditor,
  resolveFrameWithheldForEditor,
  showFrameAwaitingEditor,
} from "./frameReplay";
import { clearCursorDecorations, releaseLearnerCaretHold } from "./playbackCaret";
import { holdViewerPanelView } from "./viewerPanels";
import {
  adoptPlaybackWorkspaceAtPause,
  captureLearnerWorkspaceBaseline,
  preserveLearnerWorkspace,
  applyLearnerWorkspace,
} from "./learnerWorkspace";
import {
  syncPlaybackAudio,
  seekPlaybackActors,
  spawnPlaybackAudio,
  syncPlaybackAudioToTimeline,
  syncPlaybackActorsSpeed,
  syncPlaybackAudioVolume,
  startPlaybackActors,
  pausePlaybackActors,
  holdPlaybackForNarration,
  releasePlaybackHold,
} from "./playbackActors";
import { reportMachineError } from "./machineError";
import { isAtPlaybackEnd } from "./playbackValues";
import { isDmpCodecLoaded } from "../../dmp/dmpCodec";

/**
 * Hands the workspace to the viewer (paused, ended): keep what the recording shows (the
 * frame the frame step held back for the editor included), stop replaying the workspace
 * over it, and remember it as the baseline the viewer's own edits are told apart from.
 */
const SYNC_PAUSED_WORKSPACE_ACTIONS = [
  "resolveFrameWithheldForEditor",
  "adoptPlaybackWorkspaceAtPause",
  "detachPlaybackWorkspace",
  "captureLearnerWorkspaceBaseline",
] as const;

/**
 * A seek while the viewer owns the workspace (paused, ended): keep their edits, take the
 * workspace back for the one step that moves the playhead, then hand it over again.
 * `clearPendingEditorSyncForPausedSeek` holds in `ended` too, since it detaches with the
 * same SYNC_PAUSED_WORKSPACE_ACTIONS and so never swaps in the playback model either.
 */
const SEEK_WHILE_HANDED_OVER_ACTIONS = [
  "preserveLearnerWorkspace",
  "reattachPlaybackWorkspace",
  "clearPendingEditorSyncForPausedSeek",
  "seekToTime",
  "applyReplayStateAtTime",
  ...SYNC_PAUSED_WORKSPACE_ACTIONS,
  "notifySeek",
  "seekPlaybackActors",
] as const;

/** Ends a take: turn the session into the recording, then tell the host it stopped. */
const FINALIZE_TAKE_ACTIONS = ["finalizeRecording", "notifyRecordingStop"] as const;

/**
 * Streamed prefixes and late out-of-band media (external audio/camera, sibling captions)
 * must only reach the recording they were fetched for. useUrlLoader guards staleness only
 * against its own loads (the `?url=` lesson and drops), so a lesson opened another way (the
 * header import) could otherwise be replaced mid-playback by the previous lesson's late
 * download, or be given its subtitles.
 */
function isEventForLoadedRecording({
  context,
  event,
}: {
  context: EditorMachineContext;
  event: EditorMachineEvent;
}): boolean {
  if (!context.recording) return false;
  if (event.type === "EXTEND_RECORDING") return event.recording.id === context.recording.id;
  if (event.type === "APPEND_RECORDING_DELTA") {
    return event.delta.recordingId === context.recording.id;
  }
  if (event.type === "ADD_CAPTION_TRACK") return event.recordingId === context.recording.id;
  if (event.type === "SET_CHAPTERS") return event.recordingId === context.recording.id;
  return false;
}

// ============================================================================
// Editor State Machine
// ============================================================================

export const editorMachine = setup({
  types: {
    context: {} as EditorMachineContext,
    events: {} as EditorMachineEvent,
    input: {} as EditorMachineInput,
    tags: {} as "takeInProgress" | "replayOwnsWorkspace",
    // Child id -> actor src. Without it, xstate infers ids only from root-level invokes, so
    // `snapshot.children.timelineActor` (invoked under `playback`) is untyped and a spawn id
    // typo compiles. The screen recorders (dynamic `screenRecorder-N` ids) are left out, which
    // keeps their ids plain strings.
    children: {} as {
      timelineActor: "timeline";
      narrationLoadActor: "narrationLoad";
      audioPlayer: "audioPlayback";
      recordingAudioPlayer: "audioPlayback";
      audioRecorder: "audioRecording";
      cameraRecorder: "cameraRecording";
      mouseTracker: "mouseTracking";
      recordingLoader: "loadRecording";
    },
  },
  actors: {
    timeline: timelineMachine,
    narrationLoad: narrationLoadActor,
    audioRecording: audioRecordingActor,
    cameraRecording: cameraRecordingActor,
    screenRecording: screenRecordingActor,
    audioPlayback: audioPlaybackActor,
    mouseTracking: mouseTrackingActor,
    loadRecording: loadRecordingActor,
  },
  guards: {
    // Content deltas are built through the diff-match-patch WASM codec, and
    // `getDmpCodec()` throws when it has not loaded. That throw happens inside an
    // xstate `assign` on the capture hot path, which xstate treats as fatal: the
    // actor is stopped mid-recording, every later `send` is a no-op, and the
    // whole in-progress session is lost with only a console message. Refusing to
    // start is the honest outcome — the take would not be encodable at save time
    // either.
    isDmpCodecMissing: () => !isDmpCodecLoaded(),
    canPlay: ({ context }) =>
      context.recording !== null && (context.recording.frames?.length ?? 0) > 0,
    hasExternalAudioBlob: ({ event }) => getExternalAudioBlob(event) !== null,
    isMicrophoneEnabled: ({ context }) => context.enableAudioRecording,
    // The finalize join: the lesson media have all finished recording, so every file the
    // take waits for has arrived (or will never come). stoppingRecording finalizes on it.
    areRecordersDrained: ({ context }) => {
      const running = getRunningRecorders(context);
      return (
        !running.microphone && !running.externalAudio && !running.camera && !running.screenClip
      );
    },
    isMicrophoneAudioRecording: ({ context }) =>
      context.enableAudioRecording && getRunningRecorders(context).microphone,
    isExternalAudioRecording: ({ context }) => getRunningRecorders(context).externalAudio,
    isLessonVideoRecording: ({ context }) => {
      const running = getRunningRecorders(context);
      return running.camera || running.screenClip;
    },
    canRetake: ({ context }) =>
      context.session !== null && findRetakeTargetNow(context.session) !== null,
    // A microphone blob that lands after its take finalized (the stop watchdog won) and
    // whose narration still has a retake's cut to apply must go back through loading.
    isLateAudioAwaitingEdit: ({ context }) =>
      hasAudioEdit(context.recording?.pendingAudioEdit) && !context.recording?.audioBlob,
    shouldPauseOnInteraction: ({ context }) => context.pauseOnUserInteraction,
    shouldSyncPlaybackEditorRef: ({ context, event }) =>
      event.type === "SET_EDITOR_REF" &&
      event.editor !== null &&
      !context.hasManualWorkspaceOverride &&
      (context.pendingPlaybackEditorSync ||
        context.currentFrame !== null ||
        context.lastAppliedFrameIndex >= 0),
    isCurrentScreenRecorderEvent: ({ context, event }) =>
      (event.type === "SCREEN_STOPPED" || event.type === "SCREEN_ERROR") &&
      context.screen.actorId === event.actorId,
    isForLoadedRecording: isEventForLoadedRecording,
    // Stream growth for the loaded recording after the viewer has taken the workspace over.
    isGrowthWhileViewerOwnsWorkspace: (args) =>
      isEventForLoadedRecording(args) && args.context.hasManualWorkspaceOverride,
    isAtPlaybackEnd: ({ context }) => isAtPlaybackEnd(context.timeline),
  },
  delays: {
    // How long stoppingRecording waits for the recorders' files before it finalizes the
    // take without them. A microphone blob that comes later is still accepted (see the
    // root AUDIO_RECORDING_STOPPED handler).
    recorderStopWatchdog: 2000,
  },
  actions: {
    // Recording (capture-side) actions — bodies live in captureActions.ts,
    // audioCaptureActions.ts, cameraCaptureActions.ts, screenCaptureActions.ts and
    // frameCapture.ts, wrapped here so `setup()` can infer this machine's exact
    // context/event/actor types. The ones that only append to the session in place are
    // plain actions: they replace nothing in the context, so an assign would only copy
    // it on every captured event. The pause, resume and stop of the recorders have
    // their bodies in runningRecorders.ts, and retakeRecording has its body in retake.ts.
    setCameraRecordingEnabled: assign(setCameraRecordingEnabled),
    setMicrophoneDevice: assign(setMicrophoneDevice),
    prepareExternalAudioRecording: assign(prepareExternalAudioRecording),
    startExternalAudioPlayback: enqueueActions(startExternalAudioPlayback),
    storeExternalAudioDuration: assign(storeExternalAudioDuration),
    stopExternalAudioRecording: assign(stopExternalAudioRecording),
    resetAudioAfterRecorderStop: assign(resetAudioAfterRecorderStop),
    initRecordingSession: assign(initRecordingSession),
    captureInitialFrame,
    captureFrame,
    capturePreviewRefreshFrame,
    changePdf: assign(changePdf),
    captureSlideEvent,
    capturePreviewEvent,
    capturePreviewInitialDocument,
    capturePreviewPatchBatch,
    captureWorkspaceEvent,
    captureRuntimeEvent,
    captureWhiteboardEvent,
    captureChatEvent,
    finalizeRecording: assign(finalizeRecording),
    addChapterMarker: assign(addChapterMarker),
    pauseRecordingSession,
    resumeRecordingSession,
    startMicrophoneRecorder: enqueueActions(startMicrophoneRecorder),
    startCameraRecorder: enqueueActions(startCameraRecorder),
    startScreenRecorder: enqueueActions(startScreenRecorder),
    startScreenClip: enqueueActions(startScreenClip),
    stopScreenClip: enqueueActions(stopScreenClip),
    finishScreenClip: assign(finishScreenClip),
    releaseScreenClipStream,
    retireScreenClip: stopChild(SCREEN_CLIP_RECORDER),
    // Pause, resume and stop the running recorders, through the one fan-out in
    // runningRecorders.ts.
    pauseRecordingMedia: enqueueActions(pauseRecordingMedia),
    resumeRecordingMedia: enqueueActions(resumeRecordingMedia),
    stopRecordingMedia: enqueueActions(stopRecordingMedia),
    stopScreenRecording: enqueueActions(stopScreenRecording),
    // Rewinds the take to its last safe point and holds it paused there (see retake.ts).
    retakeRecording: enqueueActions(retakeRecording),
    notifyRecordingStart,
    notifyRecordingStop,
    storeAudioBlob: assign(storeAudioBlob),
    attachLateAudioBlob: assign(attachLateAudioBlob),
    storeAudioStarted: assign(storeAudioStarted),
    storeCameraBlob: assign(storeCameraBlob),
    storeCameraStarted: assign(storeCameraStarted),
    handleCameraError: assign(handleCameraError),
    clearCameraRecording: assign(clearCameraRecording),
    handleAudioRecordingError: assign(handleAudioRecordingError),
    handleExternalAudioError: assign(handleExternalAudioError),
    setScreenStream: assign(setScreenStream),
    notifyScreenRecordingReady,
    clearScreenRecording: assign(clearScreenRecording),
    handleScreenError: assign(handleScreenError),
    releaseScreenStream: assign(releaseScreenStream),
    releaseUnacceptedScreenStream,
    // A stopped child is gone for good; stopping one that is not running does nothing.
    stopAudioRecorder: stopChild("audioRecorder"),
    stopCameraRecorder: stopChild("cameraRecorder"),
    stopRecordingAudioPlayer: stopChild("recordingAudioPlayer"),
    // Every SCREEN_* event names the recorder that sent it, which may belong to an earlier capture.
    stopScreenRecorderFromEvent: stopChild(({ event }) =>
      event.type === "SCREEN_STOPPED" || event.type === "SCREEN_ERROR" ? event.actorId : "",
    ),

    // Playback (replay-side) actions — bodies live in replayActions.ts,
    // frameReplay.ts and learnerWorkspace.ts, wrapped here so `setup()` can infer
    // this machine's exact context/event/actor types. syncStreamedRecordingGrowth
    // keeps its body inline.
    extendRecording: assign(extendRecording),
    appendRecordingDelta: assign(appendRecordingDelta),
    addCaptionTrack: assign(addCaptionTrack),
    setChapters: assign(setChapters),
    // Brings every replayed track to the playhead, workspace first, as one assign: the
    // order and why it is one action are at runReplaySteps (replayActions.ts).
    applyReplayStateAtTime: assign(applyReplayStateAtTime),
    applyReplayStateAtTick: assign(applyReplayStateAtTick),
    seekToTime: assign(seekToTime),
    moveToPlaybackEnd: assign(moveToPlaybackEnd),
    clearPlaybackAudioSpawned: assign(clearPlaybackAudioSpawned),
    stopAudioPlayer: stopChild("audioPlayer"),
    setPlaybackSpeed: assign(setPlaybackSpeed),
    setVolume: assign(setVolume),
    clearCursorDecorations,
    releaseLearnerCaretHold,
    adoptPlaybackWorkspaceAtPause,
    captureLearnerWorkspaceBaseline: assign(captureLearnerWorkspaceBaseline),
    preserveLearnerWorkspace: enqueueActions(preserveLearnerWorkspace),
    applyLearnerWorkspace,
    resetPlayback: assign(resetPlayback),
    holdViewerPanelView: assign(holdViewerPanelView),
    invalidateAppliedPlaybackState: assign(invalidateAppliedPlaybackState),
    detachPlaybackWorkspace: assign(detachPlaybackWorkspace),
    reattachPlaybackWorkspace: assign(reattachPlaybackWorkspace),
    reopenRecordedFile: assign(reopenRecordedFile),
    clearPendingPlaybackEditorSync: assign(clearPendingPlaybackEditorSync),
    clearPendingEditorSyncForPausedSeek: assign(clearPendingEditorSyncForPausedSeek),
    resolveFrameWithheldForEditor: assign(resolveFrameWithheldForEditor),
    showFrameAwaitingEditor: assign(showFrameAwaitingEditor),
    clearFrameAwaitingEditor: assign(clearFrameAwaitingEditor),
    invalidateRenderedPlaybackState: assign(invalidateRenderedPlaybackState),
    clearRecording: assign(clearRecording),
    notifySeek,
    setEditorRef: assign(setEditorRef),
    // A longer stream or late media changes the duration, and may be the first usable
    // narration (spawned lazily here), whether or not the replay applied the new records.
    syncStreamedRecordingGrowth: enqueueActions(({ context, enqueue, check }) => {
      enqueue.sendTo("timelineActor", {
        type: "SET_DURATION",
        duration: context.timeline.duration,
      });
      syncPlaybackAudio(context, enqueue, {
        spawnIfMissing: true,
        syncSource: true,
        // Not while the replay plays: the narration follows the running clock by its own
        // count, and `context.timeline.currentTime` is only as fresh as the last TICK. In
        // a hidden tab that is the moment the tab was hidden, and a seek there with every
        // chunk wound the narration back to it. A new player and a new source are placed
        // where the timeline is without it.
        seek: !check(stateIn({ playback: "playing" })),
        syncRate: true,
        syncVolume: true,
        // Not while the timeline is held for the narration: a PLAY ends the hold.
        play: check(stateIn({ playback: { playing: "running" } })),
      });
    }),
    // Timeline and narration sends — bodies live in playbackActors.ts.
    seekPlaybackActors: enqueueActions(seekPlaybackActors),
    spawnPlaybackAudio: enqueueActions(spawnPlaybackAudio),
    syncPlaybackAudioToTimeline: enqueueActions(syncPlaybackAudioToTimeline),
    syncPlaybackActorsSpeed: enqueueActions(syncPlaybackActorsSpeed),
    syncPlaybackAudioVolume: enqueueActions(syncPlaybackAudioVolume),
    startPlaybackActors: enqueueActions(startPlaybackActors),
    pausePlaybackActors: enqueueActions(pausePlaybackActors),
    holdPlaybackForNarration: enqueueActions(holdPlaybackForNarration),
    releasePlaybackHold: enqueueActions(releasePlaybackHold),

    // Shared/general — neither pure capture nor pure replay
    clearError: assign({ error: null }),

    setDmpCodecUnavailableError: assign({
      error: "The recording codec could not be loaded. Reload the page and try recording again.",
    }),

    notifyError: ({ context }) => {
      if (context.error) {
        reportMachineError(context, new Error(context.error));
      }
    },
  },
}).createMachine({
  id: EDITOR_SYSTEM_IDS.editor,
  context: ({ input }) => createInitialContext(input),

  initial: "idle",
  on: {
    SET_EDITOR_REF: [
      {
        guard: "shouldSyncPlaybackEditorRef",
        actions: [
          "setEditorRef",
          "clearPendingPlaybackEditorSync",
          "invalidateRenderedPlaybackState",
          "applyReplayStateAtTime",
        ],
      },
      {
        actions: ["setEditorRef", "showFrameAwaitingEditor", "invalidateRenderedPlaybackState"],
      },
    ],
    // The `stoppingRecording` watchdog finalizes 2s after STOP, so a slower
    // MediaRecorder.stop() delivers its blob once the machine has already reached
    // `loading`/`playback`, where the capture-side handlers are gone. That blob is
    // the whole narration — accept it wherever it lands and splice it into the
    // finalized recording. `recording`/`stoppingRecording` keep their own, more
    // specific handlers and take precedence there. The recorder is kept alive past
    // the watchdog precisely so this can happen, so it is stopped here, once its
    // blob is in.
    AUDIO_RECORDING_STOPPED: [
      {
        guard: "isLateAudioAwaitingEdit",
        target: ".loading",
        reenter: true,
        actions: ["attachLateAudioBlob", "stopAudioRecorder"],
      },
      {
        actions: ["attachLateAudioBlob", "stopAudioRecorder"],
      },
    ],
    // Only idle accepts START_RECORDING (its last branch has no guard, so it never bubbles up
    // from there). Anywhere else the event would be dropped along with the display stream the
    // host already acquired and handed over, so release that stream here.
    START_RECORDING: {
      actions: "releaseUnacceptedScreenStream",
    },
    START_SCREEN_CLIP: { actions: "releaseScreenClipStream" },
    SCREEN_CLIP_FINISHED: { actions: ["finishScreenClip", "retireScreenClip"] },
    ADD_CAPTION_TRACK: {
      guard: "isForLoadedRecording",
      actions: "addCaptionTrack",
    },
    SET_CHAPTERS: {
      guard: "isForLoadedRecording",
      actions: "setChapters",
    },
    PDF_VIEW: { actions: "changePdf" },
    // Screen recording is independent of the session's finalize join: its blob never enters the
    // `Recording`, so these are handled at the machine root and fire in any state. SCREEN_STOPPED
    // may land after the machine has already moved on to `loading`/`playback` or begun another
    // capture. Every completion is delivered, but only the current actor may clear screen context.
    SCREEN_STOPPED: [
      {
        guard: "isCurrentScreenRecorderEvent",
        actions: [
          "notifyScreenRecordingReady",
          "stopScreenRecorderFromEvent",
          "clearScreenRecording",
        ],
      },
      {
        actions: ["notifyScreenRecordingReady", "stopScreenRecorderFromEvent"],
      },
    ],
    SCREEN_ERROR: [
      {
        guard: "isCurrentScreenRecorderEvent",
        actions: ["handleScreenError", "stopScreenRecorderFromEvent"],
      },
      {
        actions: "stopScreenRecorderFromEvent",
      },
    ],
  },
  states: {
    idle: {
      // `error` describes the attempt that failed and sent us back here. It would otherwise
      // outlive every later take, and a host that checks it right after starting one (the
      // studio does) would report that stale failure while the new take is running. Every
      // accepted START_RECORDING and LOAD_RECORDING leaves idle, and a failure of the new
      // attempt is assigned after this exit. The codec refusal stays in idle and keeps its error.
      exit: "clearError",
      on: {
        START_RECORDING: [
          {
            guard: "isDmpCodecMissing",
            actions: [
              "releaseUnacceptedScreenStream",
              "setDmpCodecUnavailableError",
              "notifyError",
            ],
          },
          {
            target: "recording",
            guard: "hasExternalAudioBlob",
            actions: [
              "setCameraRecordingEnabled",
              "setScreenStream",
              "prepareExternalAudioRecording",
              "initRecordingSession",
              "captureInitialFrame",
              "startExternalAudioPlayback",
              "notifyRecordingStart",
            ],
          },
          {
            target: "startingRecording",
            guard: "isMicrophoneEnabled",
            actions: ["setCameraRecordingEnabled", "setMicrophoneDevice", "setScreenStream"],
          },
          {
            target: "recording",
            actions: [
              "setCameraRecordingEnabled",
              "setScreenStream",
              "initRecordingSession",
              "captureInitialFrame",
              "notifyRecordingStart",
            ],
          },
        ],
        // A previous take's recorder may still be waiting on its blob; it must not
        // splice that narration into the recording about to load.
        LOAD_RECORDING: {
          target: "loading",
          actions: "stopAudioRecorder",
        },
      },
    },

    startingRecording: {
      tags: "takeInProgress",
      entry: "startMicrophoneRecorder",
      on: {
        AUDIO_RECORDING_STARTED: {
          target: "recording",
          actions: [
            "storeAudioStarted",
            "initRecordingSession",
            "captureInitialFrame",
            "notifyRecordingStart",
          ],
        },
        AUDIO_RECORDING_ERROR: {
          target: "idle",
          actions: [
            "stopAudioRecorder",
            "resetAudioAfterRecorderStop",
            // gDM ran at click time, so a display stream may be held even though the actor never
            // spawned. Release it here or the browser's "sharing this tab" indicator leaks forever.
            "releaseScreenStream",
            "handleAudioRecordingError",
            "notifyError",
          ],
        },
        STOP_RECORDING: {
          target: "idle",
          actions: ["stopAudioRecorder", "resetAudioAfterRecorderStop", "releaseScreenStream"],
        },
      },
    },

    recording: {
      tags: "takeInProgress",
      initial: "running",
      invoke: {
        src: "mouseTracking",
        id: "mouseTracker",
        systemId: EDITOR_SYSTEM_IDS.mouseTracker,
      },
      entry: ["startCameraRecorder", "startScreenRecorder"],
      exit: ["stopRecordingAudioPlayer", "stopScreenRecording"],
      on: {
        STOP_SCREEN_CLIP: { actions: "stopScreenClip" },
        CAPTURE_FRAME: {
          actions: "captureFrame",
        },
        // A retake from either substate lands in `paused`: retakeRecording puts the clock
        // back to a safe point and holds it paused there (rewindRecordingClock). It looks
        // for that safe point at the same or a later time than canRetake did, so it always
        // finds one, and the clock and the substate stay in step.
        RETAKE_RECORDING: {
          guard: "canRetake",
          target: ".paused",
          actions: "retakeRecording",
        },
        ADD_CHAPTER_MARKER: {
          actions: "addChapterMarker",
        },
        CAMERA_STARTED: {
          actions: "storeCameraStarted",
        },
        CAMERA_STOPPED: {
          actions: ["storeCameraBlob", "stopCameraRecorder"],
        },
        CAMERA_ERROR: {
          actions: ["handleCameraError", "stopCameraRecorder"],
        },
        AUDIO_PLAYBACK_READY: {
          actions: "storeExternalAudioDuration",
        },
        // The recorder ended by itself (device unplugged, permission revoked). Its file is
        // stored now and `stoppingRecording` will not wait for it, so this is the last place
        // its actor is stopped.
        AUDIO_RECORDING_STOPPED: {
          actions: ["storeAudioBlob", "stopAudioRecorder"],
        },
        AUDIO_PLAYBACK_FINISHED: [
          {
            target: "stoppingRecording",
            guard: "isLessonVideoRecording",
            actions: "stopExternalAudioRecording",
          },
          {
            target: "loading",
            guard: "isExternalAudioRecording",
            actions: FINALIZE_TAKE_ACTIONS,
          },
        ],
        AUDIO_PLAYBACK_ERROR: {
          target: "idle",
          guard: "isExternalAudioRecording",
          actions: [
            "stopCameraRecorder",
            "clearCameraRecording",
            "retireScreenClip",
            "handleExternalAudioError",
            "notifyError",
          ],
        },
        AUDIO_RECORDING_ERROR: {
          target: "stoppingRecording",
          guard: "isMicrophoneAudioRecording",
          actions: ["handleAudioRecordingError", "notifyError"],
        },
        SLIDE_EVENT: {
          actions: ["captureSlideEvent", "captureFrame"],
        },
        PREVIEW_EVENT: {
          actions: ["capturePreviewEvent", "capturePreviewRefreshFrame"],
        },
        PREVIEW_INITIAL_DOCUMENT: {
          actions: "capturePreviewInitialDocument",
        },
        PREVIEW_PATCH_BATCH: {
          actions: "capturePreviewPatchBatch",
        },
        WORKSPACE_EVENT: {
          actions: "captureWorkspaceEvent",
        },
        RUNTIME_EVENT: {
          actions: "captureRuntimeEvent",
        },
        WHITEBOARD_EVENT: {
          actions: "captureWhiteboardEvent",
        },
        CHAT_EVENT: {
          actions: "captureChatEvent",
        },
        STOP_RECORDING: [
          {
            target: "stoppingRecording",
            guard: "isMicrophoneAudioRecording",
          },
          {
            target: "stoppingRecording",
            guard: "isLessonVideoRecording",
            actions: "stopExternalAudioRecording",
          },
          {
            target: "loading",
            actions: FINALIZE_TAKE_ACTIONS,
          },
        ],
      },
      // A pause stays inside `recording`: every capture handler above keeps running in
      // `paused`, stamped with the paused instant, so edits made while paused are part of
      // the take. The substate and the clock's pausedAt change in the same transitions:
      // every way in starts a new, running clock (initRecordingSession), and only the
      // pause, resume and retake transitions move it.
      states: {
        running: {
          on: {
            START_SCREEN_CLIP: { actions: "startScreenClip" },
            PAUSE_RECORDING: {
              target: "paused",
              actions: ["pauseRecordingSession", "pauseRecordingMedia"],
            },
          },
        },
        paused: {
          on: {
            RESUME_RECORDING: {
              target: "running",
              actions: ["resumeRecordingSession", "resumeRecordingMedia"],
            },
          },
        },
      },
    },

    stoppingRecording: {
      tags: "takeInProgress",
      entry: ["pauseRecordingSession", "stopRecordingMedia"],
      // The mic recorder is deliberately not stopped on exit. When the watchdog wins, its
      // blob is still on the way, and a stopped actor can no longer deliver it to the root
      // late-blob handler. It is stopped where its blob is consumed instead, or when the
      // take is unloaded or replaced.
      exit: ["stopCameraRecorder", "retireScreenClip"],
      // Each handler only stores what its recorder sent and stops that recorder. Storing a
      // file (or a camera failure) clears that recorder's isRecording flag, and the join
      // below decides when the take has everything.
      on: {
        AUDIO_RECORDING_STOPPED: {
          actions: ["storeAudioBlob", "stopAudioRecorder"],
        },
        CAMERA_STOPPED: {
          actions: ["storeCameraBlob", "stopCameraRecorder"],
        },
        CAMERA_ERROR: {
          actions: ["handleCameraError", "stopCameraRecorder"],
        },
        // A failed microphone keeps its isRecording flag, so such a take ends by the
        // watchdog unless the recorder still sends its file.
        AUDIO_RECORDING_ERROR: {
          actions: ["handleAudioRecordingError", "notifyError"],
        },
      },
      // The finalize join. xstate checks it on entry and after every event this state takes.
      // Include each awaited recorder in areRecordersDrained. Read only context here,
      // since the join also runs after root events such as SCREEN_CLIP_FINISHED.
      always: {
        guard: "areRecordersDrained",
        target: "loading",
        actions: FINALIZE_TAKE_ACTIONS,
      },
      after: {
        recorderStopWatchdog: {
          target: "loading",
          actions: FINALIZE_TAKE_ACTIONS,
        },
      },
    },

    loading: {
      tags: "replayOwnsWorkspace",
      invoke: {
        src: "loadRecording",
        id: EDITOR_SYSTEM_IDS.recordingLoader,
        systemId: EDITOR_SYSTEM_IDS.recordingLoader,
        input: ({ context, event }) => ({
          recording: event.type === "LOAD_RECORDING" ? event.recording : context.recording,
        }),
        onDone: {
          target: "playback.ready",
          // Inline, not a named setup action: only here is `event` typed as this invoke's
          // done event. Typed params on a named action break the inference of setup's
          // enqueueActions (their action union is inferred with unknown params).
          actions: assign(({ context, event }) => setRecording({ context }, event.output)),
        },
        onError: {
          target: "idle",
          actions: [
            // A mic recorder the finalize watchdog overtook may still be waiting on its blob.
            // With no loaded take to splice it into, it would land in idle's audio slice and
            // ride into the next take, so stop it with the take that failed to load.
            "stopAudioRecorder",
            assign({
              error: ({ event }) =>
                event.error instanceof Error ? event.error.message : "Failed to load recording",
            }),
            "notifyError",
          ],
        },
      },
      // loadRecording decodes the whole narration of a finalized mic take (every STOP, and
      // imports with sibling mic audio), so this state can last seconds. A discard (UNLOAD) or
      // a newer import (LOAD_RECORDING) in that window must not be dropped. Re-entering
      // restarts the invoke with the new event's recording, and the stopped promise actor
      // never delivers its stale result. A recorder the finalize watchdog overtook belongs to
      // the take being left, as in playback's UNLOAD and LOAD_RECORDING.
      on: {
        LOAD_RECORDING: {
          target: "loading",
          reenter: true,
          actions: "stopAudioRecorder",
        },
        UNLOAD: {
          target: "idle",
          actions: ["stopAudioRecorder", "clearRecording"],
        },
      },
    },

    playback: {
      tags: "replayOwnsWorkspace",
      initial: "ready",
      invoke: [
        {
          src: "timeline",
          id: "timelineActor",
          systemId: EDITOR_SYSTEM_IDS.timeline,
          input: ({ context }) => ({
            speed: context.timeline.speed,
            duration: context.timeline.duration,
            startPosition: context.timeline.currentTime,
          }),
        },
        {
          src: "narrationLoad",
          id: "narrationLoadActor",
          systemId: EDITOR_SYSTEM_IDS.narrationLoad,
        },
      ],
      entry: ["applyReplayStateAtTime", "spawnPlaybackAudio"],
      exit: ["stopAudioPlayer", "clearCursorDecorations", "clearPlaybackAudioSpawned"],
      on: {
        WORKSPACE_EVENT: {
          actions: ["detachPlaybackWorkspace", "clearFrameAwaitingEditor"],
        },
        // Streamed growth catches the replay up only while it owns the workspace. Once the
        // viewer has taken over (paused and ended detach on entry; ready detaches on
        // WORKSPACE_EVENT), detachPlaybackWorkspace has reset the replay cursors, so re-applying
        // would rebuild the recording on top of the viewer's edits. PLAY/SEEK reattach and pick
        // up the new data. A frame the hand-over kept for the binding stays: the workspace
        // still holds its text, and the binding shows it only on a model with that text.
        EXTEND_RECORDING: [
          {
            guard: "isGrowthWhileViewerOwnsWorkspace",
            actions: ["extendRecording", "syncStreamedRecordingGrowth"],
          },
          {
            guard: "isForLoadedRecording",
            actions: ["extendRecording", "applyReplayStateAtTime", "syncStreamedRecordingGrowth"],
          },
        ],
        APPEND_RECORDING_DELTA: [
          {
            guard: "isGrowthWhileViewerOwnsWorkspace",
            actions: ["appendRecordingDelta", "syncStreamedRecordingGrowth"],
          },
          {
            guard: "isForLoadedRecording",
            actions: [
              "appendRecordingDelta",
              "applyReplayStateAtTime",
              "syncStreamedRecordingGrowth",
            ],
          },
        ],
        TICK: {
          actions: ["applyReplayStateAtTick", "syncPlaybackAudioToTimeline"],
        },
        SEEK: {
          actions: [
            "reattachPlaybackWorkspace",
            "seekToTime",
            "applyReplayStateAtTime",
            "notifySeek",
            "seekPlaybackActors",
          ],
        },
        SET_SPEED: {
          actions: ["setPlaybackSpeed", "syncPlaybackActorsSpeed"],
        },
        SET_VOLUME: {
          actions: ["setVolume", "syncPlaybackAudioVolume"],
        },
        // The viewer opened, closed, maximized or collapsed a replayed panel: it stays that
        // way until the recording next changes how that panel is shown.
        VIEWER_PANEL_VIEW_CHANGED: {
          actions: "holdViewerPanelView",
        },
        // resetPlayback already returns the workspace to the recording, so there is no
        // reattach: the frame is applied here, without waiting for SET_EDITOR_REF.
        STOP: {
          target: ".ready",
          actions: [
            "preserveLearnerWorkspace",
            "resetPlayback",
            "applyReplayStateAtTime",
            "seekPlaybackActors",
          ],
        },
        // A mic recorder still waiting on its blob after the finalize watchdog belongs to
        // the take being left. Stop it, or its straggler blob would land on whatever
        // comes next.
        UNLOAD: {
          target: "idle",
          actions: ["preserveLearnerWorkspace", "stopAudioRecorder", "clearRecording"],
        },
        PRESERVE_LEARNER_WORKSPACE: {
          actions: "preserveLearnerWorkspace",
        },
        // Pause (keeping any unsaved edits first), move to where the saved edits were
        // made, then lay them over the recording there. Both steps are raised so they
        // run inside `paused`, after its entry has handed the workspace to the viewer.
        RESTORE_LEARNER_WORKSPACE: {
          target: ".paused",
          actions: [
            "preserveLearnerWorkspace",
            raise(({ event }) => ({ type: "SEEK" as const, time: event.recordingTime })),
            raise(({ event }) => ({
              type: "APPLY_LEARNER_WORKSPACE" as const,
              snapshot: event.snapshot,
            })),
          ],
        },
        // Replace the loaded recording with a newly provided one (file import while a
        // recording is open, or the URL loader's whole-file fallback after a mid-stream
        // reader failure). Exiting `playback` stops the timeline/audio children first.
        LOAD_RECORDING: {
          target: "loading",
          actions: ["preserveLearnerWorkspace", "stopAudioRecorder", "clearFrameAwaitingEditor"],
        },
      },
      states: {
        ready: {
          on: {
            PLAY: {
              target: "playing",
              guard: "canPlay",
              actions: ["reattachPlaybackWorkspace"],
            },
          },
        },

        playing: {
          initial: "running",
          entry: [
            "invalidateAppliedPlaybackState",
            "reopenRecordedFile",
            "applyReplayStateAtTime",
            "startPlaybackActors",
          ],
          exit: ["pausePlaybackActors", "releaseLearnerCaretHold"],
          // The lesson waits for its narration: while the player has no sound to give
          // (a slow connection), the timeline is held and nothing replays, then both go
          // on together. Still `playing` to the viewer, who can pause or seek meanwhile.
          states: {
            running: {
              on: {
                AUDIO_PLAYBACK_STALLED: "buffering",
              },
            },
            buffering: {
              entry: "holdPlaybackForNarration",
              on: {
                AUDIO_PLAYBACK_RESUMED: {
                  target: "running",
                  actions: "releasePlaybackHold",
                },
              },
            },
          },
          on: {
            PAUSE: {
              target: "paused",
            },
            // No transition action: one runs before paused's entry, so a detach here
            // dropped the frame before the entry could adopt it.
            WORKSPACE_EVENT: {
              target: "paused",
            },
            USER_INTERACTION: {
              target: "paused",
              guard: "shouldPauseOnInteraction",
            },
            FINISHED: {
              target: "ended",
              actions: "moveToPlaybackEnd",
            },
          },
        },

        paused: {
          entry: [...SYNC_PAUSED_WORKSPACE_ACTIONS],
          on: {
            // The timeline is paused, so no TICK is expected here. Taking one and doing
            // nothing keeps a stray tick from bubbling up to playback.TICK. The viewer owns
            // the workspace and the replay cursors are reset (detachPlaybackWorkspace), so
            // applying it would write the recorded frame over their edits and replay every
            // preview and slide event from the start.
            TICK: {},
            SEEK: {
              actions: [...SEEK_WHILE_HANDED_OVER_ACTIONS],
            },
            PLAY: {
              target: "playing",
              actions: ["preserveLearnerWorkspace", "reattachPlaybackWorkspace"],
            },
            // The frame the seek resolved must not be shown over the restored version.
            APPLY_LEARNER_WORKSPACE: {
              actions: ["applyLearnerWorkspace", "clearFrameAwaitingEditor"],
            },
          },
        },

        // Like a pause, the end hands the workspace to the viewer: without this the
        // editor stayed on the read-through playback model, so anything typed after the
        // lesson finished never reached the workspace and could be neither run nor kept.
        // A scrub from here keeps those edits too, then hands the workspace over again;
        // it stays in `ended`, so PLAY still decides between restarting and playing on.
        ended: {
          entry: [...SYNC_PAUSED_WORKSPACE_ACTIONS],
          on: {
            // As in `paused`: the timeline has stopped and the viewer owns the workspace.
            TICK: {},
            SEEK: {
              actions: [...SEEK_WHILE_HANDED_OVER_ACTIONS],
            },
            PLAY: [
              {
                target: "playing",
                guard: "isAtPlaybackEnd",
                // Only rewind here. Playing's entry invalidates and re-applies every
                // track at currentTime (now 0), seeks the timeline and audio there and
                // notifies, so doing any of that here too ran every track twice.
                // resetPlayback also returns the workspace to the recording, so there is
                // no reattach: the frame is applied without waiting for SET_EDITOR_REF.
                actions: ["preserveLearnerWorkspace", "resetPlayback"],
              },
              {
                target: "playing",
                actions: ["preserveLearnerWorkspace", "reattachPlaybackWorkspace"],
              },
            ],
          },
        },
      },
    },
  },
});
