import type { QueryClient } from "@tanstack/react-query";
import { lessonDetailQueryKey } from "../../src/shared/serverQueryState";
import type { OwnedLesson } from "../db/types";
import type { Lesson } from "./types";

// React Query keys for lesson and playlist data, and for the author profiles
// and search results that list lessons. tube's public reads and infra's
// owner-scoped reads and mutations share one QueryClient, and the mutations
// reach tube's queries by key prefix (a playlist edit invalidates
// playlistKeys.all, which covers tube's playlistKeys.detail). A key renamed on
// one side alone would silently stop that invalidation, so both sides build
// their keys here.

export const lessonKeys = {
  /** The prefix every lesson key below starts with: invalidating it reaches the
   *  public gallery and every lesson's detail as well as the owner's list. */
  all: ["lessons"] as const,
  /** The public gallery's pages of cards (tube's useLessonsInfinite): lessons,
   *  and playlists in place of the lessons they hold. */
  infinite: ["lessons", "infinite"] as const,
  /** The signed-in owner's lessons, drafts included (My Library). */
  mine: ["lessons", "mine"] as const,
  /** One of the signed-in owner's lessons by id (draft or published). Sits
   *  under `mine` so sign-out / account switch drops it with the rest. */
  ownedDetail: (lessonId: string | undefined) => ["lessons", "mine", lessonId] as const,
  /** Prefix of every owner-scoped lesson-by-slug lookup (`ownedBySlug`). */
  ownedBySlugPrefix: ["lessons", "mine", "by-slug"] as const,
  /** One of the signed-in owner's lessons by slug (draft or published). Sits
   *  under `mine` so sign-out / account switch drops it with the rest. */
  ownedBySlug: (slug: string | undefined) => ["lessons", "mine", "by-slug", slug] as const,
  /** One lesson by slug. The edge render pre-fills it, so it lives with that
   *  contract in src/shared/serverQueryState.ts. */
  detail: lessonDetailQueryKey,
};

export const playlistKeys = {
  /** The prefix every playlist key below starts with: invalidating it reaches them all. */
  all: ["playlists"] as const,
  /** The signed-in owner's playlists (My Library). */
  mine: ["playlists", "mine"] as const,
  /** The owner's playlists, each marked with whether it holds this lesson. */
  forLesson: (lessonId: string | undefined) =>
    ["playlists", "mine", "for-lesson", lessonId] as const,
  /** The prefix every playlistKeys.members key starts with. */
  allMembers: ["playlists", "members"] as const,
  /** Every member of one of the owner's playlists, unpublished ones included. */
  members: (playlistId: string | undefined) => ["playlists", "members", playlistId] as const,
  /** One public playlist by slug (tube's usePlaylist). */
  detail: (slug: string | undefined) => ["playlists", "detail", slug] as const,
};

export const authorKeys = {
  /** The prefix every author key below starts with. */
  all: ["authors"] as const,
  /** One author's public profile, with their published lessons (useAuthorProfile). */
  profile: (username: string | undefined) => ["authors", username] as const,
};

export const searchKeys = {
  /** The prefix every search key below starts with. */
  all: ["search"] as const,
  /** The lessons and authors matching one submitted query (useSearch). */
  query: (q: string) => ["search", q] as const,
};

export const progressKeys = {
  mine: ["progress", "mine"] as const,
  account: (userId: string | undefined) => ["progress", "mine", userId] as const,
};

/**
 * Private lesson data (drafts, playlist membership and learner progress).
 * Clear it on sign-out and account changes in infra/client/auth/useAuth.ts.
 * playlistKeys.forLesson sits under playlistKeys.mine.
 */
export const ownerScopedLessonQueryKeys = [
  lessonKeys.mine,
  playlistKeys.mine,
  playlistKeys.allMembers,
  progressKeys.mine,
] as const;

/**
 * Seed the detail cache from a list that already carries whole Lesson objects.
 * Every card in the gallery or a playlist holds exactly what the detail route
 * asks for, so clicking one should resolve from cache rather than re-fetching
 * the row the list just downloaded. Called from the list query functions (not
 * during render) so it covers every card without per-card wiring.
 */
export function primeLessonDetails(queryClient: QueryClient, lessons: readonly Lesson[]): void {
  for (const lesson of lessons) {
    queryClient.setQueryData(lessonKeys.detail(lesson.slug), lesson);
  }
}

/**
 * Seed the owner-scoped by-slug cache from My Library's list, so clicking a
 * draft (or published) card in My Library opens at once without a round trip,
 * while staying under `lessonKeys.mine` so sign-out drops it.
 */
export function primeOwnedLessonDetails(
  queryClient: QueryClient,
  lessons: readonly OwnedLesson[],
): void {
  for (const lesson of lessons) {
    queryClient.setQueryData(lessonKeys.ownedBySlug(lesson.slug), {
      status: "ok" as const,
      lesson,
    });
  }
}
