import { act, renderHook } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import {
  selectIsCollapsed,
  selectIsFullHeight,
  selectViewerFullHeight,
} from "../stores/runtimePanelStore";
import type { RuntimeRecordingSnapshot } from "../types/runtime";
import type { NextEditorActions } from "../contexts/NextEditorContext";
import { selectMetadata, type MetadataSelector } from "../test/selectMetadata";

const metadata = vi.hoisted(() => ({
  current: {
    currentRecording: null as unknown,
    isPlaying: false,
    isRecording: false,
    isReplayLoaded: false,
  },
}));

const teaching = vi.hoisted(() => ({ time: null as number | null }));
vi.mock("./usePausedTeachingPoint", () => ({ usePausedTeachingPoint: () => teaching.time }));

const actions = vi.hoisted(() => ({
  handleViewerPanelViewChange: vi.fn<NextEditorActions["handleViewerPanelViewChange"]>(),
}));

vi.mock("./useNextEditorContext", () => ({
  useNextEditorActions: () => actions,
  useNextEditorMetadata: (select?: MetadataSelector) => selectMetadata(metadata.current, select),
}));

import {
  RuntimePanelStoreProvider,
  useRuntimePanelStore,
} from "../contexts/RuntimePanelStoreContext";
import { useRuntimeDockLayout } from "./useRuntimeDockLayout";

function Providers({ children }: PropsWithChildren) {
  return <RuntimePanelStoreProvider>{children}</RuntimePanelStoreProvider>;
}

function renderLayout() {
  return renderHook(
    () => ({ layout: useRuntimeDockLayout(), store: useRuntimePanelStore().store }),
    { wrapper: Providers },
  );
}

function replaying(runtimeSnapshot: RuntimeRecordingSnapshot) {
  metadata.current = {
    currentRecording: { runtimeSnapshot },
    isPlaying: true,
    isRecording: false,
    isReplayLoaded: true,
  };
}

