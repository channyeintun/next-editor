import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import YAML from "yaml";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { ParsedDeck } from "../googleSlides/types";
import { sha256Hex, sha256HexOfJson } from "./hash";
import { LEXICON_V1 } from "./script/lexicon";
import { parseLessonScript } from "./script/schema";
import { measureIntegratedLoudness, NARRATION_LOUDNESS_TARGET_LUFS } from "./tts/loudness";
import {
  athanLabProfileOf,
  ttsRequestHash,
  VOICE_PROFILES,
  type AthanLabVoiceProfile,
  type ModalVoxCpm2VoiceProfile,
  type PocketVoiceProfile,
} from "./tts/profiles";
import type { DialogAudioVerifier } from "./tts/verification/audioVerifier";
import { formatMismatchWarning, verifyTranscript } from "./tts/verification/verify";
import type { DialogSynthProvider } from "./tts/synthProvider";
import { decodeWavPcm16, encodeWavPcm16 } from "./tts/wav";

type PcmSegment = { pcm: Int16Array; startMs: number };

const tts = vi.hoisted(() => ({
  getCachedDialogWav: vi.fn<
    (
      requestHash: string,
      onUnavailable?: (reason: string) => void,
    ) => Promise<{
      wav: Uint8Array;
      hitFrameCap: boolean;
      verifiedBy?: string;
      verificationWarning?: string;
    } | null>
  >(),
  deleteCachedDialogWav:
    vi.fn<(requestHash: string, onUnavailable?: (reason: string) => void) => Promise<void>>(),
  hasCachedDialogWav:
    vi.fn<(requestHash: string, onUnavailable?: (reason: string) => void) => Promise<boolean>>(),
  isDialogCacheAvailable: vi.fn<() => boolean>(),
  preloadPocket: vi.fn<(...args: unknown[]) => Promise<void>>(),
  putCachedDialogWav: vi.fn<(...args: unknown[]) => Promise<void>>(),
  synthesizePocketDialog:
    vi.fn<
      (
        profile: unknown,
        speechText: string,
        noiseSeed: number,
      ) => Promise<{ wav: Uint8Array; cappedChunkCount: number }>
    >(),
  synthesizeModalVoxCpm2Wav:
    vi.fn<(profile: unknown, speechText: string, seed: number) => Promise<Uint8Array>>(),
  synthesizeAthanLabWav: vi.fn<(profile: unknown, speechText: string) => Promise<Uint8Array>>(),
  pocketSynthProvider:
    vi.fn<
      (
        profile: PocketVoiceProfile,
        buildSeed: number,
        onPhase?: (phase: string) => void,
      ) => DialogSynthProvider
    >(),
  voxCpm2SynthProvider:
    vi.fn<(profile: ModalVoxCpm2VoiceProfile, buildSeed: number) => DialogSynthProvider>(),
  athanLabSynthProvider: vi.fn<(profile: AthanLabVoiceProfile) => DialogSynthProvider>(),
}));

vi.mock("./tts/dialogCache", () => ({
  getCachedDialogWav: tts.getCachedDialogWav,
  deleteCachedDialogWav: tts.deleteCachedDialogWav,
  hasCachedDialogWav: tts.hasCachedDialogWav,
  isDialogCacheAvailable: tts.isDialogCacheAvailable,
  putCachedDialogWav: tts.putCachedDialogWav,
}));

// Each adapter's own test pins its provider's seed and preload policy. Here the
// factories are stand-ins that route to the spies above, so these tests see
// which provider the Director picks, what it passes it, and how it drives it.
// The Modal stand-in prepares takes with the real trim, so the Director's
// handling of cached and fresh takes is measured on real audio.
vi.mock("./tts/pocketSynth", () => ({ pocketSynthProvider: tts.pocketSynthProvider }));
vi.mock("./tts/modalVoxCpm2Synth", async (importOriginal) => ({
  prepareModalVoxCpm2Take: (await importOriginal<typeof import("./tts/modalVoxCpm2Synth")>())
    .prepareModalVoxCpm2Take,
  voxCpm2SynthProvider: tts.voxCpm2SynthProvider,
}));
vi.mock("./tts/athanlabSynth", () => ({ athanLabSynthProvider: tts.athanLabSynthProvider }));

const slides = vi.hoisted(() => ({
  fetchPublishedDeck: vi.fn<(url: string) => Promise<ParsedDeck>>(),
}));
vi.mock("../googleSlides/fetchPublishedDeck", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../googleSlides/fetchPublishedDeck")>()),
  fetchPublishedDeck: slides.fetchPublishedDeck,
}));

// The real stitch, watched so tests can measure each placed dialog.
const stitch = vi.hoisted(() => ({ segments: [] as PcmSegment[][] }));
vi.mock("./tts/wav", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./tts/wav")>();
  return {
    ...actual,
    stitchPcmSegments: (segments: PcmSegment[], totalDurationMs: number, rate: number) => {
      stitch.segments.push(segments);
      return actual.stitchPcmSegments(segments, totalDurationMs, rate);
    },
  };
});

const { buildPlanFromScript, narrationRequestsOf, synthesizeNarrationAhead } =
  await import("./inPageDirector");
const { prepareModalVoxCpm2Take } = await import("./tts/modalVoxCpm2Synth");

/** A voiced (non-silent) PCM16 mono WAV of the given length: a 220 Hz tone. */
function voicedWav(durationMs: number, sampleRate: number, amplitude = 0.1): Uint8Array {
  const pcm = new Int16Array(Math.ceil((sampleRate / 1000) * durationMs));
  for (let i = 0; i < pcm.length; i++) {
    pcm[i] = Math.round(amplitude * 0x7fff * Math.sin((2 * Math.PI * 220 * i) / sampleRate));
  }
  return encodeWavPcm16(pcm, sampleRate);
}

