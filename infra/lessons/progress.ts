/** The signed-in learner's private record. Counts let gallery cards stay lightweight. */
export interface LearnerProgress {
  userId: string;
  completed: string[];
  playlistCounts: Record<string, number>;
}

// Bound one POST /api/progress. The client splits larger imports across
// requests. Playlist totals and sharing always use every published member.
export const MAX_COMPLETIONS_PER_REQUEST = 100;

export interface CompletionTarget {
  kind: "playlist" | "lesson";
  slug: string;
}

/** Public fields only. A completion describes the content at the time of sharing. */
export interface SharedCompletion extends CompletionTarget {
  id: string;
  title: string;
  username: string;
  lessonCount: number;
  completedAt: number;
}

/** Return the saved card fields to the author of the link, including the server date. */
export type CompletionSnapshot = Pick<
  SharedCompletion,
  "id" | "title" | "lessonCount" | "completedAt"
>;

export function completionHref(id: string) {
  return `/completion/${encodeURIComponent(id)}`;
}

export function completionKey(id: string) {
  return ["completion", id] as const;
}

export function completionTitle(completion: SharedCompletion): string {
  return `@${completion.username} completed ${completion.title}`;
}

// All viewers and the social preview see the same date, even across time zones.
export function completionDate(completedAt: number): string {
  return new Date(completedAt).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function completedLessons(count: number): string {
  return `${count} ${count === 1 ? "lesson" : "lessons"}`;
}
