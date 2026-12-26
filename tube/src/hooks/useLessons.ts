import {
  infiniteQueryOptions,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useAuth } from "../../../infra/client/auth/useAuth";
import {
  fetchMyLessonBySlug,
  type MyLessonResult,
} from "../../../infra/client/library/myLessonsApi";
import { ownedLessonToLesson } from "../../../infra/db/types";
import { FIRST_GALLERY_PAGE, galleryLessons } from "../../../infra/lessons/galleryPages";
import { lessonKeys, primeLessonDetails } from "../../../infra/lessons/queryKeys";
import type { Lesson } from "../types";
import { fetchGalleryPage, findLessonBySlug } from "../lib/lessons";

// Paginated lesson gallery: D1-backed cards newest first — a playlist in place
// of the lessons it holds, each other published lesson on its own — with the
// bundled seed appended to the last page (see lib/lessons.ts). Overrides the queryClient-wide
// staleTime: Infinity default (tuned for the build-static seed alone) with a
// finite one here, since the D1 portion is live data other users publish to —
// without this, a tab left open would never see newly published lessons.
//
// Shared with the /learn route loader (src/router.tsx), which prefetches page 0
// while the route chunk is still loading. Both must build the same query, or
// the grid would fetch page 0 a second time. A direct visit usually needs
// neither fetch: the Worker dehydrates page 0 into the document
// (infra/worker/ssr/learnGallery.ts), so the query starts fresh.
export function lessonsInfiniteQueryOptions(queryClient: QueryClient) {
  return infiniteQueryOptions({
    queryKey: lessonKeys.infinite,
    queryFn: async ({ pageParam }) => {
      const page = await fetchGalleryPage(pageParam);
      primeLessonDetails(queryClient, galleryLessons(page.items));
      return page;
    },
    initialPageParam: FIRST_GALLERY_PAGE,
    getNextPageParam: (lastPage) => lastPage.nextPage,
    staleTime: 60_000,
  });
}

export function useLessonsInfinite() {
  const queryClient = useQueryClient();

  return useInfiniteQuery(lessonsInfiniteQueryOptions(queryClient));
}

// Single lesson by slug for the detail route. `data` is the lesson, or null
// when the slug doesn't match any lesson the caller may view (vs. isError for a
// fetch failure). Same live-data override as useLessonsInfinite above.
//
// Published lessons resolve from `lessonKeys.detail(slug)` (primed by the
// gallery/playlist/profile lists, dehydrated by the edge render, or fetched
// from GET /api/lessons/:slug). When a slug is not published, a signed-in owner
// can still play their own draft via `lessonKeys.ownedBySlug(slug)` (primed by
// My Library, dehydrated by the edge render for the owner, or fetched from
// GET /api/lessons/mine/by-slug/:slug), which sits under `lessonKeys.mine` so
// sign-out drops it automatically.
export function useLesson(slug: string | undefined) {
  const queryClient = useQueryClient();
  const cachedOwned = slug
    ? queryClient.getQueryData<MyLessonResult>(lessonKeys.ownedBySlug(slug))
    : undefined;
  const hasCachedOwnedLesson = cachedOwned?.status === "ok";

  const publicQuery = useQuery({
    queryKey: lessonKeys.detail(slug),
    queryFn: () => findLessonBySlug(slug!),
    enabled: Boolean(slug) && !hasCachedOwnedLesson,
    staleTime: 60_000,
  });

  const needsOwnerFallback =
    Boolean(slug) &&
    !hasCachedOwnedLesson &&
    !publicQuery.isPending &&
    !publicQuery.isError &&
    publicQuery.data === null;

  const {
    user,
    isSignedIn,
    isLoading: authLoading,
  } = useAuth({
    enabled: needsOwnerFallback,
  });

  const checkOwned = Boolean(slug) && (hasCachedOwnedLesson || (needsOwnerFallback && isSignedIn));
  const ownedQuery = useQuery({
    queryKey: lessonKeys.ownedBySlug(slug),
    queryFn: () => fetchMyLessonBySlug(slug!),
    enabled: checkOwned,
    staleTime: 60_000,
  });

  const ownedLesson = ownedQuery.data?.status === "ok" ? ownedQuery.data.lesson : null;
  const fallbackAuthorUrl = user?.username ? `/learn/@${user.username}` : undefined;
  const resolvedLesson: Lesson | null = ownedLesson
    ? ownedLessonToLesson(ownedLesson, fallbackAuthorUrl)
    : (publicQuery.data ?? null);

  const waitingOnPublic = Boolean(slug) && !hasCachedOwnedLesson && publicQuery.isPending;
  const waitingOnAuth = needsOwnerFallback && authLoading;
  const waitingOnOwned = checkOwned && ownedQuery.isPending;

  const isPending = Boolean(slug) && (waitingOnPublic || waitingOnAuth || waitingOnOwned);
  const isError =
    !isPending &&
    resolvedLesson === null &&
    (publicQuery.isError || (checkOwned && ownedQuery.isError));
  const data: Lesson | null | undefined =
    !slug || isPending || isError ? undefined : resolvedLesson;
  const isDraft = ownedLesson ? ownedLesson.status === "draft" : false;

  return {
    data,
    isDraft,
    isPending,
    isError,
    isSuccess: Boolean(slug) && !isPending && !isError,
  };
}
