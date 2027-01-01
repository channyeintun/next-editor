import { act, render, renderHook } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
  ApiClientStoreProvider,
  useApiClientStoreInstance,
} from "../../contexts/ApiClientStoreContext";
import {
  PreviewAdapterHandleProvider,
  usePreviewAdapterHandle,
} from "../../contexts/PreviewAdapterHandleContext";
import {
  clampPreviewDockWidth,
  PreviewPanelProvider,
  usePreviewPanel,
} from "../../contexts/PreviewPanelContext";
import { RuntimePanelStoreProvider } from "../../contexts/RuntimePanelStoreContext";
import {
  NodeRuntimeActionsContext,
  NodeRuntimeMetadataContext,
  type NodeRuntimeActions,
  type NodeRuntimeMetadata,
} from "../../contexts/NodeRuntimeContext";
import type { WorkspaceActions } from "../../stores/workspaceActions";
import { WorkspaceProvider } from "../../contexts/WorkspaceProvider";
import { useWorkspaceActions } from "../../hooks/useWorkspace";
import type { PreviewAdapterHandle } from "../../stores/previewAdapterHandle";
import type { ApiClientReplayState } from "../../types/slides";
import { isWorkspaceTextFile } from "../../types/workspace";
import { RUNTIME_SNAPSHOT_REQUEST_MESSAGE_TYPE } from "./previewIframeUtils";
import {
  RUNTIME_INITIAL_DOCUMENT_MESSAGE_TYPE,
  RUNTIME_TAKE_SNAPSHOT_MESSAGE_TYPE,
} from "./rrwebPreview";
import { RuntimePreviewRenderer } from "./RuntimePreviewRenderer";
import { usePreviewController } from "./usePreviewController";

const editor = vi.hoisted(() => ({
  teachingPause: null as number | null,
  metadata: {
    currentRecording: null as unknown,
    isPlaying: false,
    isRecording: false,
    usesPlaybackModel: false,
  },
  handlePreviewEvent: vi.fn<(event: { type: string; size?: unknown }) => void>(),
  handleWorkspaceEvent: vi.fn<(event?: { previewDockWidthDelta?: number }) => void>(),
}));

vi.mock("../../hooks/usePausedTeachingPoint", () => ({
  usePausedTeachingPoint: () => editor.teachingPause,
}));
vi.mock("../../hooks/useNextEditorContext", () => ({
  useNextEditorActions: () => ({
    handlePreviewEvent: editor.handlePreviewEvent,
    handlePreviewInitialDocument: vi.fn<() => void>(),
    handlePreviewPatchBatch: vi.fn<() => void>(),
    handleWorkspaceEvent: editor.handleWorkspaceEvent,
  }),
  useNextEditorMetadata: () => editor.metadata,
}));

const idleRuntimeMetadata = {
  status: "idle",
  previewUrl: null,
  previewPort: null,
  isSupported: true,
  errorMessage: null,
  runnerConfig: {
    enabled: true,
    runOnStartup: false,
    runOnFileSave: false,
    initCommand: "",
    runCommand: "",
  },
  ambientStartEnabled: false,
} as unknown as NodeRuntimeMetadata;
let runtimeMetadata = idleRuntimeMetadata;

const runtimeActions = {
  startRuntime: vi.fn<() => Promise<void>>(async () => undefined),
} as unknown as NodeRuntimeActions;

// The real workspace boots the react starter, so edits go through the same
// store transitions the editor drives.
function Providers({ children }: PropsWithChildren) {
  return (
    <WorkspaceProvider>
      <PreviewAdapterHandleProvider>
        <PreviewPanelProvider>
          <RuntimePanelStoreProvider>
            <ApiClientStoreProvider>
              <NodeRuntimeActionsContext value={runtimeActions}>
                <NodeRuntimeMetadataContext value={runtimeMetadata}>
                  {children}
                </NodeRuntimeMetadataContext>
              </NodeRuntimeActionsContext>
            </ApiClientStoreProvider>
          </RuntimePanelStoreProvider>
        </PreviewPanelProvider>
      </PreviewAdapterHandleProvider>
    </WorkspaceProvider>
  );
}

let controllerRenders = 0;

