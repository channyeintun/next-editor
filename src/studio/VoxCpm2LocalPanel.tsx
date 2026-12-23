import { useEffect, useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import HoverRing from "../components/hoverRing/HoverRing";
import { copyTextToClipboard } from "../utils/clipboard";
import {
  fetchLocalVoxCpm2ServerModel,
  localVoxCpm2ServerReportOf,
  localVoxCpm2ServerUrl,
  rememberedLocalVoxCpm2Model,
  storeLocalVoxCpm2ServerUrl,
  type LocalVoxCpm2ServerReport,
} from "./tts/voxcpm2/localServer";
import { VOXCPM2_LOCAL_START_COMMAND, voxCpm2LocalServerUrlOf } from "./tts/voxcpm2/protocol";

/**
 * Local on-device VoxCPM2 server setup panel (`scripts/voxcpm2.sh` on
 * `http://127.0.0.1:8082`). Mirrors `HowardPanel.tsx` so authors on Apple
 * Silicon Macs (PyTorch MPS) or Linux CUDA machines can synthesize 48 kHz
 * multilingual narration locally with zero cold starts or GPU billing.
 */

const SETUP_GUIDE_URL =
  "https://github.com/channyeintun/next-editor/blob/main/docs/local-voxcpm2.md";
const MODEL_CARD_URL = "https://huggingface.co/openbmb/VoxCPM2";

const BUTTON_CLASS =
  "shrink-0 rounded-md bg-[#222d3b] px-2.5 py-1.5 text-[12px] font-bold uppercase tracking-[0.04em] text-[#8db8ef] transition-colors hover:bg-[#2a3a4d] disabled:cursor-not-allowed disabled:opacity-50";
const LINK_CLASS = "text-[#8db8ef] underline underline-offset-2 hover:text-sky-200";
const COPIED_NOTICE_MS = 2_000;

export interface VoxCpm2LocalPanelProps {
  disabled: boolean;
  onServerChange: (report: LocalVoxCpm2ServerReport) => void;
}

function StartCommand() {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_NOTICE_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <div className="space-y-1">
      <p>Run this in a terminal, then press Check:</p>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-md border border-slate-600 bg-[#151a22] px-2 py-1.5 font-mono text-[11px] text-slate-200">
          {VOXCPM2_LOCAL_START_COMMAND}
        </code>
        <button
          type="button"
          className={BUTTON_CLASS}
          onClick={() => void copyTextToClipboard(VOXCPM2_LOCAL_START_COMMAND).then(setCopied)}
        >
          <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
          <HoverRing />
        </button>
      </div>
      <p className="text-slate-400">
        Installs <span className="font-mono">voxcpm==2.0.3</span> into{" "}
        <span className="font-mono">~/.voxcpm2</span> and runs on CUDA, Apple Silicon MPS, or CPU.
      </p>
    </div>
  );
}

export default function VoxCpm2LocalPanel({ disabled, onServerChange }: VoxCpm2LocalPanelProps) {
  const [serverUrl, setServerUrl] = useState(localVoxCpm2ServerUrl);
  const [draft, setDraft] = useState(serverUrl);
  const [addressError, setAddressError] = useState<string | null>(null);
  const addressErrorId = useId();

  const server = useQuery({
    queryKey: ["studio", "voxcpm2-local", "server", serverUrl],
    queryFn: ({ signal }) => fetchLocalVoxCpm2ServerModel(serverUrl, signal),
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
    if (settled) onServerChange(localVoxCpm2ServerReportOf(liveModel, checkError));
  }, [settled, liveModel, checkError]);

  const check = () => {
    const parsed = voxCpm2LocalServerUrlOf(draft);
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
    storeLocalVoxCpm2ServerUrl(parsed.url);
    setServerUrl(parsed.url);
  };

  const keptModel = liveModel === null && settled ? rememberedLocalVoxCpm2Model() : null;

  return (
    <div className="mt-2 space-y-1.5 text-[12px] text-slate-300">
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
          aria-label="Local VoxCPM2 server address"
          aria-invalid={addressError !== null}
          aria-describedby={addressError !== null ? addressErrorId : undefined}
          className="min-w-0 flex-1 rounded-md border border-slate-500 bg-[#151a22] px-2 py-1.5 font-mono text-[12px] text-slate-200 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={disabled || server.isFetching}
          className={BUTTON_CLASS}
          title="Ask the local VoxCPM2 server on this computer which model it runs"
        >
          Check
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
          <p className="text-slate-400">Checking the local VoxCPM2 server…</p>
        ) : liveModel !== null ? (
          <p>
            VoxCPM2 is running here: <span className="font-mono text-slate-100">{liveModel}</span>
          </p>
        ) : (
          <>
            <p className="text-amber-300">{checkError}</p>
            {keptModel !== null ? (
              <p className="text-slate-400">
                Lessons already narrated with <span className="font-mono">{keptModel}</span> still
                render from the narration this browser kept.
              </p>
            ) : null}
          </>
        )}
      </div>
      {settled && !server.isFetching && liveModel === null ? <StartCommand /> : null}
      <p className="text-slate-400">
        <a href={MODEL_CARD_URL} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
          VoxCPM2
        </a>{" "}
        runs locally on this computer (
        <a href={SETUP_GUIDE_URL} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
          setup guide
        </a>
        ) across 30 languages at 48 kHz. Recordings and lesson text stay on this device.
      </p>
    </div>
  );
}
