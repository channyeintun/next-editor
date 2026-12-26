import type { LoaderFunctionArgs } from "react-router";
import { afterAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { prefetchLearnSlugRouteView, router } from "./router";
import { whenCodeEditorLoaded } from "./components/codeEditorLoader";

vi.mock("./components/codeEditorLoader", () => ({
  whenCodeEditorLoaded: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
}));

vi.mock("../tube/src/lessonRouteLoaders", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../tube/src/lessonRouteLoaders")>()),
  loadLearnSlugRoute: vi.fn<() => Promise<{ default: () => null }>>(async () => ({
    default: () => null,
  })),
  prefetchLearnSlugView: vi.fn<(slug: string | undefined) => void>(),
}));

function loaderArgs(slug: string): LoaderFunctionArgs {
  return { params: { slug } } as unknown as LoaderFunctionArgs;
}

beforeEach(() => {
  vi.mocked(whenCodeEditorLoaded).mockClear();
});

afterAll(() => {
  router.dispose();
});

// Only the loader sees the slug, so it decides whether to download Monaco.
describe("/learn/:slug CodeEditor prefetch", () => {
  it("starts the CodeEditor import for a lesson", () => {
    prefetchLearnSlugRouteView(loaderArgs("intro-to-rust"));
    expect(whenCodeEditorLoaded).toHaveBeenCalledTimes(1);
  });

  it("does not start it for an author profile", () => {
    prefetchLearnSlugRouteView(loaderArgs("@alice"));
    expect(whenCodeEditorLoaded).not.toHaveBeenCalled();
  });

  it("does not start it from the route's lazy(), which every profile runs too", async () => {
    const route = router.routes.find((candidate) => candidate.path === "/learn/:slug");
    const lazy = route?.lazy;
    if (typeof lazy !== "function") throw new Error("/learn/:slug has no lazy() function");

    await lazy();
    expect(whenCodeEditorLoaded).not.toHaveBeenCalled();
  });
});
