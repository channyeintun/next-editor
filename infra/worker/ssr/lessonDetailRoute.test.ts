import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { getLiveSession, getOwnedLessonBySlug } from "../../db/queries";
import type { LessonRow, UserRow } from "../../db/types";
import type { Lesson } from "../../lessons/types";
import type { Env } from "../env";
import app from "../index";
import { findPublishedLessonBySlug } from "../lessonCatalog";
import { serveLessonDetailDocument } from "./lessonDetailRoute";

vi.mock("../lessonCatalog", () => ({
  findPublishedLessonBySlug: vi.fn<(env: Env, slug: string) => Promise<Lesson | null>>(),
}));
vi.mock("../../db/queries", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../db/queries")>()),
  getLiveSession: vi.fn<() => Promise<{ user: UserRow; signedInAt: number } | null>>(),
  getOwnedLessonBySlug: vi.fn<() => Promise<LessonRow | null>>(),
}));

const INDEX_HTML = readFileSync(
  fileURLToPath(new URL("../../../index.html", import.meta.url)),
  "utf8",
);

const LESSON: Lesson = {
  slug: "rust-ownership",
  title: "Ownership & Borrowing",
  description: "Move semantics and borrows.",
  thumbnail: "media/lessons/abc/thumb.webp",
  ne: "media/lessons/abc/lesson.ne",
  duration: "12:30",
  tags: ["rust"],
  author: "Chan Nyein Tun",
  authorUrl: "/learn/@chan",
  publishedAt: "2026-07-20",
};

const assetsFetch = vi.fn<(request: Request) => Promise<Response>>();

function shellResponse(): Response {
  return new Response(INDEX_HTML, {
    headers: { "content-type": "text/html; charset=utf-8", etag: '"shell"' },
  });
}

function env(): Env {
  return {
    ASSETS: { fetch: assetsFetch } as unknown as Fetcher,
    PUBLIC_URL: "https://nexteditor.dev",
  } as Env;
}

function serve(slug: string): Promise<Response> {
  return serveLessonDetailDocument(
    env(),
    new Request(`https://nexteditor.dev/learn/${slug}`),
    slug,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  assetsFetch.mockImplementation(async () => shellResponse());
});