function renderController() {
  return renderHook(
    () => {
      controllerRenders += 1;
      return { ...usePreviewController(), workspaceActions: useWorkspaceActions() };
    },
    { wrapper: Providers },
  );
}

// One keystroke in the editor: append a character to the active file.
function typeInActiveFile(actions: WorkspaceActions) {
  const path = actions.getActiveFilePath();
  const file = actions.getFile(path);
  const content = file && isWorkspaceTextFile(file) ? file.content : "";
  act(() => {
    actions.updateFileContent(path, `${content}x`);
  });
}

const POINTER_ID = 7;

// A React pointerdown on a resize handle that can capture the pointer (jsdom
// has no setPointerCapture).
function pointerDown(clientX: number, clientY: number) {
  const handle = document.createElement("div");
  handle.setPointerCapture = vi.fn<(pointerId: number) => void>();
  document.body.append(handle);
  return {
    button: 0,
    clientX,
    clientY,
    currentTarget: handle,
    pointerId: POINTER_ID,
    preventDefault: vi.fn<() => void>(),
    stopPropagation: vi.fn<() => void>(),
  } as unknown as Parameters<ReturnType<typeof usePreviewController>["handleResizeStart"]>[0];
}

function firePointer(type: string, clientX = 0, clientY = 0) {
  window.dispatchEvent(new PointerEvent(type, { clientX, clientY, pointerId: POINTER_ID }));
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  editor.handlePreviewEvent.mockClear();
  editor.handleWorkspaceEvent.mockClear();
  controllerRenders = 0;
  editor.teachingPause = null;
  runtimeMetadata = idleRuntimeMetadata;
  editor.metadata = {
    currentRecording: null,
    isPlaying: false,
    isRecording: false,
    usesPlaybackModel: false,
  };
  document.body.replaceChildren();
});

describe("usePreviewController resize", () => {
  it("ends a floating-panel resize when no iframe is mounted (rrweb replay showing)", () => {
    const { result } = renderController();
    // While the rrweb replay is showing, RuntimePreviewRenderer mounts the replay
    // container instead of the iframe, so iframeRef stays null; the panel root
    // (containerRef) is still there.
    const panel = document.createElement("div");
    document.body.append(panel);
    result.current.containerRef.current = panel;
    expect(result.current.iframeRef.current).toBeNull();

    act(() => {
      result.current.handleResizeStart(pointerDown(100, 100));
    });
    act(() => {
      firePointer("pointerup");
    });

    expect(result.current.disablePointerEvents).toBe(false);
  });

  it("ends a resize whose pointer is cancelled and ignores later moves", () => {
    const { result } = renderController();
    const panel = document.createElement("div");
    document.body.append(panel);
    result.current.containerRef.current = panel;

    act(() => {
      result.current.handleResizeStart(pointerDown(100, 100));
    });
    expect(result.current.disablePointerEvents).toBe(true);
    const sizeAtStart = result.current.size;

    // A system gesture or palm rejection cancels the pointer mid-drag.
    act(() => {
      firePointer("pointercancel");
    });
    act(() => {
      firePointer("pointermove", 20, 400);
    });

    expect(result.current.disablePointerEvents).toBe(false);
    expect(result.current.size).toEqual(sizeAtStart);
  });

  it("stops following a dock resize once the preview unmounts", () => {
    const { result, unmount } = renderController();
    const panel = document.createElement("div");
    document.body.append(panel);
    result.current.containerRef.current = panel;
    const removeEventListener = vi.spyOn(window, "removeEventListener");

    act(() => {
      result.current.handleDockResizeStart(pointerDown(100, 100));
    });
    unmount();

    const removed = removeEventListener.mock.calls.map(([type]) => type);
    expect(removed).toEqual(expect.arrayContaining(["pointermove", "pointerup", "pointercancel"]));
  });
});