/** `wav` with `silenceMs` of digital silence before it, as VoxCPM2 returns takes. */
function withLeadIn(wav: Uint8Array, silenceMs: number): Uint8Array {
  const { pcm, sampleRate } = decodeWavPcm16(wav);
  const padded = new Int16Array(Math.round((silenceMs / 1000) * sampleRate) + pcm.length);
  padded.set(pcm, padded.length - pcm.length);
  return encodeWavPcm16(padded, sampleRate);
}

function loudnessOfPcm(pcm: Int16Array, sampleRate: number): number | null {
  return measureIntegratedLoudness(
    Float32Array.from(pcm, (sample) => sample / 0x8000),
    sampleRate,
  );
}

function loudnessOfWav(wav: Uint8Array): number | null {
  const { pcm, sampleRate } = decodeWavPcm16(wav);
  return loudnessOfPcm(pcm, sampleRate);
}

function loadPilot() {
  return parseLessonScript(
    YAML.parse(readFileSync(resolve(__dirname, "./script/__fixtures__/go-swap.yaml"), "utf8")),
  );
}

const DECK_URL = "https://docs.google.com/presentation/d/e/2PACX-test/pub";
const PUBLISHED_DECK: ParsedDeck = {
  sourceUrl: DECK_URL,
  width: 1600,
  height: 900,
  slides: [{ pageId: "SLIDES_API1_0", title: "Rules", svg: "<svg>rules</svg>", steps: [] }],
};

/** The pilot with one slide sourced from a published deck page. */
function loadPilotWithDeckSlide() {
  const script = loadPilot();
  script.lesson.slides.push({
    id: "rules",
    contentType: "google",
    deckUrl: DECK_URL,
    pageId: "SLIDES_API1_0",
  });
  return script;
}

/** Every stand-in back to its default: an empty cache, and engines that speak a tone. */
function resetNarrationStandIns() {
  stitch.segments = [];
  tts.getCachedDialogWav.mockReset().mockResolvedValue(null);
  tts.deleteCachedDialogWav.mockReset().mockResolvedValue();
  tts.hasCachedDialogWav.mockReset().mockResolvedValue(false);
  tts.isDialogCacheAvailable.mockReset().mockReturnValue(true);
  tts.preloadPocket.mockReset().mockResolvedValue();
  tts.putCachedDialogWav.mockReset().mockResolvedValue();
  tts.synthesizePocketDialog.mockReset().mockImplementation(async (_, speechText) => ({
    wav: voicedWav(400 + speechText.split(/\s+/).length * 320, 24_000),
    cappedChunkCount: 0,
  }));
  tts.synthesizeModalVoxCpm2Wav.mockReset().mockImplementation(async (_, speechText) => {
    return voicedWav(400 + speechText.split(/\s+/).length * 320, 48_000);
  });
  tts.synthesizeAthanLabWav.mockReset().mockImplementation(async (_, speechText) => {
    return voicedWav(400 + speechText.split(/\s+/).length * 320, 48_000);
  });
  tts.pocketSynthProvider.mockReset().mockImplementation((profile, buildSeed, onPhase) => ({
    sampleRate: profile.sampleRate,
    mimeType: profile.mimeType,
    seed: buildSeed,
    preload: () => tts.preloadPocket(profile, onPhase),
    synthesize: async (speechText) => {
      const take = await tts.synthesizePocketDialog(profile, speechText, buildSeed);
      return { wav: take.wav, hitFrameCap: take.cappedChunkCount > 0 };
    },
    prepareTake: (wav) => wav,
  }));
  tts.voxCpm2SynthProvider.mockReset().mockImplementation((profile, buildSeed) => ({
    sampleRate: profile.sampleRate,
    mimeType: profile.mimeType,
    seed: buildSeed,
    preload: async () => undefined,
    synthesize: async (speechText) => ({
      wav: await tts.synthesizeModalVoxCpm2Wav(profile, speechText, buildSeed),
      hitFrameCap: false,
    }),
    prepareTake: prepareModalVoxCpm2Take,
  }));
  tts.athanLabSynthProvider.mockReset().mockImplementation((profile) => ({
    sampleRate: profile.sampleRate,
    mimeType: profile.mimeType,
    seed: 0,
    preload: async () => undefined,
    synthesize: async (speechText) => ({
      wav: await tts.synthesizeAthanLabWav(profile, speechText),
      hitFrameCap: false,
    }),
    prepareTake: (wav) => wav,
  }));
  slides.fetchPublishedDeck.mockReset().mockResolvedValue(PUBLISHED_DECK);
}

