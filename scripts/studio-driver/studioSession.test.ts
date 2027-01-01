// @vitest-environment node
import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import type { StudioAutomationStatus } from "../../src/studio/studioWindowHandle.ts";
import { waitForReady } from "./studioSession.ts";

function pageWithStatus(status: Partial<StudioAutomationStatus>) {
  return {
    evaluate: async () => ({ lessons: { status: "ready" }, ...status }),
  } as unknown as Page;
}

describe("silent render readiness", () => {
  it("refuses an older site before a request could start a paid narrated render", async () => {
    const page = pageWithStatus({ ready: true, waitingFor: null, providerIsPaid: true });
    await expect(waitForReady(page, () => null, true)).rejects.toThrow(
      /does not support --no-audio/,
    );
    expect((await waitForReady(page, () => null)).ready).toBe(true);
  });

  it("can start while the chosen voice is still loading", async () => {
    const page = pageWithStatus({ ready: false, waitingFor: "a voice", noAudioWaitingFor: null });
    expect(await waitForReady(page, () => null, true)).toMatchObject({
      ready: true,
      waitingFor: null,
    });
  });
});