describe("usePreviewController resize steps", () => {
  it("steps the docked width by 48px and records each step as a dock delta", () => {
    editor.metadata = { ...editor.metadata, isRecording: true };
    const { result } = renderController();
    const startWidth = result.current.dockWidth;

    act(() => {
      result.current.handleResizeStep(1);
    });

    expect(result.current.dockWidth).toBe(startWidth + 48);
    expect(editor.handleWorkspaceEvent).toHaveBeenLastCalledWith({ previewDockWidthDelta: 48 });

    act(() => {
      result.current.handleResizeStep(-1);
    });

    expect(result.current.dockWidth).toBe(startWidth);
    expect(editor.handleWorkspaceEvent).toHaveBeenLastCalledWith({ previewDockWidthDelta: -48 });
  });

  it("clamps the docked width at its maximum and records nothing once there", () => {
    editor.metadata = { ...editor.metadata, isRecording: true };
    const { result } = renderController();
    const startWidth = result.current.dockWidth;
    const maxWidth = clampPreviewDockWidth(Number.POSITIVE_INFINITY, window.innerWidth);

    for (let i = 0; i < 20; i += 1) {
      act(() => {
        result.current.handleResizeStep(1);
      });
    }

    expect(result.current.dockWidth).toBe(maxWidth);
    const deltas = editor.handleWorkspaceEvent.mock.calls.map(
      ([event]) => event?.previewDockWidthDelta ?? 0,
    );
    expect(deltas.every((delta) => delta !== 0)).toBe(true);
    expect(deltas.reduce((sum, delta) => sum + delta, 0)).toBe(maxWidth - startWidth);
  });

  it("does not record a docked step outside a recording", () => {
    const { result } = renderController();
    const startWidth = result.current.dockWidth;

    act(() => {
      result.current.handleResizeStep(1);
    });

    expect(result.current.dockWidth).toBe(startWidth + 48);
    expect(editor.handleWorkspaceEvent).not.toHaveBeenCalled();
  });

  it("steps the floating panel and records one resize carrying the new size", () => {
    editor.metadata = { ...editor.metadata, isRecording: true };
    const { result } = renderController();
    act(() => {
      result.current.handleFloat();
    });
    const panel = document.createElement("div");
    vi.spyOn(panel, "getBoundingClientRect").mockReturnValue(
      DOMRect.fromRect({ width: 400, height: 300 }),
    );
    result.current.containerRef.current = panel;
    editor.handlePreviewEvent.mockClear();

    act(() => {
      result.current.handleResizeStep(1);
    });

    expect(result.current.size).toEqual({ width: 448, height: 348 });
    const resizes = editor.handlePreviewEvent.mock.calls
      .map(([event]) => event)
      .filter((event) => event.type === "preview_resize");
    expect(resizes).toHaveLength(1);
    expect(resizes[0]?.size).toEqual({ width: 448, height: 348 });
  });
});

describe("usePreviewController API client replay", () => {
  const recordedState: ApiClientReplayState = {
    request: { method: "POST", path: "/recorded", headers: {}, body: "{}" },
    sending: false,
    history: [],
  };

  function renderWithHandles() {
    return renderHook(
      () => ({
        controller: usePreviewController(),
        handle: usePreviewAdapterHandle(),
        store: useApiClientStoreInstance(),
      }),
      { wrapper: Providers },
    );
  }

  function applyPreviewState(
    handle: PreviewAdapterHandle,
    apiClientState: ApiClientReplayState,
  ): void {
    act(() => {
      handle.snapshotApplier.current?.({ size: "medium", apiClientState });
    });
  }

  it("restores the recorded request after the viewer changed the panel", () => {
    const { result } = renderWithHandles();
    applyPreviewState(result.current.handle, recordedState);
    expect(result.current.store.getSnapshot().context.path).toBe("/recorded");

    // Paused, the viewer edits the live API panel; resuming re-applies the same
    // recorded state (the machine invalidates and resyncs every track on PLAY).
    act(() => {
      result.current.store.trigger.setPath({ path: "/mine" });
    });
    applyPreviewState(result.current.handle, recordedState);

    expect(result.current.store.getSnapshot().context.path).toBe("/recorded");
  });

  it("does not re-apply or serialize a recorded state the store still shows", () => {
    const { result } = renderWithHandles();
    const contexts: unknown[] = [];
    const subscription = result.current.store.subscribe((snapshot) => {
      contexts.push(snapshot.context);
    });
    const stringify = vi.spyOn(JSON, "stringify");

    applyPreviewState(result.current.handle, recordedState);
    applyPreviewState(result.current.handle, recordedState);

    subscription.unsubscribe();
    expect(contexts).toHaveLength(1);
    expect(stringify).not.toHaveBeenCalledWith(recordedState);
  });
});

