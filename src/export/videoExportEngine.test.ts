import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import {
  createLessonVideoRecorder,
  tryCropDisplayStream,
  type LessonVideoExportResult,
} from "./videoExportEngine";

function createFakeTrack(kind: "video" | "audio", extra?: Record<string, unknown>) {
  const listeners = new Map<string, Set<() => void>>();
  return {
    kind,
    stop: vi.fn<() => void>(),
    addEventListener: vi.fn<(type: string, cb: () => void) => void>((type, cb) => {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(cb);
    }),
    removeEventListener: vi.fn<(type: string, cb: () => void) => void>((type, cb) => {
      listeners.get(type)?.delete(cb);
    }),
    emitEnded() {
      listeners.get("ended")?.forEach((cb) => cb());
    },
    ...extra,
  };
}

function createFakeStream(tracks: ReturnType<typeof createFakeTrack>[]) {
  return {
    getTracks: () => tracks,
    getVideoTracks: () => tracks.filter((t) => t.kind === "video"),
    getAudioTracks: () => tracks.filter((t) => t.kind === "audio"),
  } as unknown as MediaStream;
}

class FakeMediaRecorder {
  static isTypeSupported = vi.fn<(mime: string) => boolean>(() => true);
  static instances: FakeMediaRecorder[] = [];

