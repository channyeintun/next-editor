import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { useTimelineSyncedVideo } from "./useTimelineSyncedVideo";

const editor = vi.hoisted(() => {
  const timeline = { currentTime: 0, speed: 1 };
  const state = { playing: false, buffering: false };
  const listeners = new Set<() => void>();
  const actor = {
    getSnapshot: () => ({
      // `{ playback: "playing" }`, or the held substate `{ playback: { playing: "buffering" } }`.
      matches: (value: { playback: unknown }) =>
        typeof value.playback === "string" ? state.playing : state.playing && state.buffering,
      context: { timeline },
    }),
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return { unsubscribe: () => listeners.delete(listener) };
    },
  };
  return { timeline, state, listeners, actor };
});

vi.mock("../contexts/NextEditorActorContext", () => ({
  NextEditorActorContext: {
    useActorRef: () => editor.actor,
    useSelector: (selector: (snapshot: unknown) => unknown) => selector(editor.actor.getSnapshot()),
  },
}));

function fakeVideo() {
  const handlers = new Map<string, () => void>();
  return {
    srcObject: {} as MediaStream | null,
    currentTime: 0,
    playbackRate: 1,
    pause: vi.fn<() => void>(),
    play: vi.fn<() => Promise<void>>(() => Promise.resolve()),
    addEventListener: (type: string, handler: () => void) => handlers.set(type, handler),
    removeEventListener: (type: string) => handlers.delete(type),
    handlers,
  };
}

const syncVideo = (
  video: ReturnType<typeof fakeVideo>,
  options: Partial<Parameters<typeof useTimelineSyncedVideo>[2]> = {},
) =>
  renderHook(() =>
    useTimelineSyncedVideo({ current: video as unknown as HTMLVideoElement }, "blob:camera", {
      startMs: 0,
      ...options,
    }),
  );

let frames: FrameRequestCallback[] = [];

beforeEach(() => {
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.push(callback);
    return frames.length;
  });
  vi.stubGlobal("cancelAnimationFrame", vi.fn<(id: number) => void>());
});

afterEach(() => {
  vi.unstubAllGlobals();
  editor.listeners.clear();
  editor.timeline.currentTime = 0;
  editor.timeline.speed = 1;
  editor.state.playing = false;
  editor.state.buffering = false;
});

const runNextFrame = () => {
  const frame = frames.shift();
  frame?.(0);
};

describe("useTimelineSyncedVideo", () => {
  it("seeks precisely within an edited screen clip, including when metadata arrives late", () => {
    editor.timeline.currentTime = 600_100;
    editor.timeline.speed = 1.5;
    const video = fakeVideo();
    const { unmount } = syncVideo(video, {
      startMs: 600_000,
      offsetMs: 3000,
      rate: 0.5,
      preciseSeek: true,
    });
    expect(video.playbackRate).toBe(0.75);
    expect(video.currentTime).toBeCloseTo(3.05);
    video.currentTime = 0;
    video.handlers.get("loadedmetadata")?.();
    expect(video.currentTime).toBeCloseTo(3.05);
    editor.timeline.currentTime += 100;
    act(() => editor.listeners.forEach((listener) => listener()));
    expect(video.currentTime).toBeCloseTo(3.1);
    unmount();
    expect(video.handlers.has("loadedmetadata")).toBe(false);
  });

  it("holds the paused frame on the timeline, following seeks", () => {
    editor.timeline.currentTime = 10_000;
    editor.timeline.speed = 1.5;
    const video = fakeVideo();
    const { unmount } = syncVideo(video, { startMs: 1_000 });

    // The camera started a second after the recording.
    expect(video.srcObject).toBeNull();
    expect(video.pause).toHaveBeenCalled();
    expect(video.playbackRate).toBe(1.5);
    expect(video.currentTime).toBe(9);

    // Within the drift allowance, the frame stays put.
    editor.timeline.currentTime = 10_100;
    act(() => editor.listeners.forEach((listener) => listener()));
    expect(video.currentTime).toBe(9);

    editor.timeline.currentTime = 20_000;
    act(() => editor.listeners.forEach((listener) => listener()));
    expect(video.currentTime).toBe(19);

    unmount();
    expect(editor.listeners.size).toBe(0);
  });

  it("steps over what a retake cut from the camera", () => {
    editor.timeline.currentTime = 10_000;
    const video = fakeVideo();
    syncVideo(video, { cuts: [{ start: 2_000, end: 5_000 }] });

    expect(video.currentTime).toBe(13);
  });

  it("plays along with the timeline, and re-anchors once frames flow", () => {
    editor.state.playing = true;
    editor.timeline.currentTime = 4_000;
    const video = fakeVideo();
    const { unmount } = syncVideo(video);

    expect(video.play).toHaveBeenCalled();
    expect(video.currentTime).toBe(4);

    editor.timeline.currentTime = 4_200;
    runNextFrame();
    expect(video.currentTime).toBe(4);
    editor.timeline.currentTime = 5_000;
    runNextFrame();
    expect(video.currentTime).toBe(5);

    // The first frame lands late; the `playing` event pulls the video onto the timeline.
    editor.timeline.currentTime = 5_100;
    video.handlers.get("playing")?.();
    expect(video.currentTime).toBeCloseTo(5.1);

    unmount();
    expect(video.handlers.has("playing")).toBe(false);
    expect(cancelAnimationFrame).toHaveBeenCalled();
  });

  // A slow connection: the timeline stops until the narration has sound. A camera that ran
  // on was pulled back to the held frame every quarter second.
  it("waits with a timeline that is held for the narration", () => {
    editor.state.playing = true;
    const video = fakeVideo();
    const { unmount } = syncVideo(video);
    expect(video.play).toHaveBeenCalledTimes(1);

    runNextFrame();
    expect(video.pause).not.toHaveBeenCalled();

    editor.state.buffering = true;
    runNextFrame();
    runNextFrame();
    expect(video.pause).toHaveBeenCalledTimes(1);

    editor.state.buffering = false;
    runNextFrame();
    expect(video.play).toHaveBeenCalledTimes(2);

    unmount();
  });
});