describe("usePreviewController rrweb replay surface", () => {
  afterEach(() => {
    editor.metadata = {
      currentRecording: null,
      isPlaying: false,
      isRecording: false,
      usesPlaybackModel: false,
    };
  });

  function playRecording(recording: Record<string, unknown>) {
    editor.metadata = {
      currentRecording: { id: "recording-1", ...recording },
      isPlaying: true,
      isRecording: false,
      usesPlaybackModel: true,
    };
    return renderController();
  }

  const rrwebEvent = (type: number, timestamp: number) => ({ type, timestamp, data: {} });

  it("reapplies the paused instant when a seek opens a previously absent Preview", () => {
    const documents = [
      { version: 2, time: 0, documentId: "doc-1", events: [rrwebEvent(4, 0), rrwebEvent(2, 0)] },
    ];
    editor.metadata.currentRecording = { id: "recording-1", previewInitialDocuments: documents };
    editor.teachingPause = 2140;
    const { result, rerender } = renderHook(
      () => ({
        controller: usePreviewController(),
        handle: usePreviewAdapterHandle(),
        panel: usePreviewPanel(),
      }),
      { wrapper: Providers },
    );
    const apply = vi.fn<NonNullable<PreviewAdapterHandle["patchReplayApplier"]["current"]>>();
    result.current.handle.patchReplayApplier.current = apply;
    act(() => result.current.panel.openPreview("docked"));
    expect(apply).toHaveBeenCalledWith({
      recordingId: "recording-1",
      currentTime: 2140,
      initialDocuments: documents,
      patchBatches: [],
    });
    editor.teachingPause = 5000;
    rerender();
    expect(apply).toHaveBeenLastCalledWith(expect.objectContaining({ currentTime: 5000 }));
    editor.teachingPause = null;
    rerender();
    expect(apply).toHaveBeenCalledTimes(2);
  });

  it("holds the demonstrated app state on a teaching pause and releases it on interaction", () => {
    const { result, rerender } = playRecording({
      previewInitialDocuments: [
        { version: 2, time: 0, documentId: "doc-1", events: [rrwebEvent(4, 0), rrwebEvent(2, 0)] },
      ],
    });
    editor.metadata.isPlaying = false;
    editor.metadata.usesPlaybackModel = false;
    editor.teachingPause = 2140;
    rerender();
    expect(result.current.isRrwebReplayActive).toBe(true);
    editor.teachingPause = null;
    rerender();
    expect(result.current.isRrwebReplayActive).toBe(false);
  });

  it("replaces the iframe with the rrweb replay when the recording has a seed", () => {
    const { result } = playRecording({
      previewInitialDocuments: [
        { version: 2, time: 0, documentId: "doc-1", events: [rrwebEvent(4, 0), rrwebEvent(2, 0)] },
      ],
      previewPatchBatches: [],
    });

    expect(result.current.isRrwebReplayActive).toBe(true);
  });

  it("keeps the iframe for batches with no seed, which rrweb cannot replay", () => {
    const { result } = playRecording({
      previewInitialDocuments: [],
      previewPatchBatches: [
        {
          version: 2,
          time: 0,
          source: "runtime-preview",
          documentId: "doc-1",
          events: [rrwebEvent(3, 0)],
        },
      ],
    });

    expect(result.current.isRrwebReplayActive).toBe(false);
  });
});

describe("usePreviewController API client sending", () => {
  const readyRuntime = {
    ...idleRuntimeMetadata,
    status: "ready",
    previewUrl: "https://runtime.example/",
    previewPort: 3000,
  } as unknown as NodeRuntimeMetadata;
  const recordedReady = {
    id: "recording-1",
    runtimeSnapshot: { status: "ready", previewUrl: "https://runtime.example/", previewPort: 3000 },
  };

  it("does not offer Send while a lesson plays over the server it recorded as ready", () => {
    editor.metadata = {
      currentRecording: recordedReady,
      isPlaying: true,
      isRecording: false,
      usesPlaybackModel: true,
    };
    const { result } = renderController();

    // The panel still shows the recorded server as ready; only a live send is blocked.
    expect(result.current.isRuntimeReady).toBe(true);
    expect(result.current.canSendApiRequest).toBe(false);
  });

  it("offers Send once the lesson is paused with the live server ready", () => {
    runtimeMetadata = readyRuntime;
    editor.metadata = {
      currentRecording: recordedReady,
      isPlaying: false,
      isRecording: false,
      usesPlaybackModel: true,
    };
    const { result } = renderController();

    expect(result.current.isRuntimeReady).toBe(true);
    expect(result.current.canSendApiRequest).toBe(true);
  });
});

