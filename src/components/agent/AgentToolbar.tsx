import { useRef, useState } from "react";
import { ChevronRight, KeyRound, LoaderCircle, Settings, SquarePen } from "lucide-react";
import type { ChatStatus } from "../../types/chat";
import HoverRing from "../hoverRing/HoverRing";

const STATUS_LABEL: Record<ChatStatus, string> = {
  idle: "Ready",
  streaming: "Streaming…",
  "running-tool": "Running tool…",
  "waiting-confirmation": "Permission required",
  done: "Done",
  error: "Error",
};

// Errors already have an alert in AgentErrorNotice.
const STATUS_ANNOUNCEMENT: Partial<Record<ChatStatus, string>> = {
  streaming: "Agent is working",
  "running-tool": "Agent is working",
  "waiting-confirmation": "The agent needs your permission to run a command",
  done: "Agent finished",
};

const actionClass =
  "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white disabled:cursor-not-allowed disabled:opacity-40";

function NewChat({ onReset }: { onReset: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  return (
    <div
      className="flex items-center gap-1"
      onKeyDown={(event) => {
        if (confirm && event.key === "Escape") {
          event.stopPropagation();
          setConfirm(false);
          buttonRef.current?.focus();
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setConfirm(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setConfirm(!confirm)}
        className={actionClass}
        aria-label={confirm ? "Cancel" : "New chat"}
        title={confirm ? "Cancel" : "New chat"}
      >
        {confirm ? (
          "Cancel"
        ) : (
          <>
            <SquarePen aria-hidden="true" size={15} />
            <span className="hidden @sm:inline">New chat</span>
          </>
        )}
        <HoverRing />
      </button>
      {confirm ? (
        <button
          type="button"
          className="h-8 rounded-lg bg-rose-400/10 px-2 text-xs font-semibold text-rose-300 hover:bg-rose-400/20"
          onClick={onReset}
        >
          Clear chat
        </button>
      ) : null}
    </div>
  );
}

export default function AgentToolbar({
  status,
  replay,
  keyHintId,
  canReset,
  onNewChat,
  onSettings,
}: {
  status: ChatStatus;
  replay: boolean;
  keyHintId?: string;
  canReset: boolean;
  onNewChat: () => void;
  onSettings: (target: "settings" | "key") => void;
}) {
  const working = status === "streaming" || status === "running-tool";
  return (
    <div className="flex min-h-10 items-center gap-1 px-2 pt-1 @sm:px-3">
      <span role="status" className="sr-only">
        {replay ? "" : (STATUS_ANNOUNCEMENT[status] ?? "")}
      </span>
      {keyHintId ? (
        <button
          type="button"
          onClick={() => onSettings("key")}
          aria-label="Add OpenRouter key"
          aria-haspopup="dialog"
          className="inline-flex h-8 min-w-0 items-center gap-1.5 rounded-lg px-1.5 text-xs font-medium text-indigo-200 transition-colors hover:bg-indigo-400/10 hover:text-white"
        >
          <KeyRound size={14} aria-hidden="true" className="shrink-0" />
          <span className="truncate">
            Add <span className="hidden @xs:inline">OpenRouter </span>key
          </span>
          <ChevronRight size={13} aria-hidden="true" className="hidden @xs:block" />
          <span id={keyHintId} className="sr-only">
            Add an OpenRouter API key in agent settings to send messages.
          </span>
        </button>
      ) : (
        <span className="flex min-w-0 items-center gap-2 px-2 text-xs font-medium text-slate-300">
          {working ? (
            <LoaderCircle aria-hidden="true" size={14} className="animate-spin text-indigo-300" />
          ) : (
            <span
              className={`size-1.5 shrink-0 rounded-full ${status === "error" ? "bg-rose-400" : status === "waiting-confirmation" ? "bg-amber-300" : replay ? "bg-slate-400" : "bg-emerald-400"}`}
            />
          )}
          <span className="truncate">
            {replay && status === "idle" ? "Replay" : STATUS_LABEL[status]}
          </span>
        </span>
      )}
      <div className="ml-auto flex shrink-0 items-center gap-1">
        {canReset ? <NewChat onReset={onNewChat} /> : null}
        <button
          data-tour="agent-settings"
          type="button"
          onClick={() => onSettings("settings")}
          className={actionClass}
          aria-label="Open agent settings"
          aria-haspopup="dialog"
          title="Agent settings"
        >
          <Settings aria-hidden="true" size={16} />
          <HoverRing />
        </button>
      </div>
    </div>
  );
}
