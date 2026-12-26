import type { ReactNode } from "react";
import { hydrate, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { lessonDetailQueryKey } from "@app/shared/serverQueryState";
import { ME_QUERY_KEY } from "../../../infra/client/auth/useAuth";
import type { MyLessonResult } from "../../../infra/client/library/myLessonsApi";
import type { AuthUser, OwnedLesson } from "../../../infra/db/types";
import { primeOwnedLessonDetails } from "../../../infra/lessons/queryKeys";
import { dehydrateGalleryFirstPage } from "../../../infra/worker/ssr/learnGallery";
import type { GalleryItem, Lesson } from "../types";

const fetchGalleryPage = vi.fn<(cursor: string) => Promise<unknown>>();
const findLessonBySlug = vi.fn<(slug: string) => Promise<Lesson | null>>();
const fetchMyLessonBySlug = vi.fn<(slug: string) => Promise<MyLessonResult>>();

vi.mock("../lib/lessons", () => ({
  fetchGalleryPage: (cursor: string) => fetchGalleryPage(cursor),
  findLessonBySlug: (slug: string) => findLessonBySlug(slug),
}));
vi.mock("../../../infra/client/library/myLessonsApi", () => ({
  fetchMyLessonBySlug: (slug: string) => fetchMyLessonBySlug(slug),
}));

const { lessonsInfiniteQueryOptions, useLesson, useLessonsInfinite } = await import("./useLessons");

function lesson(slug: string): Lesson {
  return {
    slug,
    title: slug,
    description: "",
    thumbnail: `lessons/${slug}/thumb.webp`,
    ne: `lessons/${slug}/lesson.ne`,
  };
}

/** A gallery page's cards: a playlist's, then one for each of these lessons. */
function cards(...shown: Lesson[]): GalleryItem[] {
  return [
    {
      kind: "playlist",
      playlist: { slug: "rust", title: "Rust", description: "", lessonCount: 3, thumbnail: null },
    },
    ...shown.map((each): GalleryItem => ({ kind: "lesson", lesson: each })),
  ];
}

function wrapper(queryClient: QueryClient) {
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("lesson gallery", () => {
  it("loads the newest d1 page first, not the bundled seed", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    fetchGalleryPage.mockResolvedValue({ items: cards(lesson("newest")), nextPage: "d1:1" });

    const gallery = renderHook(() => useLessonsInfinite(), { wrapper: wrapper(queryClient) });
    await waitFor(() => expect(gallery.result.current.isSuccess).toBe(true));

    expect(fetchGalleryPage).toHaveBeenCalledTimes(1);
    expect(fetchGalleryPage).toHaveBeenCalledWith("d1:0");
  });

  it("adopts the page 0 the route loader prefetched instead of fetching again", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    let resolvePage!: (page: unknown) => void;
    fetchGalleryPage.mockReturnValue(new Promise((resolve) => (resolvePage = resolve)));

    // The loader starts the request; the grid mounts while it is in flight.
    void queryClient.prefetchInfiniteQuery(lessonsInfiniteQueryOptions(queryClient));
    const gallery = renderHook(() => useLessonsInfinite(), { wrapper: wrapper(queryClient) });
    resolvePage({ items: cards(lesson("newest")), nextPage: "d1:1" });
    await waitFor(() => expect(gallery.result.current.isSuccess).toBe(true));

    expect(fetchGalleryPage).toHaveBeenCalledTimes(1);
    expect(gallery.result.current.data?.pages[0].items).toEqual(cards(lesson("newest")));
    // Primed like a fetch the grid made itself.
    expect(queryClient.getQueryData(lessonDetailQueryKey("newest"))).toEqual(lesson("newest"));
  });
});

describe("lesson gallery on a direct visit", () => {
  it("reads page 0 from the state the edge dehydrated, without fetching it", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const page = { items: cards(lesson("newest")), nextPage: "d1:1" };
    // What hydrateServerQueryState() adopts from the /learn document.
    hydrate(queryClient, JSON.parse(JSON.stringify(dehydrateGalleryFirstPage(page))));

    // The route loader's prefetch, then the grid mounting.
    await queryClient.prefetchInfiniteQuery(lessonsInfiniteQueryOptions(queryClient));
    const gallery = renderHook(() => useLessonsInfinite(), { wrapper: wrapper(queryClient) });

    expect(gallery.result.current.isSuccess).toBe(true);
    expect(gallery.result.current.data?.pages).toEqual([page]);
    expect(gallery.result.current.hasNextPage).toBe(true);
    expect(fetchGalleryPage).not.toHaveBeenCalled();
    // A card click resolves from cache, as after a fetch of its own.
    const detail = renderHook(() => useLesson("newest"), { wrapper: wrapper(queryClient) });
    expect(detail.result.current.data).toEqual(lesson("newest"));
    expect(findLessonBySlug).not.toHaveBeenCalled();
  });
});