describe("usePreviewController runtime placeholder", () => {
  // Mirrors Preview.tsx: the frame exists only while the panel is open, so every
  // reopen mounts a new, empty iframe.
  function renderPreviewSurface() {
    const surface: { controller?: ReturnType<typeof usePreviewController> } = {};
    function PreviewSurface() {
      const controller = usePreviewController();
      surface.controller = controller;
      return controller.isOpen ? (
        <RuntimePreviewRenderer
          iframeRef={controller.iframeRef}
          replayContainerRef={controller.replayContainerRef}
          isRrwebReplayActive={controller.isRrwebReplayActive}
          allowSameOrigin={controller.allowSameOriginPreview}
          disablePointerEvents={false}
        />
      ) : null;
    }
    const view = render(<PreviewSurface />, { wrapper: Providers });
    const controller = () => {
      if (!surface.controller) throw new Error("PreviewSurface did not render");
      return surface.controller;
    };
    const frame = () => view.container.querySelector("iframe");
    return { controller, frame };
  }

  it("paints the placeholder into the new frame each time the panel reopens", () => {
    const { controller, frame } = renderPreviewSurface();

    act(() => {
      controller().handleFloat();
    });
    const firstFrame = frame();
    expect(firstFrame?.getAttribute("srcdoc")).toContain("Runtime preview is waiting");

    act(() => {
      controller().handleClose();
    });
    expect(frame()).toBeNull();

    act(() => {
      controller().handleFloat();
    });
    const reopenedFrame = frame();
    expect(reopenedFrame).not.toBe(firstFrame);
    expect(reopenedFrame?.getAttribute("srcdoc")).toContain("Runtime preview is waiting");
  });
});

describe("usePreviewController repaint nudge", () => {
  it("does not nudge the open iframe's layer again when the controller re-renders", () => {
    const view = renderController();
    act(() => {
      view.result.current.handleFloat();
    });
    const requestFrame = vi.spyOn(window, "requestAnimationFrame");

    view.rerender();
    view.rerender();

    expect(requestFrame).not.toHaveBeenCalled();
  });
});

describe("usePreviewController workspace edits", () => {
  it("does not re-render the controller when the workspace is edited", () => {
    const { result } = renderController();
    const rendersBeforeEdits = controllerRenders;

    typeInActiveFile(result.current.workspaceActions);
    typeInActiveFile(result.current.workspaceActions);

    expect(controllerRenders).toBe(rendersBeforeEdits);
  });
});

