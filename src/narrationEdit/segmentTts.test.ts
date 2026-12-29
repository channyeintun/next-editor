// @vitest-environment node
import { describe, expect, it, vi } from "vite-plus/test";
import type { SavedCustomVoice } from "../studio/tts/customVoices";
import { HOWARD_SERVER_NOT_REPORTED } from "../studio/tts/howard/server";
import type { DialogSynthProvider } from "../studio/tts/synthProvider";
import {
  ATHANLAB_SETUP_INITIAL,
  isProviderSeedable,
  resolveSegmentVoiceProfile,
  synthesizeSegmentTake,
  type StudioTtsSetupState,
} from "./segmentTts";

const synthesize = vi.hoisted(() => vi.fn<DialogSynthProvider["synthesize"]>());
vi.mock("../studio/tts/createProvider", () => ({
  createDialogSynthProvider: () => ({
    preload: async () => undefined,
    synthesize,
    prepareTake: (wav: Uint8Array) => wav,
  }),
}));
vi.mock("./narrationSplice", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./narrationSplice")>()),
  decodeBlobToMono: async () => new Float32Array(24_000),
}));

function makeVoice(durationSec: number, extra: Partial<SavedCustomVoice> = {}): SavedCustomVoice {
  const sampleRate = 24_000;
  return {
    id: "voice-1",
    name: "Author Voice",
    samples: new Float32Array(durationSec * sampleRate),
    sampleRate,
    sampleSha256: "abc123",
    createdAtIso: "2026-01-01T00:00:00.000Z",
    ...extra,
  };
}

function baseSetup(overrides: Partial<StudioTtsSetupState> = {}): StudioTtsSetupState {
  return {
    provider: "pocket",
    burmeseVoxCpm2Enabled: false,
    athanLabAvailable: true,
    athanLab: ATHANLAB_SETUP_INITIAL,
    howardServer: HOWARD_SERVER_NOT_REPORTED,
    narratorVoice: null,
    ...overrides,
  };
}