describe("buildPlanFromScript narration", () => {
  beforeEach(resetNarrationStandIns);

  it("reuses the plan seed across dialogs and bypasses legacy cached audio", async () => {
    const script = loadPilot();
    const runAction = script.scenes
      .flatMap((scene) => scene.actions)
      .find((action) => action.type === "runtime.run");
    if (!runAction) throw new Error("Pilot is missing its runtime action");
    for (const scene of script.scenes) scene.actions = [];
    script.scenes.at(-1)!.actions = [runAction];
    const result = await buildPlanFromScript(script);
    const calls = tts.synthesizePocketDialog.mock.calls;

    expect(tts.pocketSynthProvider).toHaveBeenCalledExactlyOnceWith(
      VOICE_PROFILES[script.build.voiceProfile],
      script.build.seed,
      undefined,
    );
    expect(calls.length).toBeGreaterThan(1);
    expect(calls.map(([, , noiseSeed]) => noiseSeed)).toEqual(
      Array.from({ length: calls.length }, () => script.build.seed),
    );
    expect(result.synthesizedCount).toBe(result.dialogCount);

    const legacyHash = await sha256HexOfJson({
      profile: VOICE_PROFILES[script.build.voiceProfile],
      speechText: calls[0][1],
      lexiconVersion: LEXICON_V1.version,
      seed: script.build.seed,
      postProcessVersion: 1,
    });
    expect(tts.getCachedDialogWav.mock.calls.map(([requestHash]) => requestHash)).not.toContain(
      legacyHash,
    );
  });

  it("dispatches a Modal VoxCPM2 profile without loading Pocket-TTS", async () => {
    const script = loadPilot();
    script.lesson.locale = "my-MM";
    const result = await buildPlanFromScript(script, {
      voiceProfile: VOICE_PROFILES["modal-voxcpm2-burmese-v1"],
    });

    expect(tts.voxCpm2SynthProvider).toHaveBeenCalledExactlyOnceWith(
      VOICE_PROFILES["modal-voxcpm2-burmese-v1"],
      script.build.seed,
    );
    expect(tts.pocketSynthProvider).not.toHaveBeenCalled();
    expect(tts.preloadPocket).not.toHaveBeenCalled();
    expect(tts.synthesizePocketDialog).not.toHaveBeenCalled();
    expect(tts.synthesizeModalVoxCpm2Wav).toHaveBeenCalled();
    expect(tts.synthesizeModalVoxCpm2Wav.mock.calls.map(([, , seed]) => seed)).toEqual(
      Array.from({ length: result.dialogCount }, () => script.build.seed),
    );
    expect(result.plan.lesson.locale).toBe("my-MM");
    expect(result.plan.narration.mimeType).toBe("audio/wav");
  });

  it("trims the lead-in of every Modal take, cached or fresh, and caches the take as returned", async () => {
    // Dialog 1 is a cache hit; every later one is synthesized. Both come with
    // VoxCPM2's half second of lead-in silence.
    const cachedRaw = withLeadIn(voicedWav(1_200, 48_000), 500);
    tts.getCachedDialogWav.mockResolvedValueOnce({ wav: cachedRaw, hitFrameCap: false });
    const synthesizedRaw: Uint8Array[] = [];
    tts.synthesizeModalVoxCpm2Wav.mockImplementation(async (_, speechText) => {
      const wav = withLeadIn(voicedWav(400 + speechText.split(/\s+/).length * 320, 48_000), 500);
      synthesizedRaw.push(wav);
      return wav;
    });
    const script = loadPilot();
    script.lesson.locale = "my-MM";

    const result = await buildPlanFromScript(script, {
      voiceProfile: VOICE_PROFILES["modal-voxcpm2-burmese-v1"],
    });

    const lengthOf = (wav: Uint8Array) => decodeWavPcm16(wav).pcm.length;
    const trimmedAway = Math.round(0.45 * 48_000);
    const placed = stitch.segments[0].map((segment) => segment.pcm.length);
    expect(result.synthesizedCount).toBe(result.dialogCount - 1);
    expect(placed).toEqual(
      [cachedRaw, ...synthesizedRaw].map((wav) => lengthOf(prepareModalVoxCpm2Take(wav))),
    );
    expect(placed[0]).toBeLessThan(lengthOf(cachedRaw) - trimmedAway);
    expect(placed[1]).toBeLessThan(lengthOf(synthesizedRaw[0]) - trimmedAway);
    // The cache keeps each synthesized take exactly as Modal returned it.
    const cached = tts.putCachedDialogWav.mock.calls.map(
      ([, take]) => (take as { wav: Uint8Array }).wav,
    );
    expect(cached.length).toBe(synthesizedRaw.length);
    expect(cached.every((wav, index) => wav === synthesizedRaw[index])).toBe(true);
  });

  it("dispatches an AthanLab profile with a fixed seed, so a new script seed keeps every take", async () => {
    const profile = athanLabProfileOf("voice_01");
    const script = loadPilot();
    script.lesson.locale = "my-MM";
    const result = await buildPlanFromScript(script, { voiceProfile: profile });

    expect(tts.athanLabSynthProvider).toHaveBeenCalledExactlyOnceWith(profile);
    expect(tts.pocketSynthProvider).not.toHaveBeenCalled();
    expect(tts.preloadPocket).not.toHaveBeenCalled();
    expect(tts.synthesizePocketDialog).not.toHaveBeenCalled();
    expect(tts.synthesizeModalVoxCpm2Wav).not.toHaveBeenCalled();
    expect(tts.synthesizeAthanLabWav).toHaveBeenCalledTimes(result.dialogCount);
    expect(tts.synthesizeAthanLabWav.mock.calls.every(([called]) => called === profile)).toBe(true);
    expect(tts.getCachedDialogWav.mock.calls[0][0]).toBe(
      await ttsRequestHash({
        profile,
        speechText: tts.synthesizeAthanLabWav.mock.calls[0][1],
        lexiconVersion: LEXICON_V1.version,
        seed: 0,
      }),
    );
    expect(result.plan.lesson.locale).toBe("my-MM");
    expect(result.plan.narration.mimeType).toBe("audio/wav");

    const requestHashes = tts.getCachedDialogWav.mock.calls.map(([requestHash]) => requestHash);
    tts.getCachedDialogWav.mockClear();
    const reseeded = loadPilot();
    reseeded.lesson.locale = "my-MM";
    reseeded.build.seed += 1;
    await buildPlanFromScript(reseeded, { voiceProfile: profile });

    expect(tts.getCachedDialogWav.mock.calls.map(([requestHash]) => requestHash)).toEqual(
      requestHashes,
    );
  });

  it("never loads the Pocket engine when every dialog is cached", async () => {
    tts.getCachedDialogWav.mockResolvedValue({ wav: voicedWav(1_200, 24_000), hitFrameCap: false });
    const phases: string[] = [];

    const result = await buildPlanFromScript(loadPilot(), { onPhase: (p) => phases.push(p) });

    expect(result.synthesizedCount).toBe(0);
    expect(tts.preloadPocket).not.toHaveBeenCalled();
    expect(phases).not.toContain("tts-model");
  });

  it("loads the Pocket engine once, at the first cache miss, then resumes that dialog's phase", async () => {
    // Dialog 1 is cached; every later one misses.
    tts.getCachedDialogWav.mockResolvedValueOnce({
      wav: voicedWav(1_200, 24_000),
      hitFrameCap: false,
    });
    const phases: string[] = [];
    tts.preloadPocket.mockImplementation(async (_profile, onPhase) => {
      (onPhase as (phase: string) => void)("tts-bundle");
    });

    const result = await buildPlanFromScript(loadPilot(), { onPhase: (p) => phases.push(p) });

    expect(tts.preloadPocket).toHaveBeenCalledOnce();
    expect(result.synthesizedCount).toBe(result.dialogCount - 1);
    const count = result.dialogCount;
    expect(phases.slice(0, 5)).toEqual([
      `synthesize 1/${count}`,
      `synthesize 2/${count}`,
      "tts-model",
      "tts-bundle",
      `synthesize 2/${count}`,
    ]);
    expect(tts.preloadPocket.mock.invocationCallOrder[0]).toBeLessThan(
      tts.synthesizePocketDialog.mock.invocationCallOrder[0],
    );
  });

  it("fetches the published deck while the narration synthesizes", async () => {
    // The deck answers only once the first dialog is synthesized and cached, so
    // a Director that awaited the slides before the narration would hang here.
    let firstTakeCached!: () => void;
    const firstTake = new Promise<void>((resolve) => {
      firstTakeCached = resolve;
    });
    tts.putCachedDialogWav.mockImplementation(async () => firstTakeCached());
    slides.fetchPublishedDeck.mockImplementation(async () => {
      await firstTake;
      return PUBLISHED_DECK;
    });

    const result = await buildPlanFromScript(loadPilotWithDeckSlide());

    expect(slides.fetchPublishedDeck).toHaveBeenCalledExactlyOnceWith(DECK_URL);
    // ...and it was requested before the narration, not after it.
    expect(slides.fetchPublishedDeck.mock.invocationCallOrder[0]).toBeLessThan(
      tts.synthesizePocketDialog.mock.invocationCallOrder[0],
    );
    expect(result.plan.slides).toContainEqual(
      expect.objectContaining({
        id: "rules",
        contentType: "google-svg",
        content: "<svg>rules</svg>",
      }),
    );
  });

  it("fails on an unreachable deck only after the narration, and a narration failure wins", async () => {
    slides.fetchPublishedDeck.mockRejectedValue(new Error("deck offline"));
    const phases: string[] = [];

    await expect(
      buildPlanFromScript(loadPilotWithDeckSlide(), { onPhase: (p) => phases.push(p) }),
    ).rejects.toThrow("deck offline");
    expect(phases.at(-1)).toBe("slides");
    expect(tts.putCachedDialogWav).toHaveBeenCalled();

    tts.synthesizePocketDialog.mockRejectedValueOnce(new Error("engine exploded"));
    await expect(buildPlanFromScript(loadPilotWithDeckSlide())).rejects.toThrow(
      /^Narration dialog 1\/\d+ .*: engine exploded$/,
    );
  });

  it("respells English narration only", async () => {
    const english = loadPilot();
    english.scenes[0].narration = english.scenes[0].narration.replace("Go functions", "A struct");
    await buildPlanFromScript(english);
    expect(tts.synthesizePocketDialog.mock.calls[0][1]).toMatch(/^A struckt /);

    tts.getCachedDialogWav.mockClear();
    const burmese = loadPilot();
    burmese.lesson.locale = "my-MM";
    burmese.scenes[0].narration = burmese.scenes[0].narration.replace("Go functions", "A struct");
    await buildPlanFromScript(burmese, {
      voiceProfile: VOICE_PROFILES["modal-voxcpm2-burmese-v1"],
    });
    const speechText = tts.synthesizeModalVoxCpm2Wav.mock.calls[0][1];
    expect(speechText).toMatch(/^A struct /);

    // Untouched by the lexicon, so the request hash is the one this dialog had
    // when the English lexicon was still applied — its cached take still hits.
    expect(tts.getCachedDialogWav.mock.calls[0][0]).toBe(
      await ttsRequestHash({
        profile: VOICE_PROFILES["modal-voxcpm2-burmese-v1"],
        speechText,
        lexiconVersion: LEXICON_V1.version,
        seed: burmese.build.seed,
      }),
    );
  });

  it("sends and caches the spoken Burmese number while captioning the original digits", async () => {
    const script = loadPilot();
    script.lesson.locale = "my";
    script.scenes[0].narration = script.scenes[0].narration.replace("Go functions", "1385");
    const voiceProfile = VOICE_PROFILES["modal-voxcpm2-burmese-v1"];
    const { requests } = await narrationRequestsOf(script, { voiceProfile });
    const { plan } = await buildPlanFromScript(script, { voiceProfile });

    const { speechText, requestHash } = requests[0];
    expect(speechText).toMatch(/^တထောင့်သုံးရာရှစ်ဆယ့်ငါး /);
    expect(tts.synthesizeModalVoxCpm2Wav.mock.calls[0][1]).toBe(speechText);
    expect(requestHash).toBe(
      await ttsRequestHash({
        profile: voiceProfile,
        speechText,
        lexiconVersion: LEXICON_V1.version,
        seed: script.build.seed,
      }),
    );
    expect(plan.narration.captions.cues[0].text).toMatch(/^1385 /);
  });

  it("refuses to cache a take that fails validation, naming the dialog", async () => {
    tts.synthesizePocketDialog.mockResolvedValueOnce({
      wav: voicedWav(800, 48_000),
      cappedChunkCount: 0,
    });
    await expect(buildPlanFromScript(loadPilot())).rejects.toThrow(
      /^Narration dialog 1\/\d+ "[^"]+" \("Go functions can return two values…"\): synthesized audio is unusable — audio is 48000Hz, expected 24000Hz$/,
    );

    tts.synthesizePocketDialog.mockResolvedValueOnce({
      wav: encodeWavPcm16(new Int16Array(24_000), 24_000),
      cappedChunkCount: 0,
    });
    await expect(buildPlanFromScript(loadPilot())).rejects.toThrow(/audio is silent$/);

    const truncated = voicedWav(800, 24_000).slice(0, 400);
    tts.synthesizePocketDialog.mockResolvedValueOnce({ wav: truncated, cappedChunkCount: 0 });
    await expect(buildPlanFromScript(loadPilot())).rejects.toThrow(/data chunk is truncated/);

    expect(tts.putCachedDialogWav).not.toHaveBeenCalled();
  });

  // The render path builds from `source.load()`, which parses: a typo in a
  // mark name used to surface from the compiler after every dialog had been
  // synthesized (paid takes included); now it never reaches synthesis.
  it("rejects an unknown mark before any narration is synthesized", async () => {
    const raw = YAML.parse(
      readFileSync(resolve(__dirname, "./script/__fixtures__/go-swap.yaml"), "utf8"),
    );
    raw.scenes[0].actions[0].at = { mark: "type-swpa" };

    await expect(async () => buildPlanFromScript(parseLessonScript(raw))).rejects.toThrow(
      /Unknown marker "type-swpa"/,
    );
    expect(tts.preloadPocket).not.toHaveBeenCalled();
    expect(tts.synthesizePocketDialog).not.toHaveBeenCalled();
  });

  it("names the dialog when its synthesis request fails", async () => {
    tts.synthesizePocketDialog.mockRejectedValueOnce(new Error("engine exploded"));
    await expect(buildPlanFromScript(loadPilot())).rejects.toThrow(
      /^Narration dialog 1\/\d+ "[^"]+" \("Go functions can return two values…"\): engine exploded$/,
    );
  });

  it("evicts and re-synthesizes an invalid cached take, and reuses a valid one", async () => {
    const script = loadPilot();
    const cachedValid = voicedWav(1_200, 24_000);
    tts.getCachedDialogWav
      .mockResolvedValueOnce({ wav: voicedWav(1_200, 24_000).slice(0, 100), hitFrameCap: false })
      .mockResolvedValue({ wav: cachedValid, hitFrameCap: false });

    const result = await buildPlanFromScript(script);

    const firstHash = tts.getCachedDialogWav.mock.calls[0][0];
    expect(tts.deleteCachedDialogWav).toHaveBeenCalledExactlyOnceWith(
      firstHash,
      expect.any(Function),
    );
    expect(tts.synthesizePocketDialog).toHaveBeenCalledOnce();
    expect(tts.putCachedDialogWav).toHaveBeenCalledOnce();
    expect(tts.putCachedDialogWav.mock.calls[0][0]).toBe(firstHash);
    expect(result.synthesizedCount).toBe(1);
    expect(result.warnings[0]).toMatch(
      /^Cached audio for dialog 1\/\d+ .* was unusable \(WAV data chunk is truncated.*\) and was synthesized again$/,
    );
  });

  it("renders on when the narration cache fails, with one warning", async () => {
    // dialogCache treats a storage failure as a miss or a no-op and reports it.
    tts.getCachedDialogWav.mockImplementation(async (_, onUnavailable) => {
      onUnavailable?.("The operation is insecure.");
      return null;
    });
    tts.putCachedDialogWav.mockImplementation(async (_, __, onUnavailable) => {
      (onUnavailable as (reason: string) => void)("Quota exceeded.");
    });

    const result = await buildPlanFromScript(loadPilot());

    expect(result.synthesizedCount).toBe(result.dialogCount);
    expect(tts.putCachedDialogWav).toHaveBeenCalledTimes(result.dialogCount);
    expect(result.warnings.filter((warning) => warning.startsWith("Narration cache"))).toEqual([
      "Narration cache unavailable: The operation is insecure. — takes are synthesized again next render",
    ]);
  });

  it("warns about a frame-capped take, caches it with the flag, and warns again on a hit", async () => {
    tts.synthesizePocketDialog.mockImplementationOnce(async () => ({
      wav: voicedWav(40_000, 24_000),
      cappedChunkCount: 1,
    }));

    const first = await buildPlanFromScript(loadPilot());

    const capWarning =
      /^Dialog 1\/\d+ "[^"]+" \("Go functions can return two values…"\) ran to the speech engine's length limit/;
    expect(first.warnings.filter((warning) => capWarning.test(warning))).toHaveLength(1);
    expect(tts.putCachedDialogWav.mock.calls[0][1]).toMatchObject({ hitFrameCap: true });
    expect(tts.putCachedDialogWav.mock.calls[1][1]).toMatchObject({ hitFrameCap: false });

    tts.synthesizePocketDialog.mockClear();
    tts.getCachedDialogWav.mockImplementation(async (requestHash) => {
      const put = tts.putCachedDialogWav.mock.calls.find(([hash]) => hash === requestHash);
      return (put?.[1] as { wav: Uint8Array; hitFrameCap: boolean } | undefined) ?? null;
    });

    const second = await buildPlanFromScript(loadPilot());

    expect(tts.synthesizePocketDialog).not.toHaveBeenCalled();
    expect(second.warnings.filter((warning) => capWarning.test(warning))).toHaveLength(1);
  });

  it("surfaces verification warnings from synthesized and cached takes", async () => {
    const verificationWarning =
      'Raj 0.6B transcript check flagged a mismatch (55% CER — heard "wrong")';
    let synthesized = 0;
    tts.pocketSynthProvider.mockImplementationOnce((profile, buildSeed, onPhase) => ({
      sampleRate: profile.sampleRate,
      mimeType: profile.mimeType,
      seed: buildSeed,
      preload: () => tts.preloadPocket(profile, onPhase),
      synthesize: async (speechText) => {
        synthesized += 1;
        const take = await tts.synthesizePocketDialog(profile, speechText, buildSeed);
        return synthesized === 1
          ? { wav: take.wav, hitFrameCap: false, verificationWarning }
          : { wav: take.wav, hitFrameCap: false };
      },
      prepareTake: (wav) => wav,
    }));

    const first = await buildPlanFromScript(loadPilot());
    expect(first.warnings.filter((warning) => warning.includes(verificationWarning))).toHaveLength(
      1,
    );
    expect(tts.putCachedDialogWav.mock.calls[0][1]).toMatchObject({ verificationWarning });

    tts.getCachedDialogWav.mockImplementation(async (requestHash) => {
      const put = tts.putCachedDialogWav.mock.calls.find(([hash]) => hash === requestHash);
      return (
        (put?.[1] as
          | { wav: Uint8Array; hitFrameCap: boolean; verificationWarning?: string }
          | undefined) ?? null
      );
    });

    const second = await buildPlanFromScript(loadPilot());
    expect(second.warnings.filter((warning) => warning.includes(verificationWarning))).toHaveLength(
      1,
    );
  });

  it("verifies cached paid VoxCPM2 takes locally without re-buying and skips Raj once stamped", async () => {
    const script = loadPilot();
    script.lesson.locale = "my-MM";
    const profile = VOICE_PROFILES["modal-voxcpm2-burmese-v1"];
    const cache = new Map<
      string,
      { wav: Uint8Array; hitFrameCap: boolean; verifiedBy?: string; verificationWarning?: string }
    >();
    const rawCached = withLeadIn(voicedWav(1_200, 48_000), 400);
    tts.getCachedDialogWav.mockImplementation(
      async (hash) => cache.get(hash) ?? { wav: rawCached, hitFrameCap: false },
    );
    tts.putCachedDialogWav.mockImplementation(async (hash, take) => {
      cache.set(
        hash as string,
        take as {
          wav: Uint8Array;
          hitFrameCap: boolean;
          verifiedBy?: string;
          verificationWarning?: string;
        },
      );
    });

    let verifiedCount = 0;
    const audioVerifier: DialogAudioVerifier = {
      verifierKey: "aungzaythant/Raj-0.6B@Raj-0.6B-Q8_0.gguf@v1",
      preload: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
      verifyPcm: vi.fn<DialogAudioVerifier["verifyPcm"]>(
        async (_pcm, _rate, expectedText, displayText) => {
          verifiedCount += 1;
          // Dialog 1 fails verification; all later dialogs pass.
          const heard = verifiedCount === 1 ? "wrong unrelated words" : expectedText;
          return verifyTranscript(expectedText, heard, displayText);
        },
      ),
      formatWarning: (result) => formatMismatchWarning(result, "Raj 0.6B"),
    };

    const first = await buildPlanFromScript(script, { voiceProfile: profile, audioVerifier });
    // Zero Modal synthesis calls: cached paid takes were audited locally without re-buying.
    expect(tts.synthesizeModalVoxCpm2Wav).not.toHaveBeenCalled();
    expect(first.synthesizedCount).toBe(0);
    expect(verifiedCount).toBe(first.dialogCount);
    expect(first.warnings.filter((w) => w.includes("Raj 0.6B transcript check"))).toHaveLength(1);
    // Raw untrimmed bytes were preserved when updating verification headers in the cache.
    expect([...cache.values()].every((entry) => entry.wav === rawCached)).toBe(true);
    expect(
      [...cache.values()].every((entry) => entry.verifiedBy === audioVerifier.verifierKey),
    ).toBe(true);

    // Second render finds every take already stamped `verifiedBy` and skips Raj completely.
    const callsAfterFirst = verifiedCount;
    const second = await buildPlanFromScript(script, { voiceProfile: profile, audioVerifier });
    expect(verifiedCount).toBe(callsAfterFirst);
    expect(second.warnings.filter((w) => w.includes("Raj 0.6B transcript check"))).toHaveLength(1);
  });

  it("re-synthesizes an unverified cached free local take when audio verification fails it", async () => {
    const script = loadPilot();
    const cachedWav = voicedWav(1_200, 24_000);
    tts.getCachedDialogWav.mockResolvedValue({ wav: cachedWav, hitFrameCap: false });
    tts.pocketSynthProvider.mockImplementationOnce((profile, buildSeed, onPhase) => ({
      sampleRate: profile.sampleRate,
      mimeType: profile.mimeType,
      seed: buildSeed,
      retryCachedOnVerificationMismatch: true,
      preload: () => tts.preloadPocket(profile, onPhase),
      synthesize: async (speechText) => {
        const take = await tts.synthesizePocketDialog(profile, speechText, buildSeed);
        return { wav: take.wav, hitFrameCap: take.cappedChunkCount > 0 };
      },
      prepareTake: (wav) => wav,
    }));

    let dialog1Seen = false;
    const audioVerifier: DialogAudioVerifier = {
      verifierKey: "aungzaythant/Raj-0.6B@Raj-0.6B-Q8_0.gguf@v1",
      preload: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
      verifyPcm: vi.fn<DialogAudioVerifier["verifyPcm"]>(
        async (_pcm, _rate, expectedText, displayText) => {
          if (!dialog1Seen) {
            dialog1Seen = true;
            return verifyTranscript(expectedText, "garbled noise", displayText);
          }
          return verifyTranscript(expectedText, displayText ?? expectedText, displayText);
        },
      ),
      formatWarning: (result) => formatMismatchWarning(result, "Raj 0.6B"),
    };

    const result = await buildPlanFromScript(script, { audioVerifier });
    expect(result.synthesizedCount).toBe(1);
    expect(tts.synthesizePocketDialog).toHaveBeenCalledTimes(1);
    expect(result.warnings.filter((w) => w.includes("Raj 0.6B"))).toEqual([]);
  });

  it("levels every dialog to one loudness, and caches the raw take", async () => {
    // Every other take comes out of the model 9 dB quieter.
    let calls = 0;
    tts.synthesizePocketDialog.mockImplementation(async (_, speechText) => ({
      wav: voicedWav(400 + speechText.split(/\s+/).length * 320, 24_000, calls++ % 2 ? 0.07 : 0.2),
      cappedChunkCount: 0,
    }));

    const result = await buildPlanFromScript(loadPilot());

    const placed = stitch.segments[0];
    expect(placed.length).toBe(result.dialogCount);
    expect(placed.length).toBeGreaterThan(2);
    for (const segment of placed) {
      const loudness = loudnessOfPcm(segment.pcm, 24_000);
      expect(Math.abs(loudness! - NARRATION_LOUDNESS_TARGET_LUFS)).toBeLessThan(0.2);
    }
    // Leveling changes the volume only: each placed dialog keeps its take's length.
    const cached = tts.putCachedDialogWav.mock.calls.map(
      ([, take]) => (take as { wav: Uint8Array }).wav,
    );
    expect(placed.map((segment) => segment.pcm.length)).toEqual(
      cached.map((wav) => decodeWavPcm16(wav).pcm.length),
    );
    // The narration is byte for byte what writing each leveled dialog as a WAV
    // and decoding it back onto the canvas produced. Compared by digest: a
    // deep equality walk over megabytes of audio takes seconds.
    const canvas = new Int16Array(Math.ceil((result.narration.durationMs / 1000) * 24_000));
    for (const segment of placed) {
      const roundTripped = decodeWavPcm16(encodeWavPcm16(segment.pcm, 24_000)).pcm;
      canvas.set(roundTripped, Math.round((segment.startMs / 1000) * 24_000));
    }
    const expected = encodeWavPcm16(canvas, 24_000);
    expect(result.narration.bytes.byteLength).toBe(expected.byteLength);
    expect(result.narration.audioSha256).toBe(await sha256Hex(expected));
    expect(await sha256Hex(result.narration.bytes)).toBe(result.narration.audioSha256);
    // The cache holds the take as synthesized, quiet ones still quiet.
    expect(loudnessOfWav(cached[1])! - loudnessOfWav(cached[0])!).toBeCloseTo(-9, 0);
    expect(result.warnings.filter((warning) => warning.includes("leveling"))).toEqual([]);
  });

  it("brings a narration that is quiet as a whole to one loudness", async () => {
    // Takes around −31 and −34 LUFS: the 12 dB gain limit holds every one
    // short of the target, so they meet lower instead of keeping their step.
    let calls = 0;
    tts.synthesizePocketDialog.mockImplementation(async (_, speechText) => ({
      wav: voicedWav(
        400 + speechText.split(/\s+/).length * 320,
        24_000,
        calls++ % 2 ? 0.028 : 0.04,
      ),
      cappedChunkCount: 0,
    }));

    const result = await buildPlanFromScript(loadPilot());

    const levels = stitch.segments[0].map((segment) => loudnessOfPcm(segment.pcm, 24_000)!);
    expect(levels.length).toBeGreaterThan(2);
    expect(Math.max(...levels) - Math.min(...levels)).toBeLessThan(0.2);
    expect(Math.max(...levels)).toBeLessThan(NARRATION_LOUDNESS_TARGET_LUFS - 3);
    expect(result.warnings.filter((warning) => warning.includes("leveling"))).toEqual([]);
  });

  it("warns about a dialog that stays off the shared loudness", async () => {
    // So quiet that the 12 dB gain limit cannot bring it up to the others.
    tts.synthesizePocketDialog.mockImplementationOnce(async () => ({
      wav: voicedWav(1_600, 24_000, 0.006),
      cappedChunkCount: 0,
    }));

    const result = await buildPlanFromScript(loadPilot());

    expect(result.warnings.filter((warning) => warning.includes("leveling"))).toEqual([
      expect.stringMatching(
        /^Dialog 1\/\d+ "[^"]+" \("Go functions can return two values…"\) stays \d+\.\d dB quieter than the rest of the narration after leveling/,
      ),
    ]);
  });
});

