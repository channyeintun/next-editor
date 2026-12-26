import { useSelector } from "@xstate/store-react";
import {
  Activity,
  AppWindow,
  ArrowUpRight,
  Check,
  KeyRound,
  Laptop,
  Shield,
  X,
  type LucideIcon,
} from "lucide-react";
import { useId, useLayoutEffect, useRef } from "react";
import { getAgentStore, selectUsage } from "../../agent/agentStore";
import {
  getAgentCredentialStore,
  selectApiKey,
  selectCredentialStorage,
  selectPersistFailed,
} from "../../agent/credentials";
import type { CredentialStorage } from "../../agent/types";
import ModalShell from "../ModalShell";
import HoverRing from "../hoverRing/HoverRing";
import AgentMark from "./AgentMark";
import AgentModelPicker from "./AgentModelPicker";
import type { OpenRouterModelCatalog } from "./useOpenRouterModelCatalog";

export type SettingsTarget = "settings" | "model" | "key";

const STORAGE_OPTIONS: {
  id: CredentialStorage;
  label: string;
  description: string;
  Icon: LucideIcon;
}[] = [
  { id: "memory", label: "Memory only", description: "Forget on reload", Icon: Shield },
  {
    id: "session",
    label: "This tab",
    description: "Keep until you close the tab",
    Icon: AppWindow,
  },
  {
    id: "local",
    label: "This device",
    description: "Keep in this browser across visits",
    Icon: Laptop,
  },
];

function ApiKeySection({
  keyDraft,
  onKeyDraftChange,
  focusKey,
}: {
  keyDraft: string;
  onKeyDraftChange: (keyDraft: string) => void;
  focusKey: boolean;
}) {
  const credentialStore = getAgentCredentialStore();
  const apiKey = useSelector(credentialStore, (s) => selectApiKey(s.context));
  const persistFailed = useSelector(credentialStore, (s) => selectPersistFailed(s.context));
  const keyInputId = useId();
  const keyStatusId = `${keyInputId}-status`;
  const keyInputRef = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    if (focusKey) keyInputRef.current?.focus();
  }, [focusKey]);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const trimmed = keyDraft.trim();
        if (!trimmed) return;
        credentialStore.trigger.setApiKey({ apiKey: trimmed });
        onKeyDraftChange("");
        keyInputRef.current?.focus();
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <label htmlFor={keyInputId} className="text-sm font-semibold text-slate-100">
          API key
        </label>
        <a
          href="https://openrouter.ai/settings/keys"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded text-xs font-medium text-indigo-300 transition-colors hover:text-indigo-100"
        >
          Get OpenRouter key
          <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </div>
      <div className="mt-2 flex gap-2">
        <div className="relative min-w-0 flex-1">
          <KeyRound
            size={15}
            aria-hidden="true"
            className="pointer-events-none absolute top-3 left-3 text-slate-400"
          />
          <input
            ref={keyInputRef}
            id={keyInputId}
            name="api-key"
            type="password"
            autoComplete="off"
            spellCheck={false}
            aria-describedby={apiKey ? keyStatusId : undefined}
            value={keyDraft}
            onChange={(event) => onKeyDraftChange(event.target.value)}
            placeholder={apiKey ? "Paste to replace…" : "sk-or-v1-…"}
            className="h-10 w-full rounded-lg border border-slate-700 bg-[#10131b] pr-2 pl-9 font-mono text-xs text-slate-100 outline-hidden placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/15"
          />
        </div>
        <button
          type="submit"
          disabled={!keyDraft.trim()}
          className="h-10 rounded-lg bg-indigo-300 px-4 text-[13px] font-semibold text-slate-950 transition-colors hover:bg-indigo-200 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
        >
          Save
        </button>
      </div>
      <div className="mt-2 flex min-h-6 items-center justify-between gap-2 text-xs">
        {apiKey ? (
          <>
            <span className="inline-flex items-center gap-1.5 text-emerald-300">
              <Check size={14} aria-hidden="true" />
              {persistFailed ? "Using in memory" : "Key saved"}
            </span>
            <span id={keyStatusId} className="sr-only">
              {persistFailed ? "The key is in memory only." : "A key is saved."} Paste a new one to
              replace it.
            </span>
            <button
              type="button"
              onClick={() => {
                credentialStore.trigger.clear();
                keyInputRef.current?.focus();
              }}
              className="h-6 rounded px-1 font-medium text-rose-300 hover:bg-rose-400/10 hover:text-rose-200"
            >
              Clear
            </button>
          </>
        ) : (
          <span className="text-slate-400">Required to send messages.</span>
        )}
      </div>
    </form>
  );
}