describe("usePreviewController runtime snapshots", () => {
  let lastView: ReturnType<typeof renderController> | undefined;
  const RUNTIME_URL = "https://abc--3000--xyz.local-corp.webcontainer-api.io";

  // A cross-origin runtime frame: the parent cannot read its document, so a
  // snapshot has to be requested over postMessage.
  function mountRuntimeFrame(controller: ReturnType<typeof usePreviewController>) {
    const postMessage = vi.fn<(message: { type?: string; payload?: unknown }) => void>();
    const iframe = document.createElement("iframe");
    iframe.setAttribute("src", RUNTIME_URL);
    Object.defineProperty(iframe, "contentDocument", { value: null });
    Object.defineProperty(iframe, "contentWindow", {
      value: {
        postMessage,
        get document(): Document {
          throw new DOMException("Blocked a cross-origin frame.", "SecurityError");
        },
      },
    });
    document.body.append(iframe);
    controller.iframeRef.current = iframe;
    return postMessage;
  }

  function snapshotRequestReasons(postMessage: ReturnType<typeof mountRuntimeFrame>) {
    return postMessage.mock.calls
      .map(([message]) => message)
      .filter((message) => message.type === RUNTIME_SNAPSHOT_REQUEST_MESSAGE_TYPE)
      .map((message) => (message.payload as { reason: string }).reason);
  }

  function renderWithOpenRuntime(isRecording: boolean) {
    vi.useFakeTimers();
    runtimeMetadata = { ...idleRuntimeMetadata, status: "ready", previewUrl: RUNTIME_URL };
    editor.metadata = { ...editor.metadata, isRecording };
    const view = renderController();
    lastView = view;
    const postMessage = mountRuntimeFrame(view.result.current);
    act(() => {
      view.result.current.handleFloat();
    });
    // Let whatever the open requested time out, so a later request is not
    // folded into a pending one.
    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    postMessage.mockClear();

    const editWorkspace = () => {
      typeInActiveFile(view.result.current.workspaceActions);
      act(() => {
        vi.advanceTimersByTime(2_000);
      });
    };

    return { editWorkspace, postMessage };
  }

  it("does not snapshot the live runtime on every edit while not recording", () => {
    const { editWorkspace, postMessage } = renderWithOpenRuntime(false);

    editWorkspace();
    editWorkspace();

    expect(snapshotRequestReasons(postMessage)).toEqual([]);
  });

  it("seeds both replay tracks once when a recording starts", () => {
    const { postMessage } = renderWithOpenRuntime(false);
    // renderWithOpenRuntime keeps the controller; start recording on it.
    editor.metadata = { ...editor.metadata, isRecording: true };
    lastView?.rerender();

    const types = postMessage.mock.calls.map(([message]) => message.type);
    expect(types.filter((type) => type === RUNTIME_TAKE_SNAPSHOT_MESSAGE_TYPE)).toHaveLength(1);
    expect(snapshotRequestReasons(postMessage)).toHaveLength(1);
  });

  it("refreshes the fallback snapshot after an edit while recording", () => {
    const { editWorkspace, postMessage } = renderWithOpenRuntime(true);

    editWorkspace();

    expect(snapshotRequestReasons(postMessage)).toEqual(["edit"]);
  });

  it("stops refreshing the fallback snapshot once the take has an rrweb seed", () => {
    const { editWorkspace, postMessage } = renderWithOpenRuntime(true);
    const seed = new MessageEvent("message", {
      data: {
        type: RUNTIME_INITIAL_DOCUMENT_MESSAGE_TYPE,
        payload: {
          version: 2,
          time: 10,
          documentId: "doc-1",
          refresh: true,
          events: [
            { type: 4, timestamp: 1, data: {} },
            { type: 2, timestamp: 2, data: {} },
          ],
        },
      },
    });
    // The fake cross-origin window is not a WindowProxy MessageEvent accepts.
    Object.defineProperty(seed, "source", {
      value: lastView?.result.current.iframeRef.current?.contentWindow,
    });
    act(() => {
      window.dispatchEvent(seed);
    });

    editWorkspace();

    expect(snapshotRequestReasons(postMessage)).toEqual([]);
  });
});

describe("usePreviewController transitions", () => {
  it("clears a stale transition when reopening the preview after a close missed transitionend", () => {
    const { result } = renderHook(
      () => ({
        controller: usePreviewController(),
        panel: usePreviewPanel(),
      }),
      { wrapper: Providers },
    );

    act(() => {
      result.current.panel.openPreview("docked");
    });
    expect(result.current.controller.isOpen).toBe(true);
    expect(result.current.controller.disablePointerEvents).toBe(false);

    // Closing the docked preview starts a width transition, then unmounts the
    // chrome before `transitionend` fires (e.g. between studio batch renders).
    act(() => {
      result.current.panel.closePreview();
      result.current.controller.handleTransitionStart();
    });
    expect(result.current.controller.disablePointerEvents).toBe(true);

    // Reopening the docked preview mounts straight at full width (no CSS
    // transition), so `disablePointerEvents` must clear instead of staying
    // stuck at `true` and putting `pointer-events-none` on the preview frame.
    act(() => {
      result.current.panel.openPreview("docked");
    });
    expect(result.current.controller.disablePointerEvents).toBe(false);
  });

  it("settles a transition whose transitionend never arrives", () => {
    vi.useFakeTimers();
    const { result } = renderController();

    act(() => {
      result.current.handleTransitionStart();
    });
    expect(result.current.disablePointerEvents).toBe(true);

    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(result.current.disablePointerEvents).toBe(false);
  });
});
