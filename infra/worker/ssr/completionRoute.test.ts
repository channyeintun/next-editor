import { readFileSync } from "node:fs";
import { hydrate, QueryClient } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vite-plus/test";
import { SERVER_QUERY_STATE_ELEMENT_ID } from "../../../src/shared/serverQueryState";
import { getSharedCompletion } from "../../db/progressQueries";
import { completionHref, completionKey, type SharedCompletion } from "../../lessons/progress";
import type { Env } from "../env";
import app from "../index";

vi.mock("../../db/progressQueries", () => ({
  getSharedCompletion: vi.fn<typeof getSharedCompletion>(),
}));

const shell = readFileSync(new URL("../../../index.html", import.meta.url), "utf8");
const completion: SharedCompletion = {
  id: "shared-progress",
  kind: "playlist",
  username: "ada",
  title: 'Rust & "Go" $\'</script><i>',
  slug: "rust-go",
  lessonCount: 8,
  completedAt: Date.UTC(2026, 9, 12),
};

function serve() {
  const env = {
    PUBLIC_URL: "https://nexteditor.dev",
    DB: {} as D1Database,
    ASSETS: {
      fetch: async () =>
        new Response(shell, { headers: { "content-type": "text/html", etag: "shell" } }),
    } as unknown as Fetcher,
  } as Env;
  const request = new Request(`https://localhost${completionHref(completion.id)}?source=test`);
  return app.request(request, {}, env);
}

function readShare(html: string) {
  const script = html.split(`id="${SERVER_QUERY_STATE_ELEMENT_ID}">`)[1].split("</script>")[0];
  const client = new QueryClient();
  hydrate(client, JSON.parse(script));
  return client.getQueryData(completionKey(completion.id));
}

describe("completion document", () => {
  it("sets public social metadata and safely hydrates the same completion as the API", async () => {
    vi.mocked(getSharedCompletion).mockResolvedValueOnce(completion);
    const response = await serve();
    const html = await response.text();
    expect(response.status).toBe(200);
    expect(response.headers.has("etag")).toBe(false);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(html).toContain('<meta name="robots" content="noindex,nofollow"');
    expect(html).toContain(
      '<link rel="canonical" href="https://nexteditor.dev/completion/shared-progress"',
    );
    expect(html).toContain(
      'property="og:url" content="https://nexteditor.dev/completion/shared-progress"',
    );
    for (const prefix of ["og", "twitter"]) {
      expect(html).toContain(
        `"${prefix}:title" content="@ada completed Rust &amp; &quot;Go&quot; $'&lt;/script&gt;&lt;i&gt;"`,
      );
      expect(html).toContain(
        `"${prefix}:description" content="8 lessons completed on October 12, 2026."`,
      );
    }
    expect(html).not.toContain("</script><i>");
    expect(readShare(html)).toEqual(completion);
  });

  it("advertises the bundled completion image at its actual size on both social cards", async () => {
    vi.mocked(getSharedCompletion).mockResolvedValueOnce(completion);
    const html = await (await serve()).text();
    const png = readFileSync(new URL("../../../public/completion.png", import.meta.url));
    // The PNG's IHDR chunk carries its width and height in big-endian bytes.
    expect(png.toString("ascii", 12, 16)).toBe("IHDR");
    expect(html).toContain(`property="og:image:width" content="${png.readUInt32BE(16)}"`);
    expect(html).toContain(`property="og:image:height" content="${png.readUInt32BE(20)}"`);
    expect(html).toContain('property="og:image:type" content="image/png"');
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
    for (const prefix of ["og", "twitter"]) {
      expect(html).toContain(`"${prefix}:image" content="https://nexteditor.dev/completion.png"`);
      expect(html).toContain(`"${prefix}:image:alt" content="Completed on next-editor"`);
    }
    expect(html).not.toContain('content="https://nexteditor.dev/logo.png"');
  });

  it("sends a noindex 404 for a missing share", async () => {
    vi.mocked(getSharedCompletion).mockResolvedValueOnce(null);
    const response = await serve();
    const html = await response.text();
    expect(response.status).toBe(404);
    expect(html).toContain('<meta name="robots" content="noindex,nofollow"');
    expect(html).not.toContain("/completion.png");
    expect(readShare(html)).toBeNull();
  });

  it("leaves a failed read for the client to retry", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(getSharedCompletion).mockRejectedValueOnce(new Error("offline"));
    const response = await serve();
    const html = await response.text();
    log.mockRestore();
    expect(response.status).toBe(200);
    expect(html).toContain('<meta name="robots" content="noindex,nofollow"');
    expect(html).not.toContain(SERVER_QUERY_STATE_ELEMENT_ID);
  });
});
