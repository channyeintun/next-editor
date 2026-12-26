import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { proxyOpenRouterResponses } from "./openrouterProxy";

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubUpstream() {
  const upstream = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(
    async () =>
      new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } }),
  );
  vi.stubGlobal("fetch", upstream);
  return upstream;
}

describe("proxyOpenRouterResponses", () => {
  it("forwards only OpenRouter's headers and keeps same-origin metadata private", async () => {
    const upstream = stubUpstream();

    await proxyOpenRouterResponses(
      new Request("https://nexteditor.dev/api/openrouter/responses", {
        method: "POST",
        body: "{}",
        headers: {
          Authorization: "Bearer sk-or-key",
          "Content-Type": "application/json",
          Accept: "text/event-stream",
          "HTTP-Referer": "https://nexteditor.dev",
          "X-OpenRouter-Title": "Next Editor",
          "x-openrouter-callmodel": "true",
          "X-Request-ID": "request-1",
          "X-Session-ID": "session-1",
          Cookie: "ne_session=secret",
          "CF-IPCountry": "MM",
        },
      }),
    );

    const sent = new Headers(upstream.mock.calls[0][1].headers);
    expect(Object.fromEntries(sent)).toEqual({
      authorization: "Bearer sk-or-key",
      "content-type": "application/json",
      accept: "text/event-stream",
      "http-referer": "https://nexteditor.dev",
      "x-openrouter-title": "Next Editor",
      "x-openrouter-callmodel": "true",
    });
  });
});
