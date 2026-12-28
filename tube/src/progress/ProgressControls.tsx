import { Link } from "react-router";
import { CloudUpload, Play, RefreshCw, Share } from "lucide-react";
import { completedLessons } from "../../../infra/lessons/progress";
import { lessonHref } from "../lib/links";
import type { Completion } from "./useCompletion";
import ProgressRing from "./ProgressRing";

// When there's space, each segment represents one lesson in playlist order.
// For longer lists use a continuous bar so a gap never swallows a segment.
export function ProgressMeter({ result }: { result: Completion }) {
  const { count, total, lessons, progress } = result;
  const segmented = total <= 36;
  const percent = (100 * count) / total;
  const label = `${count} of ${completedLessons(total)} completed`;
  return (
    <div>
      <div className="mb-2.5 flex items-center justify-between gap-2 text-[13px] font-medium tabular-nums">
        <span className="text-slate-300">
          <span className="text-white">
            {count} of {total}
          </span>{" "}
          {total === 1 ? "lesson" : "lessons"} completed
        </span>
        <span className="text-white">{Math.floor(percent)}%</span>
      </div>
      <div
        role="progressbar"
        aria-label="Playlist progress"
        aria-valuetext={label}
        aria-valuenow={count}
        aria-valuemax={total}
        className={`flex h-[5px] gap-[3px] overflow-hidden rounded-sm text-[#83e1c3] ${segmented ? "" : "bg-white/15"}`}
      >
        {segmented ? (
          lessons.map(({ slug }) => (
            <span
              key={slug}
              className={`flex-1 rounded-[1px] transition-colors ${progress.completed.has(slug) ? "bg-current" : "bg-white/15"}`}
            />
          ))
        ) : (
          <span
            className="rounded-sm bg-current motion-safe:transition-[width]"
            style={{ width: `${percent}%` }}
          />
        )}
      </div>
    </div>
  );
}

const primary =
  "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#f4f5f7] px-3 py-2.5 text-sm font-semibold text-[#10131b] transition-colors hover:bg-white disabled:opacity-60";

function ProgressAction({ result, compact = false }: { result: Completion; compact?: boolean }) {
  const { progress, complete, openShare, fromDevice, saveFromDevice } = result;
  const retry = progress.error && !progress.saving;
  const importing = fromDevice.length > 0;
  if (progress.loading || (!retry && !complete && !importing)) return null;
  const Icon = retry ? RefreshCw : complete ? Share : CloudUpload;
  const label = retry
    ? "Retry progress sync"
    : complete
      ? "Share completion"
      : `Save ${completedLessons(fromDevice.length)} from this device`;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={progress.saving}
      onClick={retry ? progress.retry : complete ? openShare : saveFromDevice}
      className={
        compact
          ? "inline-flex shrink-0 items-center gap-1.5 rounded-md bg-white/10 p-2 text-xs font-medium text-white transition-colors hover:bg-white/15 disabled:opacity-60 md:px-3"
          : primary
      }
    >
      <Icon size={compact ? 15 : 16} aria-hidden="true" />
      <span className={compact ? "hidden md:inline" : undefined}>
        {compact && importing && !retry ? "Save progress" : label}
      </span>
    </button>
  );
}

export function PlayerProgress({ result, playlist }: { result: Completion; playlist: boolean }) {
  return (
    <>
      {playlist && result.total > 0 && !result.complete && !result.progress.loading && (
        <span
          className={`shrink-0 items-center gap-1.5 text-xs font-medium tabular-nums text-slate-300 ${result.fromDevice.length || result.progress.error ? "hidden sm:inline-flex" : "inline-flex"}`}
          title={`${result.count} of ${result.total} lessons completed`}
        >
          <ProgressRing count={result.count} total={result.total} />
          <span className="max-sm:sr-only">
            {result.count}/{result.total}
          </span>
        </span>
      )}
      <ProgressAction result={result} compact />
    </>
  );
}

export function PlaylistProgress({ result, slug }: { result: Completion; slug: string }) {
  const { count, total, next, progress, fromDevice } = result;
  if (!total) return null;
  return (
    <section
      aria-label="Your progress"
      className="flex flex-col gap-4 md:w-[min(32%,320px)] md:shrink-0"
    >
      {progress.loading ? (
        <div
          className="h-[97px] animate-pulse rounded-lg bg-white/5"
          aria-label="Loading progress"
        />
      ) : (
        <>
          <ProgressMeter result={result} />
          <ProgressAction result={result} />
          {next && !progress.error && !fromDevice.length && (
            <Link to={lessonHref(next.slug, slug)} className={primary} title={next.title}>
              <Play size={14} fill="currentColor" aria-hidden="true" />
              {count ? "Continue" : "Start playlist"}
            </Link>
          )}
          {progress.error ? (
            <p role="alert" className="-mt-2 text-xs text-rose-300">
              Couldn’t sync progress.
            </p>
          ) : (
            !progress.user &&
            count > 0 && (
              <p className="-mt-2 text-center text-xs text-slate-400">Saved on this device</p>
            )
          )}
        </>
      )}
    </section>
  );
}