describe("useRuntimeDockLayout", () => {
  beforeEach(() => {
    teaching.time = null;
    actions.handleViewerPanelViewChange.mockClear();
    metadata.current = {
      currentRecording: null,
      isPlaying: false,
      isRecording: false,
      isReplayLoaded: false,
    };
  });

  it("shows the live layout when nothing is replaying", () => {
    const { result } = renderLayout();

    act(() => {
      result.current.store.trigger.setActiveTab({ tab: "agent" });
      result.current.store.trigger.setIsCollapsed({ collapsed: true });
      result.current.store.trigger.setIsFullHeight({ fullHeight: true });
    });

    expect(result.current.layout).toEqual({
      activeTab: "agent",
      isCollapsed: true,
      isFullHeight: true,
      recordedRuntimeSnapshot: null,
      isPlaybackSnapshotActive: false,
      displayActiveTab: "agent",
      displayIsCollapsed: true,
      displayIsFullHeight: true,
      fillsColumn: false,
      toggleFullHeight: expect.any(Function),
      toggleCollapsed: expect.any(Function),
    });
  });

  it("shows the recorded layout during playback and still reports the live one", () => {
    const snapshot: RuntimeRecordingSnapshot = {
      mode: "single-file",
      status: "idle",
      activeTab: "agent",
      isCollapsed: true,
      isFullHeight: true,
    };
    replaying(snapshot);

    const { result } = renderLayout();

    expect(result.current.layout).toEqual({
      activeTab: "runner",
      isCollapsed: false,
      isFullHeight: false,
      recordedRuntimeSnapshot: snapshot,
      isPlaybackSnapshotActive: true,
      displayActiveTab: "agent",
      displayIsCollapsed: true,
      displayIsFullHeight: true,
      fillsColumn: false,
      toggleFullHeight: expect.any(Function),
      toggleCollapsed: expect.any(Function),
    });
  });

  it("opens the runner tab at normal height for a recording without a dock layout", () => {
    replaying({ mode: "single-file", status: "idle" });
    const { result } = renderLayout();

    act(() => {
      result.current.store.trigger.setActiveTab({ tab: "agent" });
      result.current.store.trigger.setIsCollapsed({ collapsed: true });
      result.current.store.trigger.setIsFullHeight({ fullHeight: true });
    });

    expect(result.current.layout).toMatchObject({
      isPlaybackSnapshotActive: true,
      displayActiveTab: "runner",
      displayIsCollapsed: false,
      displayIsFullHeight: false,
    });
  });

  it("shows the live layout while a take is being recorded", () => {
    metadata.current = {
      currentRecording: {
        runtimeSnapshot: { mode: "single-file", status: "idle", activeTab: "agent" },
      },
      isPlaying: true,
      isRecording: true,
      isReplayLoaded: false,
    };

    const { result } = renderLayout();

    expect(result.current.layout).toMatchObject({
      isPlaybackSnapshotActive: false,
      recordedRuntimeSnapshot: null,
      displayActiveTab: "runner",
    });
  });

  describe("fillsColumn", () => {
    function layoutWith(isFullHeight: boolean, isCollapsed: boolean) {
      const { result } = renderLayout();
      act(() => {
        result.current.store.trigger.setIsFullHeight({ fullHeight: isFullHeight });
        result.current.store.trigger.setIsCollapsed({ collapsed: isCollapsed });
      });
      return result.current.layout;
    }

    it("is false for a collapsed full-height dock, which shows only its header", () => {
      expect(layoutWith(true, true).fillsColumn).toBe(false);
    });

    it("is true for an open full-height dock", () => {
      expect(layoutWith(true, false).fillsColumn).toBe(true);
    });

    it("is false at normal height", () => {
      expect(layoutWith(false, false).fillsColumn).toBe(false);
      expect(layoutWith(false, true).fillsColumn).toBe(false);
    });

    it("follows the height and collapse on screen during playback", () => {
      replaying({
        mode: "single-file",
        status: "idle",
        isCollapsed: false,
        isFullHeight: true,
      });
      const { result } = renderLayout();

      expect(result.current.layout.isFullHeight).toBe(false);
      expect(result.current.layout.fillsColumn).toBe(true);
    });
  });

  it("flips the live collapse from the collapse toggle", () => {
    const { result } = renderLayout();

    act(() => result.current.layout.toggleCollapsed());
    expect(selectIsCollapsed(result.current.store.getSnapshot().context)).toBe(true);
    expect(result.current.layout.displayIsCollapsed).toBe(true);

    act(() => result.current.layout.toggleCollapsed());
    expect(selectIsCollapsed(result.current.store.getSnapshot().context)).toBe(false);
    expect(result.current.layout.displayIsCollapsed).toBe(false);
    expect(actions.handleViewerPanelViewChange).not.toHaveBeenCalled();
  });

  describe("the viewer's collapse choice", () => {
    const recorded: RuntimeRecordingSnapshot = {
      mode: "single-file",
      status: "idle",
      isCollapsed: false,
    };

    function renderReplay() {
      replaying(recorded);
      const rendered = renderLayout();
      // The machine shows the replayed frame through the store, as applyRuntimeSnapshot does.
      act(() => rendered.result.current.store.trigger.setPlaybackSnapshot({ snapshot: recorded }));
      return rendered;
    }

    it("collapses the replayed dock at once and asks the replay to keep it", () => {
      const { result } = renderReplay();
      expect(result.current.layout.displayIsCollapsed).toBe(false);

      act(() => result.current.layout.toggleCollapsed());

      expect(result.current.layout.displayIsCollapsed).toBe(true);
      expect(actions.handleViewerPanelViewChange).toHaveBeenCalledExactlyOnceWith("runtimeDock");
      // The recording's own frame is not changed, only the copy on screen.
      expect(recorded.isCollapsed).toBe(false);
    });

    it("preserves the recorded layout only until the learner takes over a teaching pause", () => {
      replaying({ ...recorded, isCollapsed: true });
      teaching.time = 5200;
      metadata.current = { ...metadata.current, isPlaying: false };
      const { result, rerender } = renderLayout();
      expect(result.current.layout.displayIsCollapsed).toBe(true);
      expect(result.current.layout.isPlaybackSnapshotActive).toBe(false);
      teaching.time = null;
      rerender();
      expect(result.current.layout.displayIsCollapsed).toBe(false);
    });

    it("keeps the dock collapsed when playback pauses, where the live dock shows", () => {
      const { result, rerender } = renderReplay();
      act(() => result.current.layout.toggleCollapsed());

      metadata.current = { ...metadata.current, isPlaying: false };
      rerender();

      expect(result.current.layout.isPlaybackSnapshotActive).toBe(false);
      expect(result.current.layout.displayIsCollapsed).toBe(true);
    });

    it("makes a press while paused the viewer's choice too", () => {
      replaying(recorded);
      metadata.current = { ...metadata.current, isPlaying: false };
      const { result } = renderLayout();

      act(() => result.current.layout.toggleCollapsed());

      expect(result.current.layout.displayIsCollapsed).toBe(true);
      expect(actions.handleViewerPanelViewChange).toHaveBeenCalledExactlyOnceWith("runtimeDock");
    });

    it("flips only the live collapse while a take is being recorded", () => {
      metadata.current = {
        currentRecording: null,
        isPlaying: false,
        isRecording: true,
        isReplayLoaded: false,
      };
      const { result } = renderLayout();

      act(() => result.current.layout.toggleCollapsed());

      expect(selectIsCollapsed(result.current.store.getSnapshot().context)).toBe(true);
      expect(actions.handleViewerPanelViewChange).not.toHaveBeenCalled();
    });
  });

  describe("the viewer's full-height choice", () => {
    const recorded = (isFullHeight: boolean): RuntimeRecordingSnapshot => ({
      mode: "single-file",
      status: "idle",
      activeTab: "runner",
      isFullHeight,
    });

    function paused() {
      metadata.current = { ...metadata.current, isPlaying: false };
    }

    it("follows the recording until the viewer touches the toggle", () => {
      replaying(recorded(false));
      const { result } = renderLayout();
      expect(result.current.layout.displayIsFullHeight).toBe(false);

      act(() => result.current.store.trigger.setPlaybackSnapshot({ snapshot: recorded(true) }));
      expect(result.current.layout.displayIsFullHeight).toBe(true);

      act(() => result.current.store.trigger.setPlaybackSnapshot({ snapshot: recorded(false) }));
      expect(result.current.layout.displayIsFullHeight).toBe(false);
    });

    it("shows the viewer's toggle at once and keeps it over the recording's later changes", () => {
      replaying(recorded(false));
      const { result } = renderLayout();

      act(() => result.current.layout.toggleFullHeight());
      expect(result.current.layout.displayIsFullHeight).toBe(true);

      act(() => result.current.store.trigger.setPlaybackSnapshot({ snapshot: recorded(false) }));
      expect(result.current.layout.displayIsFullHeight).toBe(true);

      act(() => result.current.layout.toggleFullHeight());
      act(() => result.current.store.trigger.setPlaybackSnapshot({ snapshot: recorded(true) }));
      expect(result.current.layout.displayIsFullHeight).toBe(false);
    });

    it("leaves the live height, which recordings capture, alone", () => {
      replaying(recorded(false));
      const { result } = renderLayout();

      act(() => result.current.layout.toggleFullHeight());

      const context = result.current.store.getSnapshot().context;
      expect(selectViewerFullHeight(context)).toBe(true);
      expect(selectIsFullHeight(context)).toBe(false);
      expect(result.current.layout.isFullHeight).toBe(false);
    });

    it("keeps the viewer's height on screen when playback pauses or ends, and on resume", () => {
      replaying(recorded(true));
      const { result, rerender } = renderLayout();
      act(() => result.current.layout.toggleFullHeight());
      expect(result.current.layout.displayIsFullHeight).toBe(false);

      // The live height is full here, so falling back to it would jump.
      act(() => result.current.store.trigger.setIsFullHeight({ fullHeight: true }));
      paused();
      rerender();
      expect(result.current.layout.isPlaybackSnapshotActive).toBe(false);
      expect(result.current.layout.displayIsFullHeight).toBe(false);

      // Toggling while paused keeps changing the viewer's choice, not the live value.
      act(() => result.current.layout.toggleFullHeight());
      expect(result.current.layout.displayIsFullHeight).toBe(true);
      act(() => result.current.layout.toggleFullHeight());
      expect(result.current.layout.displayIsFullHeight).toBe(false);
      expect(selectIsFullHeight(result.current.store.getSnapshot().context)).toBe(true);

      replaying(recorded(true));
      rerender();
      expect(result.current.layout.displayIsFullHeight).toBe(false);
    });

    it("makes a first press while paused the viewer's choice, which survives resuming", () => {
      replaying(recorded(true));
      const { result, rerender } = renderLayout();
      paused();
      rerender();
      expect(result.current.layout.displayIsFullHeight).toBe(false);

      act(() => result.current.layout.toggleFullHeight());

      const context = result.current.store.getSnapshot().context;
      expect(result.current.layout.displayIsFullHeight).toBe(true);
      expect(selectViewerFullHeight(context)).toBe(true);
      expect(selectIsFullHeight(context)).toBe(false);

      // The recording is at full height too; switch it off to show the viewer's choice wins.
      replaying(recorded(false));
      rerender();
      expect(result.current.layout.displayIsFullHeight).toBe(true);
    });

    it("flips the live height when no replay is loaded", () => {
      const { result } = renderLayout();

      act(() => result.current.layout.toggleFullHeight());

      const context = result.current.store.getSnapshot().context;
      expect(selectIsFullHeight(context)).toBe(true);
      expect(selectViewerFullHeight(context)).toBeNull();
      expect(result.current.layout.displayIsFullHeight).toBe(true);
    });

    it("follows the recording again once the choice ends", () => {
      replaying(recorded(false));
      const { result } = renderLayout();
      act(() => result.current.layout.toggleFullHeight());
      expect(result.current.layout.displayIsFullHeight).toBe(true);

      act(() => result.current.store.trigger.clearViewerFullHeight());

      expect(result.current.layout.displayIsFullHeight).toBe(false);
      act(() => result.current.store.trigger.setPlaybackSnapshot({ snapshot: recorded(true) }));
      expect(result.current.layout.displayIsFullHeight).toBe(true);
    });

    it("shows and toggles the live height while a take is being recorded", () => {
      const { result, rerender } = renderLayout();
      act(() => result.current.store.trigger.setViewerFullHeight({ fullHeight: true }));
      metadata.current = {
        currentRecording: null,
        isPlaying: false,
        isRecording: true,
        isReplayLoaded: false,
      };
      rerender();
      expect(result.current.layout.displayIsFullHeight).toBe(false);

      act(() => result.current.layout.toggleFullHeight());

      const context = result.current.store.getSnapshot().context;
      expect(selectIsFullHeight(context)).toBe(true);
      expect(selectViewerFullHeight(context)).toBe(true);
      expect(result.current.layout.displayIsFullHeight).toBe(true);

      act(() => result.current.layout.toggleFullHeight());
      expect(selectIsFullHeight(result.current.store.getSnapshot().context)).toBe(false);
      expect(result.current.layout.displayIsFullHeight).toBe(false);
    });
  });
});