  stream: MediaStream;
  options: MediaRecorderOptions;
  state: RecordingState = "inactive";
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstart: (() => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: ((event: Event) => void) | null = null;

  constructor(stream: MediaStream, options: MediaRecorderOptions) {
    this.stream = stream;
    this.options = options;
    FakeMediaRecorder.instances.push(this);
  }

  start() {
    this.state = "recording";
    this.onstart?.();
    this.ondataavailable?.({ data: new Blob(["video-bytes"], { type: this.options.mimeType }) });
  }

  stop() {
    if (this.state === "inactive") return;
    this.state = "inactive";
    this.onstop?.();
  }
}

describe("tryCropDisplayStream", () => {
  const originalCropTarget = (window as Window & { CropTarget?: unknown }).CropTarget;

  afterEach(() => {
    (window as Window & { CropTarget?: unknown }).CropTarget = originalCropTarget;
  });

  it("crops the video track when CropTarget and cropTo are available", async () => {
    const token = { id: "crop-token" };
    (window as Window & { CropTarget?: unknown }).CropTarget = {
      fromElement: vi.fn<() => Promise<unknown>>(async () => token),
    };
    const cropTo = vi.fn<(target: unknown) => Promise<void>>(async () => {});
    const videoTrack = createFakeTrack("video", { cropTo });
    const stream = createFakeStream([videoTrack]);
    const el = document.createElement("div");

    const cropped = await tryCropDisplayStream(stream, el);

    expect(cropped).toBe(true);
    expect(cropTo).toHaveBeenCalledWith(token);
  });

  it("returns false gracefully when cropTo rejects (e.g. user picked a window)", async () => {
    (window as Window & { CropTarget?: unknown }).CropTarget = {
      fromElement: vi.fn<() => Promise<unknown>>(async () => ({})),
    };
    const cropTo = vi.fn<(target: unknown) => Promise<void>>(async () => {
      throw new Error("NotAllowedError");
    });
    const videoTrack = createFakeTrack("video", { cropTo });
    const stream = createFakeStream([videoTrack]);

    const cropped = await tryCropDisplayStream(stream, document.createElement("div"));

    expect(cropped).toBe(false);
  });
});

describe("createLessonVideoRecorder", () => {
  const originalMediaRecorder = globalThis.MediaRecorder;
  const originalMediaStream = globalThis.MediaStream;

  beforeEach(() => {
    FakeMediaRecorder.instances = [];
    FakeMediaRecorder.isTypeSupported.mockReturnValue(true);
    globalThis.MediaRecorder = FakeMediaRecorder as unknown as typeof MediaRecorder;
    globalThis.MediaStream = function FakeMediaStream(tracks: MediaStreamTrack[] = []) {
      return createFakeStream(tracks as unknown as ReturnType<typeof createFakeTrack>[]);
    } as unknown as typeof MediaStream;
  });

  afterEach(() => {
    globalThis.MediaRecorder = originalMediaRecorder;
    globalThis.MediaStream = originalMediaStream;
  });

  it("records tab audio directly when displayStream includes an audio track", async () => {
    const videoTrack = createFakeTrack("video");
    const audioTrack = createFakeTrack("audio");
    const stream = createFakeStream([videoTrack, audioTrack]);

    const recorder = createLessonVideoRecorder({
      displayStream: stream,
      includeAudio: true,
    });

    const info = await recorder.prepare();
    expect(info.hasAudio).toBe(true);
    expect(info.audioSource).toBe("tab");

    recorder.start();
    const result = await recorder.stop();

    expect(result.hasAudio).toBe(true);
    expect(result.blob.size).toBeGreaterThan(0);
    expect(videoTrack.stop).toHaveBeenCalled();
    expect(audioTrack.stop).toHaveBeenCalled();
  });

  it("muxes the preloaded narration blob via Web Audio when tab capture has no audio track", async () => {
    const videoTrack = createFakeTrack("video");
    const stream = createFakeStream([videoTrack]);
    const fallbackAudioTrack = createFakeTrack("audio");
    const bufferSourceStart = vi.fn<(when?: number) => void>();
    const bufferSourceStop = vi.fn<() => void>();
    const bufferSourceConnect = vi.fn<(dest: unknown) => void>();
    const close = vi.fn<() => Promise<void>>(async () => {});

    class FakeAudioContext {
      state: AudioContextState = "running";
      currentTime = 1.5;
      resume = vi.fn<() => Promise<void>>(async () => {});
      close = close;
      decodeAudioData = vi.fn<() => Promise<AudioBuffer>>(
        async () => ({ duration: 10 }) as AudioBuffer,
      );
      createMediaStreamDestination = vi.fn<() => { stream: MediaStream }>(() => ({
        stream: createFakeStream([fallbackAudioTrack]),
      }));
      createBufferSource = vi.fn<() => unknown>(() => ({
        buffer: null,
        connect: bufferSourceConnect,
        disconnect: vi.fn<() => void>(),
        start: bufferSourceStart,
        stop: bufferSourceStop,
      }));
    }

    const narrationBlob = new Blob(["audio-data"], { type: "audio/ogg" });
    const recorder = createLessonVideoRecorder({
      displayStream: stream,
      includeAudio: true,
      narrationBlob,
      narrationStartOffsetMs: 500,
      audioContextCtor: FakeAudioContext as unknown as typeof AudioContext,
    });

    const info = await recorder.prepare();
    expect(info.hasAudio).toBe(true);
    expect(info.audioSource).toBe("narration-fallback");

    recorder.start();
    expect(bufferSourceStart).toHaveBeenCalledWith(2.0);

    const result = await recorder.stop();
    expect(result.hasAudio).toBe(true);
    expect(bufferSourceStop).toHaveBeenCalled();
    expect(close).toHaveBeenCalled();
  });

  it("produces a silent video when includeAudio is false", async () => {
    const videoTrack = createFakeTrack("video");
    const audioTrack = createFakeTrack("audio");
    const stream = createFakeStream([videoTrack, audioTrack]);

    const recorder = createLessonVideoRecorder({
      displayStream: stream,
      includeAudio: false,
      narrationBlob: new Blob(["audio"], { type: "audio/ogg" }),
    });

    const info = await recorder.prepare();
    expect(info.hasAudio).toBe(false);
    expect(info.audioSource).toBe("none");

    recorder.start();
    const result = await recorder.stop();
    expect(result.hasAudio).toBe(false);
  });

  it("reports partial video via onUnexpectedStop if the user clicks Stop sharing", async () => {
    const videoTrack = createFakeTrack("video");
    const stream = createFakeStream([videoTrack]);
    const partials: Array<LessonVideoExportResult | null> = [];

    const recorder = createLessonVideoRecorder({
      displayStream: stream,
      includeAudio: false,
      onUnexpectedStop: (partial) => partials.push(partial),
    });

    await recorder.prepare();
    recorder.start();
    videoTrack.emitEnded();

    await vi.waitFor(() => {
      expect(partials).toHaveLength(1);
    });
    expect(partials[0]?.blob.size).toBeGreaterThan(0);
  });

  it("discards chunks and releases tracks on cancel", async () => {
    const videoTrack = createFakeTrack("video");
    const stream = createFakeStream([videoTrack]);
    const onUnexpectedStop = vi.fn<(partial: LessonVideoExportResult | null) => void>();

    const recorder = createLessonVideoRecorder({
      displayStream: stream,
      includeAudio: false,
      onUnexpectedStop,
    });

    await recorder.prepare();
    recorder.start();
    recorder.cancel();

    expect(videoTrack.stop).toHaveBeenCalled();
    expect(onUnexpectedStop).not.toHaveBeenCalled();
  });
});
