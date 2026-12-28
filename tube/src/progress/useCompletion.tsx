import { useState } from "react";
import type { Lesson, Playlist } from "../types";
import CompletionDialog from "./CompletionDialog";
import { useProgress } from "./useProgress";

/** The same finish line in the player and on the playlist page. */
export function useCompletion(item: Playlist | Lesson, enabled = true) {
  const progress = useProgress(enabled);
  const playlist = "lessons" in item ? item : null;
  const lessons = "lessons" in item ? item.lessons : [item];
  const remaining = lessons.filter(({ slug }) => !progress.completed.has(slug));
  const total = lessons.length;
  const count = total - remaining.length;
  const complete = enabled && total > 0 && count === total;
  const fromDevice = remaining.map(({ slug }) => slug).filter(progress.hasGuestFinish);
  const key = JSON.stringify([progress.user?.id, playlist ? "playlist" : "lesson", item.slug]);
  const [openFor, setOpenFor] = useState<string | null>(null);

  // When the last missing lesson is in the middle, let the learner see
  // their result instead of auto-playing a lesson they've already finished.
  function finish(slug: string) {
    if (!enabled || progress.completed.has(slug)) return false;
    progress.record(slug, playlist?.slug);
    if (remaining.length !== 1 || remaining[0].slug !== slug) return false;
    setOpenFor(key);
    return true;
  }

  return {
    progress,
    complete,
    count,
    total,
    lessons,
    next: remaining[0],
    finish,
    openShare: () => setOpenFor(key),
    fromDevice,
    saveFromDevice: () => {
      progress.importGuest(fromDevice);
      if (fromDevice.length === remaining.length) setOpenFor(key);
    },
    dialog:
      complete && openFor === key ? (
        <CompletionDialog
          key={key}
          title={item.title}
          lessonCount={total}
          target={{ kind: playlist ? "playlist" : "lesson", slug: item.slug }}
          progress={progress}
          onDismiss={() => setOpenFor(null)}
        />
      ) : null,
  };
}

export type Completion = ReturnType<typeof useCompletion>;
