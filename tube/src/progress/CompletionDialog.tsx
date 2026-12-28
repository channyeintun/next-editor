import { useId } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { Link2, X } from "lucide-react";
import ModalShell from "@app/components/ModalShell";
import CompletionCard from "./CompletionCard";
import ShareLinks from "./ShareLinks";
import { apiClient } from "../../../infra/client/apiClient";
import { signInUrl } from "../../../infra/client/auth/useAuth";
import {
  completionHref,
  type CompletionSnapshot,
  type CompletionTarget,
} from "../../../infra/lessons/progress";
import { playlistKeys, progressKeys } from "../../../infra/lessons/queryKeys";
import { REQUEST_TIMEOUT_MS } from "../lib/catalogRequest";
import { lessonHref, playlistHref } from "../lib/links";
import type { Progress } from "./useProgress";

const primary =
  "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-white disabled:opacity-60";

export default function CompletionDialog({
  target,
  title,
  lessonCount,
  progress,
  onDismiss,
}: {
  target: CompletionTarget;
  title: string;
  lessonCount: number;
  progress: Progress;
  onDismiss: () => void;
}) {
  const heading = useId();
  const client = useQueryClient();
  const { user } = progress;
  const playlist = target.kind === "playlist";
  const share = useMutation({
    mutationFn: async (userId: string) => {
      const { data } = await apiClient.post<CompletionSnapshot>(
        "/progress/share",
        { ...target, userId },
        { timeout: REQUEST_TIMEOUT_MS },
      );
      if (!data.id) throw new Error("No completion link");
      return { ...data, url: new URL(completionHref(data.id), window.location.origin).href };
    },
    onError: (error, userId) => {
      if (axios.isAxiosError(error) && [404, 409].includes(error.response?.status ?? 0)) {
        void client.invalidateQueries({ queryKey: progressKeys.account(userId) });
        if (playlist) void client.invalidateQueries({ queryKey: playlistKeys.detail(target.slug) });
      }
    },
  });
  return (
    <ModalShell centered labelledBy={heading} maxWidthClassName="max-w-xl" onDismiss={onDismiss}>
      <div className="overflow-y-auto px-4 pb-4 font-brand text-white sm:px-6 sm:pb-5">
        <div className="flex items-center justify-between py-3">
          <h2 id={heading} className="text-lg font-semibold tracking-tight">
            {playlist ? "Playlist complete" : "Lesson complete"}
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onDismiss}
            className="-mr-2 grid size-10 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
          >
            <X size={19} />
          </button>
        </div>
        <CompletionCard
          preview
          username={user?.username}
          title={share.data?.title ?? title}
          lessonCount={share.data?.lessonCount ?? lessonCount}
          completedAt={share.data?.completedAt}
        />
        {share.data ? (
          <ShareLinks url={share.data.url} title={share.data.title} />
        ) : (
          <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-7">
            {!user ? (
              <>
                <p className="text-pretty text-sm text-slate-300">
                  Progress is saved on this device. Sign in to save it to your account and share.
                </p>
                <a
                  className={primary}
                  href={signInUrl(playlist ? playlistHref(target.slug) : lessonHref(target.slug))}
                >
                  Sign in to share
                </a>
              </>
            ) : progress.error ? (
              <>
                <p role="alert" className="text-sm text-rose-300">
                  Couldn’t save your progress. Try again before sharing.
                </p>
                <button type="button" className={primary} onClick={progress.retry}>
                  Retry saving progress
                </button>
              </>
            ) : (
              <>
                <p className="text-pretty text-[13px] leading-5 text-slate-300">
                  Anyone with the link can see this card and your completion date.
                </p>
                <button
                  type="button"
                  className={primary}
                  disabled={share.isPending || progress.saving || progress.loading}
                  onClick={() => share.mutate(user.id)}
                >
                  <Link2 size={17} aria-hidden="true" />
                  {progress.saving
                    ? "Saving progress…"
                    : share.isPending
                      ? "Creating link…"
                      : "Create public link"}
                </button>
              </>
            )}
          </div>
        )}
        {share.isError && (
          <p role="alert" className="mt-3 text-sm text-rose-300">
            Couldn’t create a link. Refresh your progress and try again.
          </p>
        )}
      </div>
    </ModalShell>
  );
}
