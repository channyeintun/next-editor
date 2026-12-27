import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { SpeechProgress } from "../transcription";
import { tinyAsrLanguage } from "./languages";
import { createTinyAsrRecognizer } from "./recognizer";

type Runtime = Awaited<ReturnType<typeof import("./runtime").createTinyAsrRuntime>>;

const mock = vi.hoisted(() => ({
  asset: vi.fn<typeof import("./assets").loadTinyAsrAsset>(
    async (_name: string, progress: (value: number) => void) => {
      progress(1);
      return new ArrayBuffer(1);
    },
  ),
  detectLanguage: vi.fn<() => string | null>(),
  recognize: vi.fn<ReturnType<Runtime["loadModel"]>>(() => [{ start: 0, end: 1, text: "Hello" }]),
  loadModel: vi.fn<Runtime["loadModel"]>(),
}));
vi.mock("./assets", () => ({ loadTinyAsrAsset: mock.asset }));
vi.mock("./runtime", () => ({
  createTinyAsrRuntime: async () => mock,
}));

beforeEach(() => {
  vi.clearAllMocks();
  mock.loadModel.mockReturnValue(mock.recognize);
});

describe("TinyASR pack selection", () => {
  it.each([
    ["en-US", "en-ru-uk", "en"],
    ["my_MM", "my", "my"],
    ["pt-BR", "en-es-it-pt", "pt"],
    ["km", "en-km", "km"],
    ["zh-TW", "zh", "zh-Hant"],
    ["zh", "zh", "zh-Hans"],
    ["ku-Sorani", "ku", "ku-Sorani"],
    ["uz", "uz", "uz-Latn"],
    ["nn", "nl-sv-no-da-is-af", "no-Nynorsk"],
  ])("maps %s to the correct runtime code", (locale, pack, code) => {
    expect(tinyAsrLanguage(locale)).toMatchObject({ pack, code });
  });

  it("rejects unsupported verification locales before downloading", async () => {
    await expect(createTinyAsrRecognizer().preload("sw")).rejects.toThrow(/TinyASR.*sw/);
    expect(mock.asset).not.toHaveBeenCalled();
  });

  it("detects the spoken language, downloads just that pack, and passes lesson context", async () => {
    const report = vi.fn<(event: SpeechProgress) => void>();
    mock.detectLanguage.mockReturnValue("en");
    const samples = new Float32Array(16000);
    const result = await createTinyAsrRecognizer().transcribe({ samples, prompt: "React" }, report);
    expect(result.language).toBe("en");
    expect(mock.asset.mock.calls.map(([name]) => name)).toEqual([
      "wasm",
      "silero_vad.onnx",
      "tinylid.bin",
      "en-ru-uk",
    ]);
    expect(mock.recognize).toHaveBeenCalledWith(samples, "React", expect.any(Function));
    expect(report).toHaveBeenCalledWith({ phase: "model", fraction: 1 });
    expect(report).toHaveBeenCalledWith({ phase: "transcribe", fraction: 0 });
  });

  it("returns no words on silence without guessing a model", async () => {
    mock.detectLanguage.mockReturnValue(null);
    const { words } = await createTinyAsrRecognizer().transcribe({
      samples: new Float32Array(16000),
    });
    expect(words).toEqual([]);
    expect(mock.loadModel).not.toHaveBeenCalled();
  });

  it("preloads once for a batch, skipping detection and keeping each take separate", async () => {
    const recognizer = createTinyAsrRecognizer();
    await Promise.all([recognizer.preload("my-MM"), recognizer.preload("my-MM")]);
    for (let i = 0; i < 2; i++) {
      const { language } = await recognizer.transcribe({ samples: new Float32Array(16000) });
      expect(language).toBe("my");
    }
    expect(mock.asset.mock.calls.map(([name]) => name)).toEqual(["wasm", "silero_vad.onnx", "my"]);
    expect(mock.loadModel).toHaveBeenCalledTimes(1);
    expect(mock.recognize).toHaveBeenCalledTimes(2);
    expect(mock.detectLanguage).not.toHaveBeenCalled();
  });
});