describe("lesson detail cache seeding", () => {
  it("serves a detail query from the gallery page that already carried it", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    fetchGalleryPage.mockResolvedValue({ items: cards(lesson("a"), lesson("b")), nextPage: null });

    const gallery = renderHook(() => useLessonsInfinite(), { wrapper: wrapper(queryClient) });
    await waitFor(() => expect(gallery.result.current.isSuccess).toBe(true));

    // Rendering the detail route for a card in that list must not fetch: the
    // row is already in the cache under the detail key.
    const detail = renderHook(() => useLesson("b"), { wrapper: wrapper(queryClient) });

    expect(detail.result.current.isPending).toBe(false);
    expect(detail.result.current.data).toEqual(lesson("b"));
    expect(findLessonBySlug).not.toHaveBeenCalled();
  });

  it("still fetches a slug no list has supplied", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    findLessonBySlug.mockResolvedValue(lesson("unseeded"));

    const detail = renderHook(() => useLesson("unseeded"), { wrapper: wrapper(queryClient) });

    await waitFor(() => expect(detail.result.current.isSuccess).toBe(true));
    expect(findLessonBySlug).toHaveBeenCalledWith("unseeded");
  });

  it("serves a detail query hydrated from the server render", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    // What hydrateServerQueryState() leaves behind on a direct /learn/:slug visit.
    queryClient.setQueryData(lessonDetailQueryKey("ssr"), lesson("ssr"));

    const detail = renderHook(() => useLesson("ssr"), { wrapper: wrapper(queryClient) });

    expect(detail.result.current.isPending).toBe(false);
    expect(detail.result.current.data).toEqual(lesson("ssr"));
    expect(findLessonBySlug).not.toHaveBeenCalled();
  });
});

describe("owner draft playback", () => {
  const signedInOwner: AuthUser = {
    id: "user-1",
    email: "chan@example.com",
    name: "Chan",
    avatarUrl: null,
    username: "chan",
  };

  function ownedDraft(slug: string): OwnedLesson {
    return {
      id: "draft-id",
      slug,
      title: "Draft Lesson",
      description: "Under review",
      thumbnail: `media/lessons/draft-id/thumb.webp`,
      ne: `media/lessons/draft-id/draft-id.ne`,
      duration: "3:45",
      tags: ["rust"],
      authorUrl: "/learn/@chan",
      status: "draft",
      publishedAt: null,
    };
  }

  it("plays a draft immediately from My Library's primed cache without hitting the public API", () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    primeOwnedLessonDetails(queryClient, [ownedDraft("my-draft")]);

    const detail = renderHook(() => useLesson("my-draft"), { wrapper: wrapper(queryClient) });

    expect(detail.result.current.isPending).toBe(false);
    expect(detail.result.current.isDraft).toBe(true);
    expect(detail.result.current.data).toMatchObject({
      slug: "my-draft",
      title: "Draft Lesson",
      ne: "media/lessons/draft-id/draft-id.ne",
      authorUrl: "/learn/@chan",
    });
    expect(findLessonBySlug).not.toHaveBeenCalled();
    expect(fetchMyLessonBySlug).not.toHaveBeenCalled();
  });

  it("falls back to the owner-scoped by-slug API when an unseeded draft is opened directly by its owner", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData(ME_QUERY_KEY, signedInOwner);
    findLessonBySlug.mockResolvedValue(null);
    fetchMyLessonBySlug.mockResolvedValue({ status: "ok", lesson: ownedDraft("my-draft") });

    const detail = renderHook(() => useLesson("my-draft"), { wrapper: wrapper(queryClient) });

    await waitFor(() => expect(detail.result.current.isPending).toBe(false));
    expect(findLessonBySlug).toHaveBeenCalledWith("my-draft");
    expect(fetchMyLessonBySlug).toHaveBeenCalledWith("my-draft");
    expect(detail.result.current.isDraft).toBe(true);
    expect(detail.result.current.data).toMatchObject({
      slug: "my-draft",
      title: "Draft Lesson",
    });
  });

  it("keeps a draft hidden when the viewer is signed out or is not the owner", async () => {
    const signedOutClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    signedOutClient.setQueryData(ME_QUERY_KEY, null);
    findLessonBySlug.mockResolvedValue(null);

    const signedOutDetail = renderHook(() => useLesson("my-draft"), {
      wrapper: wrapper(signedOutClient),
    });

    await waitFor(() => expect(signedOutDetail.result.current.isPending).toBe(false));
    expect(signedOutDetail.result.current.data).toBeNull();
    expect(signedOutDetail.result.current.isDraft).toBe(false);
    expect(fetchMyLessonBySlug).not.toHaveBeenCalled();

    const otherUserClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    otherUserClient.setQueryData(ME_QUERY_KEY, { ...signedInOwner, id: "user-2", username: "ada" });
    fetchMyLessonBySlug.mockResolvedValue({ status: "not-found" });

    const otherUserDetail = renderHook(() => useLesson("my-draft"), {
      wrapper: wrapper(otherUserClient),
    });

    await waitFor(() => expect(otherUserDetail.result.current.isPending).toBe(false));
    expect(otherUserDetail.result.current.data).toBeNull();
    expect(otherUserDetail.result.current.isDraft).toBe(false);
  });
});
