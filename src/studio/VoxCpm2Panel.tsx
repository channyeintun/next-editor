import { useId, useState } from "react";
import { storeVoxCpm2Options, type VoxCpm2SynthesisOptions } from "./tts/voxcpm2/options";
import {
  isValidVoxCpm2LoraId,
  isVoxCpm2CloningMode,
  isVoxCpm2Quality,
} from "./tts/voxcpm2/protocol";

/**
 * Compact VoxCPM2 synthesis controls shared between Modal and on-device
 * VoxCPM2 in both `/studio` and `/narration-edit`.
 *
 * Defaults to classic `v1` + `standard` + `denoiseReference: false` + no LoRA
 * so existing cached Burmese takes remain cache hits until the author opts in.
 */

export interface VoxCpm2PanelProps {
  options: VoxCpm2SynthesisOptions;
  disabled: boolean;
  selectedVoiceHasTranscript: boolean;
  onChange: (next: VoxCpm2SynthesisOptions) => void;
}

export default function VoxCpm2Panel({
  options,
  disabled,
  selectedVoiceHasTranscript,
  onChange,
}: VoxCpm2PanelProps) {
  const [loraDraft, setLoraDraft] = useState(options.loraId ?? "");
  const [loraError, setLoraError] = useState<string | null>(null);
  const modeId = useId();
  const qualityId = useId();
  const loraIdInput = useId();
  const loraErrorId = useId();

  const update = (patch: Partial<VoxCpm2SynthesisOptions>) => {
    const next: VoxCpm2SynthesisOptions = { ...options, ...patch };
    storeVoxCpm2Options(next);
    onChange(next);
  };

  const applyLora = (raw: string) => {
    setLoraDraft(raw);
    const trimmed = raw.trim();
    if (!trimmed) {
      setLoraError(null);
      if (options.loraId !== null) update({ loraId: null });
      return;
    }
    if (!isValidVoxCpm2LoraId(trimmed)) {
      setLoraError('Use lowercase letters, digits, ".", "_", or "-" (e.g. burmese-dev-v1).');
      return;
    }
    setLoraError(null);
    if (options.loraId !== trimmed) update({ loraId: trimmed });
  };

  return (
    <div className="mt-2 space-y-1.5 rounded-lg border border-slate-700/80 bg-[#121720] p-2 text-[12px] text-slate-300">
      <div className="flex flex-wrap items-center gap-2">
        <label
          htmlFor={modeId}
          className="shrink-0 text-[11px] font-bold uppercase tracking-[0.04em] text-slate-400"
        >
          Mode
        </label>
        <select
          id={modeId}
          value={options.mode}
          disabled={disabled}
          onChange={(event) => {
            if (isVoxCpm2CloningMode(event.target.value)) {
              update({ mode: event.target.value });
            }
          }}
          className="min-w-0 flex-1 rounded-md border border-slate-600 bg-[#151a22] px-2 py-1 font-mono text-[11px] text-slate-200 disabled:opacity-50"
        >
          <option value="v1">Classic v1 (keeps cached takes · CFG 2.0)</option>
          <option value="v2">Controllable v2 (concise prompt · CFG 2.4)</option>
          <option value="ultimate">Ultimate Cloning (audio continuation · CFG 2.4)</option>
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label
          htmlFor={qualityId}
          className="shrink-0 text-[11px] font-bold uppercase tracking-[0.04em] text-slate-400"
        >
          Quality
        </label>
        <select
          id={qualityId}
          value={options.quality}
          disabled={disabled}
          onChange={(event) => {
            if (isVoxCpm2Quality(event.target.value)) {
              update({ quality: event.target.value });
            }
          }}
          className="min-w-0 flex-1 rounded-md border border-slate-600 bg-[#151a22] px-2 py-1 font-mono text-[11px] text-slate-200 disabled:opacity-50"
        >
          <option value="standard">Standard (10 steps)</option>
          <option value="hq">High detail (16 steps)</option>
        </select>
      </div>

      <label className="flex items-center gap-2 text-[12px] text-slate-300">
        <input
          type="checkbox"
          checked={options.denoiseReference}
          disabled={disabled}
          onChange={(event) => update({ denoiseReference: event.target.checked })}
          className="size-3.5 accent-sky-500 disabled:opacity-50"
        />
        Clean noisy reference (ZipEnhancer)
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <label
          htmlFor={loraIdInput}
          className="shrink-0 text-[11px] font-bold uppercase tracking-[0.04em] text-slate-400"
        >
          LoRA
        </label>
        <input
          id={loraIdInput}
          type="text"
          spellCheck={false}
          autoComplete="off"
          placeholder="Optional adapter ID (e.g. burmese-dev-v1)"
          value={loraDraft}
          disabled={disabled}
          aria-invalid={loraError !== null}
          aria-describedby={loraError !== null ? loraErrorId : undefined}
          onChange={(event) => applyLora(event.target.value)}
          className="min-w-0 flex-1 rounded-md border border-slate-600 bg-[#151a22] px-2 py-1 font-mono text-[11px] text-slate-200 placeholder:text-slate-500 disabled:opacity-50"
        />
      </div>
      {loraError !== null ? (
        <p id={loraErrorId} role="alert" className="text-[11px] text-rose-300">
          {loraError}
        </p>
      ) : null}

      {options.mode === "ultimate" && !selectedVoiceHasTranscript ? (
        <p className="text-[11px] text-amber-300">
          Ultimate Cloning needs the exact transcript of the selected reference clip — enter it
          below or click Transcribe with Raj.
        </p>
      ) : null}
    </div>
  );
}
