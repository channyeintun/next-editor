// @vitest-environment node
import { describe, expect, it } from "vite-plus/test";
import type { SavedCustomVoice } from "../studio/tts/customVoices";
import { HOWARD_SERVER_NOT_REPORTED } from "../studio/tts/howard/server";
import {
  ATHANLAB_SETUP_INITIAL,
  isProviderSeedable,
  resolveSegmentVoiceProfile,
  type StudioTtsSetupState,
} from "./segmentTts";

function makeVoice(durationSec: number): SavedCustomVoice {
  const sampleRate = 24_000;
  return {
    id: "voice-1",
    name: "Author Voice",
    samples: new Float32Array(durationSec * sampleRate),
    sampleRate,
    sampleSha256: "abc123",
    createdAtIso: "2026-01-01T00:00:00.000Z",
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
  });

  it("enforces Raj 0.6B server reachability across every provider only when verification is enabled", () => {
    const unreachableRaj = {
      enabled: true,
      server: {
        reachable: false,
        modelId: null,
        reason: "Raj: no server answers at http://127.0.0.1:8081",
      },
    };
    const readyRaj = {
      enabled: true,
      server: { reachable: true, modelId: "Raj-0.6B-Q8_0.gguf", reason: null },
    };

    // Blocks Pocket-TTS, VoxCPM2, AthanLab, and Howard when Raj is enabled and unreachable.
    expect(
      resolveSegmentVoiceProfile(baseSetup({ provider: "pocket", rajVerification: unreachableRaj }))
        .ok,
    ).toBe(false);
    expect(
      resolveSegmentVoiceProfile(
        baseSetup({
          provider: "voxcpm2",
          burmeseVoxCpm2Enabled: true,
          narratorVoice: makeVoice(8),
          rajVerification: unreachableRaj,
        }),
      ).ok,
    ).toBe(false);
    expect(
      resolveSegmentVoiceProfile(
        baseSetup({
          provider: "howard",
          narratorVoice: makeVoice(8),
          howardServer: { reachable: true, modelId: "howard-q8", reason: null },
          rajVerification: unreachableRaj,
        }),
      ).ok,
    ).toBe(false);

    // Succeeds across providers once Raj is reachable (or when verification is disabled).
    expect(
      resolveSegmentVoiceProfile(baseSetup({ provider: "pocket", rajVerification: readyRaj })).ok,
    ).toBe(true);
    expect(
      resolveSegmentVoiceProfile(
        baseSetup({
          provider: "voxcpm2",
          burmeseVoxCpm2Enabled: true,
          narratorVoice: makeVoice(8),
          rajVerification: readyRaj,
        }),
      ).ok,
    ).toBe(true);
    expect(
      resolveSegmentVoiceProfile(
        baseSetup({
          provider: "pocket",
          rajVerification: { enabled: false, server: unreachableRaj.server },
        }),
      ).ok,
    ).toBe(true);
  });

  it("reports which Studio providers accept a seed for rerolling takes", () => {
    expect(isProviderSeedable("pocket")).toBe(true);
    expect(isProviderSeedable("voxcpm2")).toBe(true);
    expect(isProviderSeedable("howard")).toBe(true);
    expect(isProviderSeedable("athanlab")).toBe(false);
  });
});