describe("lesson detail route", () => {
  it("looks the lesson up while the shell is still being fetched", async () => {
    let releaseShell!: (response: Response) => void;
    assetsFetch.mockReturnValue(
      new Promise<Response>((resolve) => {
        releaseShell = resolve;
      }),
    );
    vi.mocked(findPublishedLessonBySlug).mockResolvedValue(LESSON);

    const pending = serve(LESSON.slug);
    await Promise.resolve();

    // Both waits have started before either has finished.
    expect(assetsFetch).toHaveBeenCalledTimes(1);
    expect(findPublishedLessonBySlug).toHaveBeenCalledWith(expect.anything(), LESSON.slug);

    releaseShell(shellResponse());
    const response = await pending;
    const document = await response.text();

    expect(response.status).toBe(200);
    expect(document).toContain("<title>Ownership &amp; Borrowing | Next Editor</title>");
    expect(document).toContain(
      '<link rel="canonical" href="https://nexteditor.dev/learn/rust-ownership"',
    );
  });

  it("answers an unknown slug with the shell as a noindex 404", async () => {
    vi.mocked(findPublishedLessonBySlug).mockResolvedValue(null);

    const response = await serve("no-such-lesson");
    const document = await response.text();

    expect(response.status).toBe(404);
    expect(document).toContain('<meta name="robots" content="noindex,follow" />');
  });

  it("serves the untouched shell when the lookup fails, never a 404", async () => {
    const failure = new Error("D1_ERROR: network connection lost");
    vi.mocked(findPublishedLessonBySlug).mockRejectedValue(failure);

    const response = await serve(LESSON.slug);

    expect(response.status).toBe(200);
    expect(response.headers.get("etag")).toBe('"shell"');
    expect(await response.text()).toBe(INDEX_HTML);
    expect(console.error).toHaveBeenCalledWith(
      "Lesson detail SSR failed",
      { slug: LESSON.slug },
      failure,
    );
  });

  it.each(["/learn/@chan", "/learn/%40chan"])(
    "serves %s the app shell from / without a redirect or a lesson lookup",
    async (path) => {
      assetsFetch.mockImplementation(async (request) =>
        new URL(request.url).pathname === "/"
          ? shellResponse()
          : new Response(null, { status: 307, headers: { location: "/learn/%40chan" } }),
      );

      const response = await app.request(`https://nexteditor.dev${path}`, {}, env());

      expect(assetsFetch.mock.calls.map(([request]) => request.url)).toEqual([
        "https://nexteditor.dev/",
      ]);
      expect(response.status).toBe(200);
      expect(await response.text()).toBe(INDEX_HTML);
      expect(findPublishedLessonBySlug).not.toHaveBeenCalled();
    },
  );

  // A browser can hold the plain shell from a visit whose lookup failed. If
  // its validators reached Static Assets, the 304 would keep that copy.
  it("asks for the shell without the browser's validators and decorates it", async () => {
    assetsFetch.mockImplementation(async (request) =>
      request.headers.has("if-none-match") || request.headers.has("if-modified-since")
        ? new Response(null, { status: 304, headers: { etag: '"shell"' } })
        : shellResponse(),
    );
    vi.mocked(findPublishedLessonBySlug).mockResolvedValue(LESSON);

    const response = await serveLessonDetailDocument(
      env(),
      new Request(`https://nexteditor.dev/learn/${LESSON.slug}`, {
        headers: {
          "if-none-match": '"shell"',
          "if-modified-since": "Sat, 10 Oct 2026 00:00:00 GMT",
        },
      }),
      LESSON.slug,
    );

    const [request] = assetsFetch.mock.calls[0];
    expect(request.headers.has("if-none-match")).toBe(false);
    expect(request.headers.has("if-modified-since")).toBe(false);
    expect(response.status).toBe(200);
    expect(await response.text()).toContain(
      "<title>Ownership &amp; Borrowing | Next Editor</title>",
    );
  });

  it("serves a signed-in owner's unpublished draft at /learn/:slug as private 200 and hides it from others", async () => {
    vi.mocked(findPublishedLessonBySlug).mockResolvedValue(null);
    vi.mocked(getLiveSession).mockResolvedValue({
      user: { id: "owner-1", username: "chan" } as UserRow,
      signedInAt: 1,
    });
    vi.mocked(getOwnedLessonBySlug).mockImplementation(async (_db, slug, ownerId) =>
      slug === "my-draft" && ownerId === "owner-1"
        ? ({
            id: "draft-1",
            slug: "my-draft",
            owner_id: "owner-1",
            title: "My Draft Lesson",
            description: "Reviewing draft",
            thumbnail: "media/lessons/draft-1/thumb.webp",
            ne: "media/lessons/draft-1/draft-1.ne",
            duration: "4:00",
            tags: null,
            author: "Chan",
            author_url: "/learn/@chan",
            status: "draft",
            published_at: null,
            created_at: 1,
            updated_at: 1,
          } satisfies LessonRow)
        : null,
    );

    const withDbEnv = { ...env(), DB: {} as D1Database };

    const ownerResponse = await serveLessonDetailDocument(
      withDbEnv,
      new Request("https://nexteditor.dev/learn/my-draft", {
        headers: { cookie: "__Host-ne_session=owner-session" },
      }),
      "my-draft",
    );
    const ownerDocument = await ownerResponse.text();
    expect(ownerResponse.status).toBe(200);
    expect(ownerResponse.headers.get("cache-control")).toBe("private, no-store");
    expect(ownerResponse.headers.get("content-security-policy")).toBe("frame-ancestors 'self'");
    expect(ownerDocument).toContain("<title>My Draft Lesson | Next Editor</title>");
    expect(ownerDocument).toContain('<meta name="robots" content="noindex,nofollow" />');

    // A signed-in non-owner gets the same 404 as an unknown slug.
    vi.mocked(getLiveSession).mockResolvedValueOnce({
      user: { id: "other-user", username: "ada" } as UserRow,
      signedInAt: 1,
    });
    const nonOwnerResponse = await serveLessonDetailDocument(
      withDbEnv,
      new Request("https://nexteditor.dev/learn/my-draft", {
        headers: { cookie: "__Host-ne_session=other-session" },
      }),
      "my-draft",
    );
    expect(nonOwnerResponse.status).toBe(404);
  });
});