describe("synthesizeNarrationAhead", () => {
  beforeEach(resetNarrationStandIns);

  const burmese = () => {
    const script = loadPilot();
    script.lesson.locale = "my-MM";
    return script;
  };
  const voiceProfile = VOICE_PROFILES["modal-voxcpm2-burmese-v1"];

  it("caches every dialog's take under the request the build then looks up", async () => {
    const phases: string[] = [];

    const result = await synthesizeNarrationAhead(burmese(), {
      voiceProfile,
      onPhase: (phase) => phases.push(phase),
    });

    if (result.outcome !== "ready") throw new Error(`Expected a ready pass, got ${result.outcome}`);
    expect(result.dialogCount).toBeGreaterThan(1);
    expect(result.synthesizedCount).toBe(result.dialogCount);
    expect(tts.synthesizeModalVoxCpm2Wav).toHaveBeenCalledTimes(result.dialogCount);
    expect(phases.at(-1)).toBe(`synthesize ${result.dialogCount}/${result.dialogCount}`);
    // No plan is built: no deck is fetched and nothing is stitched.
    expect(slides.fetchPublishedDeck).not.toHaveBeenCalled();
    expect(stitch.segments).toEqual([]);

    const kept = new Map(
      tts.putCachedDialogWav.mock.calls.map(([hash, take]) => [
        hash as string,
        take as { wav: Uint8Array; hitFrameCap: boolean },
      ]),
    );
    expect(tts.hasCachedDialogWav.mock.calls.map(([hash]) => hash)).toEqual([...kept.keys()]);
    tts.getCachedDialogWav.mockImplementation(async (hash) => kept.get(hash) ?? null);
    tts.synthesizeModalVoxCpm2Wav.mockClear();

    const built = await buildPlanFromScript(burmese(), { voiceProfile });

    expect(built.synthesizedCount).toBe(0);
    expect(tts.synthesizeModalVoxCpm2Wav).not.toHaveBeenCalled();
  });

  // An offline narration pack exports these; audio made elsewhere must land
  // under the hashes the pass and the build look up.
  it("names the requests of a script without making any of them", async () => {
    const { profile, requests } = await narrationRequestsOf(burmese(), { voiceProfile });

    expect(profile).toBe(voiceProfile);
    expect(tts.synthesizeModalVoxCpm2Wav).not.toHaveBeenCalled();
    expect(tts.hasCachedDialogWav).not.toHaveBeenCalled();
    expect(tts.getCachedDialogWav).not.toHaveBeenCalled();

    await synthesizeNarrationAhead(burmese(), { voiceProfile });

    expect(requests.map((request) => request.requestHash)).toEqual(
      tts.putCachedDialogWav.mock.calls.map(([hash]) => hash),
    );
    expect(requests.map(({ speechText, seed }) => [speechText, seed])).toEqual(
      tts.synthesizeModalVoxCpm2Wav.mock.calls.map(([, speechText, seed]) => [speechText, seed]),
    );
    expect(requests[0].label).toContain(`dialog 1/${requests.length}`);
  });

  it("only looks a cached dialog up: no read, no synthesis, no engine load", async () => {
    tts.hasCachedDialogWav.mockResolvedValue(true);

    const result = await synthesizeNarrationAhead(loadPilot());

    expect(result).toMatchObject({ outcome: "ready", synthesizedCount: 0 });
    expect(tts.getCachedDialogWav).not.toHaveBeenCalled();
    expect(tts.preloadPocket).not.toHaveBeenCalled();
    expect(tts.synthesizePocketDialog).not.toHaveBeenCalled();
    expect(tts.putCachedDialogWav).not.toHaveBeenCalled();
  });

  it("stops between two dialogs once it is cancelled", async () => {
    const result = await synthesizeNarrationAhead(burmese(), {
      voiceProfile,
      isCancelled: () => tts.synthesizeModalVoxCpm2Wav.mock.calls.length >= 2,
    });

    expect(result).toEqual({ outcome: "cancelled" });
    expect(tts.synthesizeModalVoxCpm2Wav).toHaveBeenCalledTimes(2);
    expect(tts.putCachedDialogWav).toHaveBeenCalledTimes(2);
  });

  it("synthesizes nothing it cannot keep for the build", async () => {
    tts.isDialogCacheAvailable.mockReturnValue(false);
    expect(await synthesizeNarrationAhead(burmese(), { voiceProfile })).toMatchObject({
      outcome: "cache-unavailable",
    });

    tts.isDialogCacheAvailable.mockReturnValue(true);
    tts.hasCachedDialogWav.mockImplementationOnce(async (_, onUnavailable) => {
      onUnavailable?.("The operation is insecure.");
      return false;
    });
    expect(await synthesizeNarrationAhead(burmese(), { voiceProfile })).toEqual({
      outcome: "cache-unavailable",
      reason: "The operation is insecure.",
    });
    expect(tts.synthesizeModalVoxCpm2Wav).not.toHaveBeenCalled();

    // A full disk shows at the first write: that take is lost, and no more are bought.
    tts.putCachedDialogWav.mockImplementationOnce(async (_, __, onUnavailable) => {
      (onUnavailable as (reason: string) => void)("QuotaExceededError");
    });
    expect(await synthesizeNarrationAhead(burmese(), { voiceProfile })).toEqual({
      outcome: "cache-unavailable",
      reason: "QuotaExceededError",
    });
    expect(tts.synthesizeModalVoxCpm2Wav).toHaveBeenCalledOnce();
  });

  it("names the dialog it cannot synthesize, and keeps the takes before it", async () => {
    tts.synthesizeModalVoxCpm2Wav
      .mockImplementationOnce(async () => voicedWav(1_200, 48_000))
      .mockRejectedValueOnce(new Error("Burmese narration service failed with HTTP 504"));

    await expect(synthesizeNarrationAhead(burmese(), { voiceProfile })).rejects.toThrow(
      /^Narration dialog 2\/\d+ .*: Burmese narration service failed with HTTP 504$/,
    );
    expect(tts.putCachedDialogWav).toHaveBeenCalledOnce();
  });

  it("batches uncached misses when the provider implements synthesizeBatch", async () => {
    const synthesizeBatch = vi.fn<
      (speechTexts: readonly string[]) => Promise<{ wav: Uint8Array; hitFrameCap: boolean }[]>
    >(async (texts) => texts.map(() => ({ wav: voicedWav(1_200, 48_000), hitFrameCap: false })));
    tts.voxCpm2SynthProvider.mockImplementationOnce((profile, seed) => ({
      sampleRate: profile.sampleRate,
      mimeType: profile.mimeType,
      seed,
      preload: async () => undefined,
      synthesize: async () => ({ wav: voicedWav(1_200, 48_000), hitFrameCap: false }),
      synthesizeBatch,
      prepareTake: prepareModalVoxCpm2Take,
    }));

    const result = await synthesizeNarrationAhead(burmese(), { voiceProfile });
    expect(result.outcome).toBe("ready");
    if (result.outcome !== "ready") throw new Error("expected ready");
    expect(result.synthesizedCount).toBeGreaterThan(1);
    expect(synthesizeBatch).toHaveBeenCalledOnce();
    expect(tts.putCachedDialogWav).toHaveBeenCalledTimes(synthesizeBatch.mock.calls[0][0].length);
  });
});
