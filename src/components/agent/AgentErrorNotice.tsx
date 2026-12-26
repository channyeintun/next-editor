import { RefreshCw, TriangleAlert } from "lucide-react";

/** The agent's last error, with a Retry button when the failed run can be retried. */
export default function AgentErrorNotice({
  error,
  canRetry,
  isRetryDisabled,
  onRetry,
}: {
  error: string;
  canRetry: boolean;
  isRetryDisabled: boolean;
  onRetry: () => void;
}) {
  return (
    <div
      className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-400/25 bg-rose-400/5 p-3"
      role="alert"
    >
      <div className="flex min-w-0 flex-1 basis-64 items-start gap-2.5">
        <TriangleAlert aria-hidden="true" size={16} className="shrink-0 text-rose-300" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-rose-200">The agent hit an error</p>
          <pre className="mt-1 whitespace-pre-wrap wrap-anywhere font-sans text-xs leading-5 text-rose-200">
            {error}
          </pre>
          <p className="mt-1 text-xs text-slate-400">
            Try again. If it keeps failing, check the provider status or choose another model.
          </p>
        </div>
      </div>
      {canRetry ? (
        <div className="ml-auto flex justify-end">
          <button
            type="button"
            onClick={onRetry}
            disabled={isRetryDisabled}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/10 px-3 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw aria-hidden="true" size={14} />
            Retry
          </button>
        </div>
      ) : null}
    </div>
  );
}
