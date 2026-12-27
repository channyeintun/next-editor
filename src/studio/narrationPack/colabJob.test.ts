import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { colabClient } from "./colabClient";
import { runColabJob, stopColabJob } from "./colabJob";
import {
  offlineNarrationStore,
  selectNarrationImportRunning,
  type OfflineNarrationApi,
} from "./offlineNarration";
import type { NarrationRequestPack } from "./requestPack";

const code = "51234." + "a".repeat(32);
const id = "b".repeat(24);
const pack = { dialogs: [{ lesson: "intro" }] } as NarrationRequestPack;
const progress = { id, phase: "running", total: 2, done: 1, parts: 1, message: "Working" };
const complete = { ...progress, phase: "complete", done: 2, parts: 2 };
const idle = { phase: "idle" };
const snapshot = () => offlineNarrationStore.getSnapshot().context;
const output = { imported: 1, alreadyCached: 0, ignored: 0, unusable: [], storageFailure: null };

function setup(...responses: unknown[]) {
  const fetch = vi.fn<(url: string, opts: RequestInit) => Promise<Response>>(async () => {
    const next = responses.shift();
    if (next === undefined) throw new Error("Unexpected call");
    return next instanceof Response ? next : Response.json(next);
  });
  vi.stubGlobal("fetch", fetch);
  const api = {
    exportBlockedReason: null,
    exportRequests: vi.fn<OfflineNarrationApi["exportRequests"]>(async () => ({
      pack,
      cacheUnavailable: null,
      lessonCount: 1,
      characterCount: 120,
      dialogCount: 2,
      cachedCount: 0,
    })),
    importAudio: vi.fn<OfflineNarrationApi["importAudio"]>(async (_, onProgress) => {
      onProgress(1);
      return output;
    }),
    coverageOf: vi.fn<OfflineNarrationApi["coverageOf"]>(),
  };
  return { api, fetch };
}

beforeEach(() => {
  offlineNarrationStore.trigger.reset();
  vi.useFakeTimers();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("automatic Colab narration", () => {
  it("uploads once to loopback, imports each part once, and keeps renders waiting until done", async () => {
    const { api, fetch } = setup(
      idle,
      progress,
      new Response("one"),
      complete,
      new Response("two"),
    );
    const task = runColabJob(api, ["intro"], code);
    await vi.advanceTimersByTimeAsync(0);
    expect(selectNarrationImportRunning(snapshot())).toBe(true);
    expect(api.importAudio).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[1]).toEqual([
      "http://127.0.0.1:51234/job",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(pack),
        credentials: "omit",
        redirect: "error",
        headers: expect.objectContaining({ Authorization: "Bearer " + "a".repeat(32) }),
      }),
    ]);
    await vi.advanceTimersByTimeAsync(5_000);
    await task;
    expect(fetch.mock.calls.map(([url]) => url.split("/").at(-1))).toEqual([
      "job",
      "job",
      "0",
      "job",
      "1",
    ]);
    expect(api.importAudio).toHaveBeenCalledTimes(2);
    expect(snapshot()).toMatchObject({ busy: null, importsEnded: 1, status: { tone: "ok" } });
    expect(snapshot().status?.text).toContain("2 of 2");
  });

  it("reconnects to a completed job without exporting or allocating", async () => {
    const { api, fetch } = setup(complete, new Response("one"), new Response("two"));
    await runColabJob(api, [], code, true);
    expect(api.exportRequests).not.toHaveBeenCalled();
    expect(fetch.mock.calls.every(([, opts]) => opts.method === "GET")).toBe(true);
    expect(snapshot().status?.text).toContain("2 of 2");
  });

  it("stops the active job after a checkpoint, including when the view has closed", async () => {
    const { api, fetch } = setup(progress, new Response("one"), progress, progress, {
      ...progress,
      phase: "stopped",
    });
    const task = runColabJob(api, [], code, true);
    await vi.advanceTimersByTimeAsync(0);
    stopColabJob();
    await vi.advanceTimersByTimeAsync(10_000);
    await task;
    expect(fetch.mock.calls[3][0]).toContain("/stop/" + id);
    expect(snapshot().status?.tone).toBe("warning");
    expect(api.importAudio).toHaveBeenCalledTimes(1);
  });

  it("does not contact arbitrary hosts, submit twice, or send requests to a busy helper", async () => {
    const { api, fetch } = setup(progress);
    expect(() => colabClient("https://example.com")).toThrow("pairing code");
    const task = runColabJob(api, ["intro"], code);
    await runColabJob(api, ["intro"], code);
    await task;
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(api.exportRequests).not.toHaveBeenCalled();
    expect(snapshot().status?.text).toContain("Reconnect");
  });

  it("does not allocate a GPU for cached narration", async () => {
    const { api, fetch } = setup(idle);
    api.exportRequests.mockResolvedValue({
      pack: null,
      cacheUnavailable: null,
      cachedCount: 2,
      dialogCount: 0,
      lessonCount: 1,
      characterCount: 0,
    });
    await runColabJob(api, ["intro"], code);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(snapshot().status?.text).toContain("already keeps");
  });

  it("reports an import failure and requests a stop to limit compute", async () => {
    const { api, fetch } = setup(progress, new Response("one"), progress);
    api.importAudio.mockResolvedValue({ ...output, imported: 0, storageFailure: "no space" });
    await runColabJob(api, [], code, true);
    expect(fetch.mock.calls[2][0]).toContain("/stop/" + id);
    expect(snapshot().status).toMatchObject({
      tone: "error",
      text: expect.stringContaining("no space"),
    });
  });
});
