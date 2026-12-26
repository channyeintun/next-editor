import { Check, ShieldCheck } from "lucide-react";
import type { ToolConfirmationRequest } from "../../agent/types";

/** Asks whether the agent may make a tool call that needs the user's permission. */
export default function ToolConfirmationCard({
  request,
  onResolve,
}: {
  request: ToolConfirmationRequest;
  onResolve: (approved: boolean) => void;
}) {
  return (
    <div
      role="alert"
      className="grid min-w-0 gap-2 rounded-xl border border-indigo-300/25 bg-indigo-300/5 p-2.5 @sm:grid-cols-[minmax(0,1fr)_auto]"
    >
      <div className="flex items-center gap-2 @sm:col-span-2">
        <ShieldCheck aria-hidden="true" size={16} className="shrink-0 text-indigo-300" />
        <span className="sr-only">Permission required</span>
        <p className="text-[13px] font-medium wrap-anywhere text-slate-100">
          Allow {request.toolName} to run this command?
        </p>
      </div>
      {/* Safari needs an explicit tab stop for scrolling a long command. */}
      <pre
        tabIndex={0}
        role="region"
        aria-label="Command to approve"
        className="editor-scrollbar max-h-16 overflow-auto overscroll-contain rounded-lg bg-[#10131b] px-3 py-1.5 font-mono text-xs leading-5 wrap-anywhere whitespace-pre-wrap text-slate-200"
      >
        {request.summary}
      </pre>
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => onResolve(false)}
          className="h-8 rounded-lg border border-slate-600 px-3 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/5 hover:text-white"
        >
          Deny
        </button>
        <button
          type="button"
          onClick={() => onResolve(true)}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-300 px-3 text-xs font-semibold text-slate-950 transition-colors hover:bg-indigo-200"
        >
          <Check size={14} aria-hidden="true" />
          Allow
        </button>
      </div>
    </div>
  );
}
