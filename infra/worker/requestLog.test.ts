import { afterEach, expect, it, vi } from "vite-plus/test";
import type { Env } from "./env";
import app from "./index";

afterEach(() => {
  vi.restoreAllMocks();
});

it("logs request timing and status without query strings or client identifiers", async () => {
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  const origin = "https://nexteditor.dev";
  const response = await app.request(
    `${origin}/api/health?invite=private`,
    { headers: { Cookie: "ne_session=private", "X-Session-ID": "private" } },
    { PUBLIC_URL: origin } as Env,
  );

  expect(response.status).toBe(200);
  expect(log).toHaveBeenCalledExactlyOnceWith("request", {
    method: "GET",
    path: "/api/health",
    status: 200,
    durationMs: expect.any(Number),
  });
});
