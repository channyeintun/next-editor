import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { StudioNarrationProvider } from "./narrationLanguage";
import type { NarratorVoicePanelProps, NarratorVoiceTask } from "./NarratorVoicePanel";
import type { SavedCustomVoice } from "./tts/customVoices";

const library = vi.hoisted(() => ({
  voices: [] as SavedCustomVoice[],
  synthesizePocket: vi.fn<() => Promise<Uint8Array>>(),
  synthesizeHoward:
    vi.fn<(reference: unknown, speechText: string, seed: number) => Promise<Uint8Array>>(),
  synthesizeLocalVoxCpm2:
    vi.fn<(profile: unknown, speechText: string, seed: number) => Promise<Uint8Array>>(),
  saveVoice:
    vi.fn<
      (name: string, samples: Float32Array, transcript?: string) => Promise<SavedCustomVoice>
    >(),
  updateTranscript: vi.fn<(id: string, transcript: string) => Promise<SavedCustomVoice>>(),
  transcribeTiny: vi.fn<typeof import("../speech/tinyasr/client").transcribeWithTinyAsr>(),
  transcribeRaj: vi.fn<(url: string, pcm16: Int16Array, sampleRate: number) => Promise<string>>(),
  deleteVoice: vi.fn<(id: string) => Promise<void>>(),
}));

vi.mock("./tts/pocketSynth", () => ({ synthesizePocketWav: library.synthesizePocket }));
vi.mock("./tts/modalVoxCpm2Synth", () => ({
  synthesizeModalVoxCpm2Wav: () => Promise.reject(new Error("unused")),
}));
vi.mock("./tts/voxcpm2/localSynth", () => ({
  synthesizeLocalVoxCpm2Wav: library.synthesizeLocalVoxCpm2,
}));
vi.mock("./tts/howardSynth", () => ({ synthesizeHowardWav: library.synthesizeHoward }));
vi.mock("../speech/tinyasr/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../speech/tinyasr/client")>()),
  transcribeWithTinyAsr: library.transcribeTiny,
}));
vi.mock("./tts/raj/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./tts/raj/server")>()),
  transcribeWithRaj: library.transcribeRaj,
}));
vi.mock("./tts/customVoices", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./tts/customVoices")>()),
  listCustomVoices: () => Promise.resolve(library.voices),
  deleteCustomVoice: library.deleteVoice,
  prepareVoiceSample: () => Promise.resolve(new Float32Array(24_000 * 6)),
  saveCustomVoice: library.saveVoice,
  updateCustomVoiceTranscript: library.updateTranscript,
}));

const { default: NarratorVoicePanel } = await import("./NarratorVoicePanel");

const VOICE_CHOICE_KEY = "next-editor:studio:voice-choice";

const narrator: SavedCustomVoice = {
  id: "voice-1",
  name: "Narrator",
  createdAtIso: "2026-01-01T00:00:00.000Z",
  sampleRate: 24_000,
  samples: new Float32Array(24_000 * 6),
  sampleSha256: "narrator-sha",
};

const onSelectedVoiceChange = vi.fn<NarratorVoicePanelProps["onSelectedVoiceChange"]>();
const onTaskChange = vi.fn<NarratorVoicePanelProps["onTaskChange"]>();
const onError = vi.fn<NarratorVoicePanelProps["onError"]>();

function renderPanel(provider: StudioNarrationProvider = "pocket") {
  return render(
    <NarratorVoicePanel
      provider={provider}
      disabled={false}
      onSelectedVoiceChange={onSelectedVoiceChange}
      onTaskChange={onTaskChange}
      onError={onError}
    />,
  );
}

