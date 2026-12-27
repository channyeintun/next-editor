import { useState } from "react";
import { ChevronDown, ChevronUp, Volume2 } from "lucide-react";
import AthanLabPanel from "../studio/AthanLabPanel";
import HowardPanel from "../studio/HowardPanel";
import NarratorVoicePanel, { type NarratorVoiceTask } from "../studio/NarratorVoicePanel";
import AudioVerificationPanel from "../studio/AudioVerificationPanel";
import VoxCpm2LocalPanel from "../studio/VoxCpm2LocalPanel";
import VoxCpm2Panel from "../studio/VoxCpm2Panel";
import {
  isStudioNarrationProvider,
  narrationProviderLabel,
  type StudioNarrationProvider,
} from "../studio/narrationLanguage";
import type { SavedCustomVoice } from "../studio/tts/customVoices";
import type { HowardServerReport } from "../studio/tts/howard/server";
import type { AudioVerificationState } from "../studio/tts/verification/settings";
import type { LocalVoxCpm2ServerReport } from "../studio/tts/voxcpm2/localServer";
import {
  DEFAULT_VOXCPM2_OPTIONS,
  type VoxCpm2SynthesisOptions,
} from "../studio/tts/voxcpm2/options";
import { resolveSegmentVoiceProfile, type StudioTtsSetupState } from "./segmentTts";

export interface StudioTtsSetupPanelProps {
  setup: StudioTtsSetupState;
  userId: string | null;
  authLoading: boolean;
  capabilitiesLoading: boolean;
  disabled: boolean;
  voiceTask: NarratorVoiceTask;
  onProviderChange: (next: StudioNarrationProvider) => void;
  onAthanLabVoiceChange: (voiceId: string | null, voiceName: string | null) => void;
  onAthanLabReadyChange: (ready: boolean, reason: string | null, configured: boolean) => void;
  onHowardServerChange: (report: HowardServerReport) => void;
  onVoxCpm2LocalServerChange?: (report: LocalVoxCpm2ServerReport) => void;
  onVoxCpm2OptionsChange?: (options: VoxCpm2SynthesisOptions) => void;
  onAudioVerificationChange?: (state: AudioVerificationState) => void;
  onSelectedVoiceChange: (voice: SavedCustomVoice | null) => void;
  onVoiceTaskChange: (task: NarratorVoiceTask) => void;
  onError: (message: string) => void;
}

/**
 * Reuses Studio's exact TTS provider selector and voice setup panels
 * (Pocket-TTS, AthanLab, Howard on-device, VoxCPM2 on Modal) so authors can
 * regenerate individual lesson parts with the same voice setup they use in `/studio`.
 *
 * The provider panels stay mounted while collapsed (`hidden`) so their async
 * readiness probes and IndexedDB voice loads report immediately without forcing
 * the author to open the panel before clicking Regenerate.
 */
export default function StudioTtsSetupPanel({
  setup,
  userId,
  authLoading,
  capabilitiesLoading,
  disabled,
  voiceTask,
  onProviderChange,
  onAthanLabVoiceChange,
  onAthanLabReadyChange,
  onHowardServerChange,
  onVoxCpm2LocalServerChange,
  onVoxCpm2OptionsChange,
  onAudioVerificationChange,
  onSelectedVoiceChange,
  onVoiceTaskChange,
  onError,
}: StudioTtsSetupPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const resolved = resolveSegmentVoiceProfile(setup);
  const voxCpm2Options = setup.voxCpm2Options ?? DEFAULT_VOXCPM2_OPTIONS;
  const isVoxCpm2 = setup.provider === "voxcpm2" || setup.provider === "voxcpm2-local";

  const summary = resolved.ok
    ? `${narrationProviderLabel(setup.provider)} · ${resolved.voiceLabel}`
    : `${narrationProviderLabel(setup.provider)} · Setup needed`;

  return (
    <section className="rounded-xl border border-white/10 bg-[#151924]">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((open) => !open)}
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-white/5"
      >
        <Volume2 className="size-3.5 shrink-0 text-pinata-purple" aria-hidden="true" />
        <span className="font-semibold text-slate-100">TTS voice</span>
        <span
          className={`min-w-0 flex-1 truncate text-[11px] ${
            resolved.ok ? "text-slate-400" : "text-amber-300"
          }`}
        >
          {summary}
        </span>
        {expanded ? (
          <ChevronUp className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
        ) : (
          <ChevronDown className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
        )}
      </button>

      <div className={expanded ? "border-t border-white/10 px-3 pb-3 pt-2.5" : "hidden"}>
        <select
          value={setup.provider}
          disabled={
            disabled || capabilitiesLoading || voiceTask.busy !== null || voiceTask.recording
          }
          onChange={(event) => {
            if (isStudioNarrationProvider(event.target.value)) {
              onProviderChange(event.target.value);
            }
          }}
          aria-label="Narration language and provider"
          className="w-full rounded-md border border-slate-600 bg-[#0f131a] px-2 py-1.5 font-mono text-xs text-slate-200 disabled:opacity-50"
        >
          <option value="pocket">English · Pocket-TTS</option>
          <option value="athanlab">မြန်မာ · AthanLab (your API key)</option>
          <option value="howard">မြန်မာ · Howard (on-device)</option>
          <option value="voxcpm2-local">မြန်မာ / 30 langs · VoxCPM2 (on-device)</option>
          {setup.burmeseVoxCpm2Enabled ? (
            <option value="voxcpm2">မြန်မာ · VoxCPM2 (Modal)</option>
          ) : null}
        </select>

        {setup.provider === "athanlab" ? (
          <AthanLabPanel
            userId={userId}
            capabilityAvailable={setup.athanLabAvailable}
            capabilitiesLoading={authLoading || capabilitiesLoading}
            disabled={disabled || voiceTask.busy !== null}
            onVoiceChange={onAthanLabVoiceChange}
            onReadyChange={onAthanLabReadyChange}
          />
        ) : null}

        {setup.provider === "howard" ? (
          <HowardPanel
            disabled={disabled || voiceTask.busy !== null}
            onServerChange={onHowardServerChange}
          />
        ) : null}

        {setup.provider === "voxcpm2-local" && onVoxCpm2LocalServerChange ? (
          <VoxCpm2LocalPanel
            disabled={disabled || voiceTask.busy !== null}
            onServerChange={onVoxCpm2LocalServerChange}
          />
        ) : null}

        {isVoxCpm2 && onVoxCpm2OptionsChange ? (
          <VoxCpm2Panel
            options={voxCpm2Options}
            disabled={disabled || voiceTask.busy !== null}
            selectedVoiceHasTranscript={Boolean(setup.narratorVoice?.transcript?.trim())}
            onChange={onVoxCpm2OptionsChange}
          />
        ) : null}

        <NarratorVoicePanel
          provider={setup.provider}
          disabled={disabled}
          voxCpm2Options={voxCpm2Options}
          voxCpm2LocalModelId={setup.voxCpm2LocalServer?.modelId ?? null}
          onSelectedVoiceChange={onSelectedVoiceChange}
          onTaskChange={onVoiceTaskChange}
          onError={onError}
        />

        {onAudioVerificationChange && setup.audioVerification ? (
          <AudioVerificationPanel
            value={setup.audioVerification}
            disabled={disabled || voiceTask.busy !== null}
            onChange={onAudioVerificationChange}
          />
        ) : null}
      </div>
    </section>
  );
}
