import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import {
  fetchLocalVoxCpm2ServerModel,
  localVoxCpm2ServerReportOf,
  localVoxCpm2ServerUrl,
  registerLocalVoxCpm2Voice,
  rememberedLocalVoxCpm2Model,
  requestLocalVoxCpm2BatchSpeech,
  requestLocalVoxCpm2Speech,
  storeLocalVoxCpm2ServerUrl,
} from "./localServer";
import { VOXCPM2_LOCAL_DEFAULT_SERVER_URL, voxCpm2LocalServerUrlOf } from "./protocol";

type FetchMock = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("local VoxCPM2 server URL validation and storage", () => {
  it("accepts loopback origins only and stores custom ports", () => {
    expect(voxCpm2LocalServerUrlOf("http://127.0.0.1:8082")).toEqual({
      ok: true,
      url: "http://127.0.0.1:8082",
    });
    expect(voxCpm2LocalServerUrlOf("https://example.com").ok).toBe(false);
    expect(localVoxCpm2ServerUrl()).toBe(VOXCPM2_LOCAL_DEFAULT_SERVER_URL);

    storeLocalVoxCpm2ServerUrl("http://localhost:8092");
    expect(localVoxCpm2ServerUrl()).toBe("http://localhost:8092");

    storeLocalVoxCpm2ServerUrl(VOXCPM2_LOCAL_DEFAULT_SERVER_URL);
    expect(localVoxCpm2ServerUrl()).toBe(VOXCPM2_LOCAL_DEFAULT_SERVER_URL);
  });
});

describe("local VoxCPM2 HTTP client", () => {
  it("fetches and remembers the server model ID", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<FetchMock>(
        async () =>
          new Response(JSON.stringify({ data: [{ id: "VoxCPM2-mps" }] }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
      ),
    );

    await expect(fetchLocalVoxCpm2ServerModel("http://127.0.0.1:8082")).resolves.toBe(
      "VoxCPM2-mps",
    );
    expect(rememberedLocalVoxCpm2Model()).toBe("VoxCPM2-mps");
    expect(localVoxCpm2ServerReportOf(null, "offline")).toEqual({
      modelId: "VoxCPM2-mps",
      reachable: false,
      reason: "offline",
    });
  });

  it("registers a reference voice and synthesizes single and batched audio", async () => {
    const fetchSpy = vi
      .fn<FetchMock>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(new Uint8Array([82, 73, 70, 70]).buffer, {
          status: 200,
          headers: { "Content-Type": "audio/wav" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ wavs_base64: [btoa("RIFF"), btoa("RIFF")] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchSpy);

    await registerLocalVoxCpm2Voice("http://127.0.0.1:8082", {
      referenceSha256: "a".repeat(64),
      wavBase64: "UkVGRVJFTkNF",
      promptText: "မင်္ဂလာပါ။",
      denoise: true,
    });
    const single = await requestLocalVoxCpm2Speech("http://127.0.0.1:8082", {
      text: "စမ်းသပ်။",
      seed: 1,
      reference_sha256: "a".repeat(64),
      mode: "ultimate",
      quality: "hq",
      prompt_text: "မင်္ဂလာပါ။",
      denoise: true,
    });
    expect(single).toEqual(new Uint8Array([82, 73, 70, 70]));

    const batch = await requestLocalVoxCpm2BatchSpeech("http://127.0.0.1:8082", {
      texts: ["တစ်။", "နှစ်။"],
      seed: 1,
      reference_sha256: "a".repeat(64),
      mode: "v2",
      quality: "standard",
    });
    expect(batch).toHaveLength(2);
  });
});