function lastTask(): NarratorVoiceTask | undefined {
  return onTaskChange.mock.calls.at(-1)?.[0];
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  library.voices = [narrator];
  library.deleteVoice.mockResolvedValue(undefined);
  localStorage.setItem(VOICE_CHOICE_KEY, narrator.id);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("NarratorVoicePanel reporting", () => {
  it("reports the stored voice once the library has been read, never the empty pre-load list", async () => {
    renderPanel();
    expect(onSelectedVoiceChange).not.toHaveBeenCalled();

    await waitFor(() => expect(onSelectedVoiceChange).toHaveBeenCalledWith(narrator));
    expect(onSelectedVoiceChange).toHaveBeenCalledTimes(1);
  });

  it("reports the script default when no saved voice is chosen", async () => {
    localStorage.removeItem(VOICE_CHOICE_KEY);
    renderPanel();

    await waitFor(() => expect(onSelectedVoiceChange).toHaveBeenCalledWith(null));
  });

  it("reports a running voice task and its end", async () => {
    let finishPreview: (wav: Uint8Array) => void = () => {};
    library.synthesizePocket.mockReturnValue(
      new Promise((resolve) => {
        finishPreview = resolve;
      }),
    );
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    renderPanel();
    expect(lastTask()).toEqual({ busy: null, recording: false });

    fireEvent.click(await screen.findByRole("button", { name: "Preview" }));
    await waitFor(() =>
      expect(lastTask()).toEqual({
        busy: 'Synthesizing a preview with "Narrator"…',
        recording: false,
      }),
    );

    finishPreview(new Uint8Array(44));
    await waitFor(() => expect(lastTask()).toEqual({ busy: null, recording: false }));
    expect(onError).not.toHaveBeenCalled();
  });

  it("sends a failed voice task to onError", async () => {
    library.synthesizePocket.mockRejectedValue(new Error("Pocket-TTS failed to load"));
    renderPanel();

    fireEvent.click(await screen.findByRole("button", { name: "Preview" }));

    await waitFor(() => expect(onError).toHaveBeenCalledWith("Pocket-TTS failed to load"));
    // The task ends in a later render than the one that reports the error.
    await waitFor(() => expect(lastTask()).toEqual({ busy: null, recording: false }));
  });
});

describe("NarratorVoicePanel status region", () => {
  it("is mounted empty and announces a voice task", async () => {
    library.synthesizePocket.mockReturnValue(new Promise(() => {}));
    renderPanel();
    const region = screen.getByRole("status");
    expect(region).toBeEmptyDOMElement();

    fireEvent.click(await screen.findByRole("button", { name: "Preview" }));

    const notice = await screen.findByText('Synthesizing a preview with "Narrator"…');
    expect(notice.closest('[role="status"]')).toBe(region);
  });

  it("stays mounted, alone, while AthanLab supplies the voice", async () => {
    renderPanel("athanlab");

    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    expect(screen.queryByRole("combobox", { name: "Narrator voice" })).toBeNull();
    // The library still loads, so switching back finds the same selection.
    await waitFor(() => expect(onSelectedVoiceChange).toHaveBeenCalledWith(narrator));
  });
});

describe("NarratorVoicePanel with Howard", () => {
  it("asks for a reference, and previews it on the Howard server", async () => {
    library.synthesizeHoward.mockResolvedValue(new Uint8Array(44));
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    renderPanel("howard");

    expect(await screen.findByRole("option", { name: "voice: Narrator (reference)" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "voice: reference required" })).toBeTruthy();
    expect(screen.getByText(/3–20s narrator reference is required/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Preview" }));

    await waitFor(() => expect(library.synthesizeHoward).toHaveBeenCalledOnce());
    expect(library.synthesizeHoward.mock.calls[0][0]).toEqual({
      referenceVoiceId: narrator.id,
      referenceVoiceSha256: narrator.sampleSha256,
    });
    expect(onError).not.toHaveBeenCalled();
  });

  it("holds Preview for a reference under three seconds", async () => {
    library.voices = [{ ...narrator, samples: new Float32Array(24_000 * 2) }];
    renderPanel("howard");

    const preview = await screen.findByRole<HTMLButtonElement>("button", { name: "Preview" });
    expect(preview.disabled).toBe(true);
  });
});

describe("NarratorVoicePanel with VoxCPM2", () => {
  it("edits and saves a reference transcript for Ultimate Cloning", async () => {
    const updated: SavedCustomVoice = {
      ...narrator,
      transcript: "မင်္ဂလာပါ။",
      transcriptSha256: "transcript-sha",
    };
    library.updateTranscript.mockImplementation(async () => {
      library.voices = [updated];
      return updated;
    });
    renderPanel("voxcpm2");

    const textarea = await screen.findByLabelText("Reference transcript (Ultimate Cloning)");
    fireEvent.change(textarea, { target: { value: "မင်္ဂလာပါ။" } });
    fireEvent.click(screen.getByRole("button", { name: "Save transcript" }));

    await waitFor(() =>
      expect(library.updateTranscript).toHaveBeenCalledWith(narrator.id, "မင်္ဂလာပါ။"),
    );
    await waitFor(() => expect(onSelectedVoiceChange).toHaveBeenLastCalledWith(updated));
    expect(onError).not.toHaveBeenCalled();
  });

  it("defaults to TinyASR and saves joined words without contacting Raj", async () => {
    library.transcribeTiny.mockResolvedValue({
      language: "my",
      words: [
        { start: 0, end: 1, text: "ဒီနေ့" },
        { start: 1, end: 2, text: "ပါ။", join: true },
      ],
    });
    library.updateTranscript.mockResolvedValue({ ...narrator, transcript: "ဒီနေ့ပါ။" });
    renderPanel("voxcpm2");
    fireEvent.click(await screen.findByRole("button", { name: "Transcribe with TinyASR" }));
    await waitFor(() =>
      expect(library.updateTranscript).toHaveBeenCalledWith(narrator.id, "ဒီနေ့ပါ။"),
    );
    expect(library.transcribeTiny.mock.calls[0][0]).toHaveLength(16000 * 6);
    expect(library.transcribeRaj).not.toHaveBeenCalled();
  });

  it("auto-transcribes the selected reference voice with local Raj 0.6B", async () => {
    const transcribed: SavedCustomVoice = {
      ...narrator,
      transcript: "ဒီနေ့ သင်ခန်းစာ",
      transcriptSha256: "raj-sha",
    };
    library.transcribeRaj.mockResolvedValue("ဒီနေ့ သင်ခန်းစာ");
    library.updateTranscript.mockImplementation(async () => {
      library.voices = [transcribed];
      return transcribed;
    });
    renderPanel("voxcpm2-local");

    fireEvent.change(await screen.findByLabelText("Reference transcription"), {
      target: { value: "raj" },
    });
    fireEvent.click(await screen.findByRole("button", { name: "Transcribe with Raj" }));

    await waitFor(() => expect(library.transcribeRaj).toHaveBeenCalledOnce());
    expect(library.updateTranscript).toHaveBeenCalledWith(narrator.id, "ဒီနေ့ သင်ခန်းစာ");
    await waitFor(() => expect(onSelectedVoiceChange).toHaveBeenLastCalledWith(transcribed));
  });

  it("previews a reference voice on the local VoxCPM2 server", async () => {
    library.synthesizeLocalVoxCpm2.mockResolvedValue(new Uint8Array(44));
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    renderPanel("voxcpm2-local");

    fireEvent.click(await screen.findByRole("button", { name: "Preview" }));

    await waitFor(() => expect(library.synthesizeLocalVoxCpm2).toHaveBeenCalledOnce());
    expect(onError).not.toHaveBeenCalled();
  });
});

describe("NarratorVoicePanel voice focus", () => {
  it("names the voice delete button by its action and hides the glyph", async () => {
    renderPanel();

    const remove = await screen.findByRole("button", { name: "Delete voice" });
    expect(remove).toHaveTextContent("");
    expect(remove.querySelector(".lucide-trash")).toHaveAttribute("aria-hidden", "true");
  });

  it("keeps focus on the voice select after deleting the selected voice", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    renderPanel();
    const remove = await screen.findByRole("button", { name: "Delete voice" });

    library.voices = [];
    remove.focus();
    fireEvent.click(remove);

    // Focus moves before the delete commits, and the selection is reported from an effect
    // after it: wait for all three, or a check between them sees the voice still selected.
    await waitFor(() => {
      expect(screen.getByRole("combobox", { name: "Narrator voice" })).toHaveFocus();
      expect(screen.queryByRole("button", { name: "Delete voice" })).toBeNull();
      expect(onSelectedVoiceChange).toHaveBeenLastCalledWith(null);
    });
  });

  it("sends a failed delete to onError and keeps the voice listed", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    library.deleteVoice.mockRejectedValueOnce(new Error("The storage quota was exceeded"));
    renderPanel();

    fireEvent.click(await screen.findByRole("button", { name: "Delete voice" }));

    await waitFor(() => expect(onError).toHaveBeenCalledWith("The storage quota was exceeded"));
    expect(library.deleteVoice).toHaveBeenCalledWith(narrator.id);
    expect(screen.getByRole("option", { name: "voice: Narrator (cloned)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete voice" })).toBeInTheDocument();
  });
});

/** A MediaRecorder double: start records, stop ends the take and fires onstop. */
class FakeMediaRecorder {
  static instances: FakeMediaRecorder[] = [];
  state: RecordingState = "inactive";
  mimeType = "audio/webm";
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  stop = vi.fn<() => void>(() => {
    this.state = "inactive";
    this.onstop?.();
  });

  constructor() {
    FakeMediaRecorder.instances.push(this);
  }

  start() {
    this.state = "recording";
  }
}

describe("NarratorVoicePanel recording", () => {
  const track = { stop: vi.fn<() => void>() };
  let ownMediaDevices: PropertyDescriptor | undefined;

  beforeEach(() => {
    library.voices = [];
    localStorage.clear();
    library.saveVoice.mockResolvedValue(narrator);
    FakeMediaRecorder.instances = [];
    vi.stubGlobal("MediaRecorder", FakeMediaRecorder);
    ownMediaDevices = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: () => Promise.resolve({ getTracks: () => [track] } as unknown as MediaStream),
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (ownMediaDevices) Object.defineProperty(navigator, "mediaDevices", ownMediaDevices);
    else delete (navigator as { mediaDevices?: MediaDevices }).mediaDevices;
  });

  it("toggles Record and Stop, and saves the take on Stop", async () => {
    renderPanel();

    fireEvent.click(screen.getByRole("button", { name: "Record" }));
    await screen.findByRole("button", { name: "Stop" });
    expect(
      screen.getByText(/Recording… speak naturally/).closest('[role="status"]'),
    ).not.toBeNull();
    // Reported from a passive effect, which can run after Stop is on screen.
    await waitFor(() => expect(lastTask()).toEqual({ busy: null, recording: true }));

    // What the library holds once the take is saved.
    library.voices = [narrator];
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));

    expect(FakeMediaRecorder.instances[0]?.stop).toHaveBeenCalledTimes(1);
    expect(track.stop).toHaveBeenCalled();
    await waitFor(() =>
      expect(library.saveVoice).toHaveBeenCalledWith("My voice", expect.any(Float32Array)),
    );
    expect(await screen.findByRole("button", { name: "Record" })).toBeInTheDocument();
    await waitFor(() => expect(onSelectedVoiceChange).toHaveBeenLastCalledWith(narrator));
  });

  it("stops at the sample cap on its own and saves the take", async () => {
    const setTimeoutSpy = vi.spyOn(window, "setTimeout");
    renderPanel();

    fireEvent.click(screen.getByRole("button", { name: "Record" }));
    await screen.findByRole("button", { name: "Stop" });
    const autoStop = setTimeoutSpy.mock.calls.find(([, delay]) => delay === 20_000)?.[0];
    if (typeof autoStop !== "function") throw new Error("No 20 s auto-stop scheduled");
    autoStop();

    expect(FakeMediaRecorder.instances[0]?.stop).toHaveBeenCalledTimes(1);
    expect(track.stop).toHaveBeenCalled();
    await waitFor(() =>
      expect(library.saveVoice).toHaveBeenCalledWith("My voice", expect.any(Float32Array)),
    );
    expect(await screen.findByRole("button", { name: "Record" })).toBeInTheDocument();
  });

  it("starts one take when Record is clicked again before the microphone opens", async () => {
    let grantMicrophone: (stream: MediaStream) => void = () => {};
    const getUserMedia = vi.fn<MediaDevices["getUserMedia"]>(
      () =>
        new Promise((resolve) => {
          grantMicrophone = resolve;
        }),
    );
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });
    renderPanel();

    // A double click, or a click while the permission prompt is still open.
    const record = screen.getByRole("button", { name: "Record" });
    fireEvent.click(record);
    fireEvent.click(record);
    grantMicrophone({ getTracks: () => [track] } as unknown as MediaStream);
    await screen.findByRole("button", { name: "Stop" });

    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(FakeMediaRecorder.instances).toHaveLength(1);
  });

  it("lets Record start a take again after the microphone was refused", async () => {
    const getUserMedia = vi
      .fn<MediaDevices["getUserMedia"]>()
      .mockRejectedValueOnce(new Error("Permission denied"))
      .mockResolvedValueOnce({ getTracks: () => [track] } as unknown as MediaStream);
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });
    renderPanel();

    fireEvent.click(screen.getByRole("button", { name: "Record" }));
    await waitFor(() => expect(onError).toHaveBeenCalledWith("Permission denied"));

    fireEvent.click(screen.getByRole("button", { name: "Record" }));
    await screen.findByRole("button", { name: "Stop" });
    expect(getUserMedia).toHaveBeenCalledTimes(2);
    expect(FakeMediaRecorder.instances).toHaveLength(1);
  });

  it("stops the microphone and discards the take when the console unmounts mid-take", async () => {
    const { unmount } = renderPanel();

    fireEvent.click(screen.getByRole("button", { name: "Record" }));
    await screen.findByRole("button", { name: "Stop" });
    const recorder = FakeMediaRecorder.instances[0];
    unmount();

    expect(recorder?.stop).toHaveBeenCalledTimes(1);
    expect(track.stop).toHaveBeenCalled();
    await new Promise((resolve) => window.setTimeout(resolve, 20));
    expect(library.saveVoice).not.toHaveBeenCalled();
  });
});