describe("segmentTts", () => {
  it.each([
    ["voxcpm2", "my-MM", "တထောင့်သုံးရာရှစ်ဆယ့်ငါး"],
    ["voxcpm2", "en-US", "1385"],
    ["voxcpm2-local", "und", "တထောင့်သုံးရာရှစ်ဆယ့်ငါး"],
    ["voxcpm2-local", "ja-JP", "1385"],
  ] as const)(
    "uses %s caption locale %s for speech and keeps the digits on screen",
    async (provider, captionLanguage, expected) => {
      synthesize.mockResolvedValueOnce({ wav: new Uint8Array(), hitFrameCap: false });
      const setup = baseSetup({
        provider,
        captionLanguage,
        burmeseVoxCpm2Enabled: true,
        narratorVoice: makeVoice(8),
        voxCpm2LocalServer: { reachable: true, modelId: "VoxCPM2-mps", reason: null },
      });
      const take = await synthesizeSegmentTake({ setup, text: "1385", seed: 42 });
      const [spoken, display] = synthesize.mock.lastCall!;
      expect(spoken.normalize("NFC")).toBe(expected.normalize("NFC"));
      expect(display).toBe("1385");
      expect(take.synthesizedText).toBe("1385");
    },
  );

  it("resolves built-in and cloned Pocket-TTS profiles", () => {
    const builtIn = resolveSegmentVoiceProfile(baseSetup({ provider: "pocket" }));
    expect(builtIn.ok).toBe(true);
    if (!builtIn.ok) throw new Error("expected builtIn profile");
    expect(builtIn.profile.providerId).toBe("pocket-tts-web");
    expect(builtIn.voiceLabel).toContain("Alba");

    const cloned = resolveSegmentVoiceProfile(
      baseSetup({ provider: "pocket", narratorVoice: makeVoice(6) }),
    );
    expect(cloned.ok).toBe(true);
    if (!cloned.ok) throw new Error("expected cloned profile");
    expect(cloned.profile.providerId).toBe("pocket-tts-web");
    expect(cloned.voiceLabel).toBe("Author Voice");
  });

  it("enforces AthanLab, Howard, and VoxCPM2 setup requirements", () => {
    expect(resolveSegmentVoiceProfile(baseSetup({ provider: "athanlab" })).ok).toBe(false);

    const athanLabReady = resolveSegmentVoiceProfile(
      baseSetup({
        provider: "athanlab",
        athanLab: {
          voice: { id: "v-1", name: "Thura" },
          ready: true,
          reason: null,
          configured: true,
        },
      }),
    );
    expect(athanLabReady.ok).toBe(true);

    expect(resolveSegmentVoiceProfile(baseSetup({ provider: "howard" })).ok).toBe(false);

    const howardReady = resolveSegmentVoiceProfile(
      baseSetup({
        provider: "howard",
        narratorVoice: makeVoice(8),
        howardServer: { reachable: true, modelId: "howard-q8", reason: null },
      }),
    );
    expect(howardReady.ok).toBe(true);

    expect(
      resolveSegmentVoiceProfile(
        baseSetup({
          provider: "voxcpm2",
          burmeseVoxCpm2Enabled: true,
          narratorVoice: makeVoice(2),
        }),
      ).ok,
    ).toBe(false);

    const voxReady = resolveSegmentVoiceProfile(
      baseSetup({
        provider: "voxcpm2",
        burmeseVoxCpm2Enabled: true,
        narratorVoice: makeVoice(8),
      }),
    );
    expect(voxReady.ok).toBe(true);

    // Ultimate Cloning blocks without a reference transcript, succeeds with one.
    expect(
      resolveSegmentVoiceProfile(
        baseSetup({
          provider: "voxcpm2",
          burmeseVoxCpm2Enabled: true,
          narratorVoice: makeVoice(8),
          voxCpm2Options: {
            mode: "ultimate",
            quality: "standard",
            denoiseReference: false,
            loraId: null,
          },
        }),
      ).ok,
    ).toBe(false);

    const voxUltimateReady = resolveSegmentVoiceProfile(
      baseSetup({
        provider: "voxcpm2",
        burmeseVoxCpm2Enabled: true,
        narratorVoice: makeVoice(8, {
          transcript: "မင်္ဂလာပါ။",
          transcriptSha256: "tx-sha",
        }),
        voxCpm2Options: {
          mode: "ultimate",
          quality: "hq",
          denoiseReference: true,
          loraId: null,
        },
      }),
    );
    expect(voxUltimateReady.ok).toBe(true);

    // Local VoxCPM2 requires a reachable server and a 5-20s narrator reference.
    expect(
      resolveSegmentVoiceProfile(
        baseSetup({
          provider: "voxcpm2-local",
          narratorVoice: makeVoice(8),
        }),
      ).ok,
    ).toBe(false);

    const voxLocalReady = resolveSegmentVoiceProfile(
      baseSetup({
        provider: "voxcpm2-local",
        narratorVoice: makeVoice(8),
        voxCpm2LocalServer: { reachable: true, modelId: "VoxCPM2-mps", reason: null },
      }),
    );
    expect(voxLocalReady.ok).toBe(true);
    if (!voxLocalReady.ok) throw new Error("expected local voxcpm2 profile");
    expect(voxLocalReady.profile.providerId).toBe("voxcpm2-local");
  });

  it("enforces Raj 0.6B server reachability across every provider only when verification is enabled", () => {
    const unreachableRaj = {
      engine: "raj" as const,
      enabled: true,
      server: {
        reachable: false,
        modelId: null,
        reason: "Raj: no server answers at http://127.0.0.1:8081",
      },
    };
    const readyRaj = {
      engine: "raj" as const,
      enabled: true,
      server: { reachable: true, modelId: "Raj-0.6B-Q8_0.gguf", reason: null },
    };

    // Blocks Pocket-TTS, VoxCPM2, AthanLab, and Howard when Raj is enabled and unreachable.
    expect(
      resolveSegmentVoiceProfile(
        baseSetup({ provider: "pocket", audioVerification: unreachableRaj }),
      ).ok,
    ).toBe(false);
    expect(
      resolveSegmentVoiceProfile(
        baseSetup({
          provider: "voxcpm2",
          burmeseVoxCpm2Enabled: true,
          narratorVoice: makeVoice(8),
          audioVerification: unreachableRaj,
        }),
      ).ok,
    ).toBe(false);
    expect(
      resolveSegmentVoiceProfile(
        baseSetup({
          provider: "howard",
          narratorVoice: makeVoice(8),
          howardServer: { reachable: true, modelId: "howard-q8", reason: null },
          audioVerification: unreachableRaj,
        }),
      ).ok,
    ).toBe(false);

    // Succeeds across providers once Raj is reachable (or when verification is disabled).
    expect(
      resolveSegmentVoiceProfile(baseSetup({ provider: "pocket", audioVerification: readyRaj })).ok,
    ).toBe(true);
    expect(
      resolveSegmentVoiceProfile(
        baseSetup({
          provider: "voxcpm2",
          burmeseVoxCpm2Enabled: true,
          narratorVoice: makeVoice(8),
          audioVerification: readyRaj,
        }),
      ).ok,
    ).toBe(true);
    expect(
      resolveSegmentVoiceProfile(
        baseSetup({
          provider: "pocket",
          audioVerification: { engine: "raj", enabled: false, server: unreachableRaj.server },
        }),
      ).ok,
    ).toBe(true);
  });

  it("reports which Studio providers accept a seed for rerolling takes", () => {
    expect(isProviderSeedable("pocket")).toBe(true);
    expect(isProviderSeedable("voxcpm2")).toBe(true);
    expect(isProviderSeedable("voxcpm2-local")).toBe(true);
    expect(isProviderSeedable("howard")).toBe(true);
    expect(isProviderSeedable("athanlab")).toBe(false);
  });
});