function KeyStorageSection() {
  const credentialStore = getAgentCredentialStore();
  const credentialStorage = useSelector(credentialStore, (s) => selectCredentialStorage(s.context));
  const persistFailed = useSelector(credentialStore, (s) => selectPersistFailed(s.context));

  return (
    <fieldset className="mt-4 min-w-0 md:mt-5">
      <legend className="text-sm font-semibold text-slate-100">Remember key</legend>
      <div className="mt-2.5 grid gap-1.5 md:gap-2">
        {STORAGE_OPTIONS.map(({ id, label, description, Icon }) => (
          <label
            key={id}
            className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-white/1.5 px-3 py-2 transition-colors hover:bg-white/5 md:py-2.5 has-checked:border-indigo-400/60 has-checked:bg-indigo-400/10 has-focus-visible:outline-2 has-focus-visible:outline-indigo-300"
          >
            <Icon
              size={17}
              aria-hidden="true"
              className={`shrink-0 ${credentialStorage === id ? "text-indigo-300" : "text-slate-400"}`}
            />
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-medium text-slate-100">{label}</span>
              <span className="mt-0.5 block text-xs text-slate-400">{description}</span>
            </span>
            <input
              type="radio"
              name="agent-credential-storage"
              className="size-4 shrink-0 appearance-none rounded-full border border-slate-500 outline-hidden checked:border-[5px] checked:border-indigo-300 forced-colors:appearance-auto"
              checked={credentialStorage === id}
              onChange={() => credentialStore.trigger.setStorage({ storage: id })}
            />
          </label>
        ))}
      </div>
      <p role="status" className="text-xs text-amber-300">
        {persistFailed ? (
          <span className="mt-2 block">
            This browser blocked saving, so the key will be forgotten when you reload.
          </span>
        ) : null}
      </p>
    </fieldset>
  );
}

function SessionUsage() {
  const usage = useSelector(getAgentStore(), (s) => selectUsage(s.context));
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-white/10 bg-[#12151d] px-5 py-3 text-xs text-slate-400 sm:px-6">
      <span className="inline-flex items-center gap-2">
        <Activity size={15} aria-hidden="true" />
        Session tokens
      </span>
      <div className="ml-auto flex gap-4 tabular-nums">
        <span>
          <strong className="font-medium text-slate-200">
            {usage.inputTokens.toLocaleString()}
          </strong>{" "}
          input
        </span>
        <span>
          <strong className="font-medium text-slate-200">
            {usage.outputTokens.toLocaleString()}
          </strong>{" "}
          output
        </span>
      </div>
    </div>
  );
}

/** The caller owns the search and key drafts so they survive closing and reopening. */
export default function AgentSettingsDialog({
  target = "settings",
  modelCatalog,
  modelQuery,
  onModelQueryChange,
  keyDraft,
  onKeyDraftChange,
  onClose,
}: {
  target?: SettingsTarget;
  modelCatalog: OpenRouterModelCatalog;
  modelQuery: string;
  onModelQueryChange: (query: string) => void;
  keyDraft: string;
  onKeyDraftChange: (keyDraft: string) => void;
  onClose: () => void;
}) {
  const titleId = useId();

  return (
    <ModalShell centered maxWidthClassName="max-w-3xl" labelledBy={titleId} onDismiss={onClose}>
      <div className="flex shrink-0 items-center gap-3 border-b border-white/10 px-5 py-3.5 sm:px-6">
        <AgentMark size={26} />
        <h2 id={titleId} className="font-brand text-lg font-semibold tracking-tight text-slate-50">
          Agent settings
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="-mr-1.5 ml-auto inline-flex size-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white"
          aria-label="Close settings"
        >
          <X size={18} aria-hidden="true" />
          <HoverRing />
        </button>
      </div>
      <div className="editor-scrollbar overflow-y-auto overscroll-contain scheme-dark">
        <div className="grid divide-y divide-white/10 md:grid-cols-[0.95fr_1.05fr] md:divide-x md:divide-y-0">
          <div className="min-w-0 p-4 md:p-6">
            <ApiKeySection
              keyDraft={keyDraft}
              onKeyDraftChange={onKeyDraftChange}
              focusKey={target === "key"}
            />
            <KeyStorageSection />
          </div>
          <div className="min-w-0 p-4 md:p-6">
            <AgentModelPicker
              catalog={modelCatalog}
              query={modelQuery}
              onQueryChange={onModelQueryChange}
              focusSearch={target === "model"}
            />
          </div>
        </div>
        <SessionUsage />
      </div>
    </ModalShell>
  );
}
