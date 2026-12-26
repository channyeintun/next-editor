import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { createActor, waitFor } from "xstate";
import { editorMachine } from "./editorMachine";
import { createRecording } from "./testing/takeFixtures";

describe("recording load cancellation", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("skips decoding a discarded take whose bytes were still being read", async () => {
    const decode = vi.fn<OfflineAudioContext["decodeAudioData"]>();
    vi.stubGlobal(
      "OfflineAudioContext",
      class {
        decodeAudioData = decode;
      },
    );
    let finish!: (bytes: ArrayBuffer) => void;
    const bytes = new Promise<ArrayBuffer>((resolve) => {
      finish = resolve;
    });
    const blob = new Blob(["take"]);
    const read = vi.spyOn(blob, "arrayBuffer").mockReturnValue(bytes);
    const onError = vi.fn<(error: Error) => void>();
    const actor = createActor(editorMachine, {
      input: { editorRef: { current: null }, onError },
    }).start();

    actor.send({ type: "LOAD_RECORDING", recording: createRecording(blob) });
    expect(read).toHaveBeenCalledOnce();
    actor.send({ type: "UNLOAD" });
    finish(new ArrayBuffer(4));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(decode).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
    expect(actor.getSnapshot().value).toBe("idle");
    actor.stop();
  });

  it("releases the fallback metadata URL and timer immediately when another import wins", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    vi.stubGlobal(
      "OfflineAudioContext",
      class {
        decodeAudioData() {
          throw new Error("unsupported format");
        }
      },
    );
    let started!: () => void;
    const loading = new Promise<void>((resolve) => {
      started = resolve;
    });
    vi.stubGlobal(
      "Audio",
      class extends EventTarget {
        load() {
          started();
        }
      },
    );
    const revoke = vi.spyOn(URL, "revokeObjectURL");
    const onError = vi.fn<(error: Error) => void>();
    const actor = createActor(editorMachine, {
      input: { editorRef: { current: null }, onError },
    }).start();
    actor.send({ type: "LOAD_RECORDING", recording: createRecording(new Blob(["take"])) });
    await loading;
    expect(vi.getTimerCount()).toBe(1);
    actor.send({ type: "LOAD_RECORDING", recording: { ...createRecording(), id: "replacement" } });
    expect(revoke).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
    await waitFor(actor, (s) => s.matches({ playback: "ready" }));
    expect(actor.getSnapshot().context.recording?.id).toBe("replacement");
    expect(onError).not.toHaveBeenCalled();
    actor.stop();
  });
});
