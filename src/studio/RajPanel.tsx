import { useEffect, useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import HoverRing from "../components/hoverRing/HoverRing";
import { copyTextToClipboard } from "../utils/clipboard";
import { RAJ_SPACE_URL, RAJ_START_COMMAND, rajServerUrlOf } from "./tts/raj/protocol";
import {
  fetchRajServerModel,
  isRajVerificationEnabled,
  RAJ_SERVER_NOT_REPORTED,
  RAJ_VERIFICATION_OFF,
  rajServerReportOf,
  rajServerUrl,
  rememberedRajModel,
  storeRajServerUrl,
  storeRajVerificationEnabled,
  type RajServerReport,
  type RajVerificationState,
} from "./tts/raj/server";

/**
 * Optional, provider-agnostic audio verification toggle and local Raj 0.6B
 * server panel. Works with every Studio narration provider (Pocket-TTS,
 * Howard, VoxCPM2, AthanLab). Off by default: makes zero network requests
 * until the author turns verification on.
 */

const SETUP_GUIDE_URL =
  "https://github.com/channyeintun/next-editor/blob/main/docs/audio-verification-raj.md";

const BUTTON_CLASS =
  "shrink-0 rounded-md bg-[#222d3b] px-2.5 py-1.5 text-[12px] font-bold uppercase tracking-[0.04em] text-[#8db8ef] transition-colors hover:bg-[#2a3a4d] disabled:cursor-not-allowed disabled:opacity-50";
const LINK_CLASS = "text-[#8db8ef] underline underline-offset-2 hover:text-sky-200";
const COPIED_NOTICE_MS = 2_000;

export interface RajPanelProps {
  disabled: boolean;
  onChange: (state: RajVerificationState) => void;
}

function RajStartCommand() {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_NOTICE_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <div className="space-y-1">
      <p>Run this in a terminal, then press Check Raj:</p>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-md border border-slate-600 bg-[#151a22] px-2 py-1.5 font-mono text-[11px] text-slate-200">
          {RAJ_START_COMMAND}
        </code>
        <button
          type="button"
          className={BUTTON_CLASS}
          onClick={() => void copyTextToClipboard(RAJ_START_COMMAND).then(setCopied)}
        >
          <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
          <HoverRing />
        </button>
      </div>
      <p className="text-slate-400">
        The first run downloads Raj 0.6B (847 MB) and builds llama-server once. After that the same
        command starts it at once.
      </p>
    </div>
  );
}

function RajServerPanel({
  disabled,
  onServerChange,
}: {
  disabled: boolean;
  onServerChange: (report: RajServerReport) => void;
}) {
  const [serverUrl, setServerUrl] = useState(rajServerUrl);
  const [draft, setDraft] = useState(serverUrl);
  const [addressError, setAddressError] = useState<string | null>(null);
  const addressErrorId = useId();

  const server = useQuery({
    queryKey: ["studio", "raj", "server", serverUrl],
    queryFn: ({ signal }) => fetchRajServerModel(serverUrl, signal),
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: true,
  });

  const liveModel = server.status === "success" ? server.data : null;
  const checkError =
    server.status === "error"
      ? server.error instanceof Error
        ? server.error.message
        : String(server.error)
      : null;
  const settled = server.status !== "pending";

  useEffect(() => {
    if (settled) onServerChange(rajServerReportOf(liveModel, checkError));
  }, [settled, liveModel, checkError]);

  const check = () => {
    const parsed = rajServerUrlOf(draft);
    if (!parsed.ok) {
      setAddressError(parsed.error);
      return;
    }
    setAddressError(null);
    setDraft(parsed.url);
    if (parsed.url === serverUrl) {
      void server.refetch();
      return;
    }
    storeRajServerUrl(parsed.url);
    setServerUrl(parsed.url);
  };

  const keptModel = liveModel === null && settled ? rememberedRajModel() : null;

  return (
    <div className="mt-1.5 space-y-1.5 rounded-md border border-slate-700/80 bg-[#121720] p-2 text-[12px] text-slate-300">
      <form
        className="flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          check();
        }}
      >
        <input
          type="text"
          inputMode="url"
          spellCheck={false}
          autoComplete="off"
          value={draft}
          disabled={disabled}
          onChange={(event) => setDraft(event.target.value)}
          aria-label="Raj 0.6B server address"
          aria-invalid={addressError !== null}
          aria-describedby={addressError !== null ? addressErrorId : undefined}
          className="min-w-0 flex-1 rounded-md border border-slate-500 bg-[#151a22] px-2 py-1.5 font-mono text-[12px] text-slate-200 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={disabled || server.isFetching}
          className={BUTTON_CLASS}
          title="Ask the Raj 0.6B server on this computer which model it runs"
        >
          Check Raj
          <HoverRing />
        </button>
      </form>
      {addressError !== null ? (
        <p id={addressErrorId} role="alert" className="text-rose-300">
          {addressError}
        </p>
      ) : null}
      <div role="status">
        {server.isFetching ? (
          <p className="text-slate-400">Checking the Raj 0.6B server…</p>
        ) : liveModel !== null ? (
          <p>
            Raj is running here: <span className="font-mono text-slate-100">{liveModel}</span>
          </p>
        ) : (
          <>
            <p className="text-amber-300">{checkError}</p>
            {keptModel !== null ? (
              <p className="text-slate-400">
                Lessons already verified with <span className="font-mono">{keptModel}</span> still
                render from the narration this browser kept.
              </p>
            ) : null}
          </>
        )}
      </div>
      {settled && !server.isFetching && liveModel === null ? <RajStartCommand /> : null}
      <p className="text-slate-400">
        Each dialog is transcribed locally with{" "}
        <a href={RAJ_SPACE_URL} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
          Raj 0.6B
        </a>{" "}
        (
        <a href={SETUP_GUIDE_URL} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
          setup guide
        </a>
        ). On-device voices retry mismatches automatically; paid voices audit once without extra
        cost, and remaining mismatches appear in warnings.
      </p>
    </div>
  );
}

export default function RajPanel({ disabled, onChange }: RajPanelProps) {
  const [enabled, setEnabled] = useState(isRajVerificationEnabled);

  const toggle = (nextEnabled: boolean) => {
    setEnabled(nextEnabled);
    storeRajVerificationEnabled(nextEnabled);
    onChange(
      nextEnabled ? { enabled: true, server: RAJ_SERVER_NOT_REPORTED } : RAJ_VERIFICATION_OFF,
    );
  };

  return (
    <div className="mt-2 text-[12px] text-slate-300">
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={enabled}
          disabled={disabled}
          onChange={(event) => toggle(event.target.checked)}
          className="size-3.5 accent-sky-500 disabled:opacity-50"
        />
        <span>Verify audio with Raj 0.6B</span>
        <span className="text-slate-400">— optional</span>
      </label>
      {enabled ? (
        <RajServerPanel
          disabled={disabled}
          onServerChange={(server) => onChange({ enabled: true, server })}
        />
      ) : null}
    </div>
  );
}
