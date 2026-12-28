import { createContext, useContext, type ReactNode } from "react";
import ProgressRing, { CompletionCheck } from "./ProgressRing";
import { useProgress, type Progress } from "./useProgress";

// The gallery, search results and playlist share a single observer per page.
// Cards only read the two fields needed to show their status.
export const CardProgress = createContext<Pick<Progress, "completed" | "playlistCounts">>({
  completed: new Set(),
  playlistCounts: {},
});

export function GalleryProgress({ children }: { children: ReactNode }) {
  const progress = useProgress();
  return <CardProgress value={progress}>{children}</CardProgress>;
}

// Describe progress on the focusable title without changing its link name.
export function useCardProgress(slug: string, playlistSize?: number) {
  const { completed, playlistCounts } = useContext(CardProgress);
  const total = playlistSize ?? 1;
  const count = playlistSize === undefined ? Number(completed.has(slug)) : playlistCounts[slug];
  // A playlist edit can leave an older count alongside a newer catalog card.
  if (!(count > 0 && count <= total)) return null;

  const done = count === total;
  return {
    inProgress: !done,
    description: done ? "Completed" : `${count} of ${total} lessons completed`,
    badge: (
      <span
        aria-hidden="true"
        title={done ? "Completed" : undefined}
        className={`mt-0.5 inline-flex shrink-0 items-center gap-1.5 text-xs font-medium tabular-nums text-slate-300 ${done ? "" : "ml-auto"}`}
      >
        {done ? (
          <CompletionCheck />
        ) : (
          <>
            <ProgressRing count={count} total={total} />
            {count} / {total}
          </>
        )}
      </span>
    ),
  };
}
