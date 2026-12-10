import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Dices,
  Loader2,
  Mic,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
} from "lucide-react";
import { formatPlaybackTime } from "../utils/formatPlaybackTime";
import {
  MIN_SEGMENT_DURATION_MS,
  segmentClipFit,
  segmentNeedsResynth,
  type EditableSegment,
} from "./narrationSegments";
import { isProviderSeedable, type ResolvedVoiceSetup } from "./segmentTts";
import type { StudioNarrationProvider } from "../studio/narrationLanguage";

const TIME_STEP_MS = 100;

function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(2)}s`;
}

export interface SegmentInspectorProps {
  segment: EditableSegment;
  bounds: { minStart: number; maxEnd: number };
  provider: StudioNarrationProvider;
  voiceSetup: ResolvedVoiceSetup;
  seed: number;
  synthesizing: boolean;
  synthesisPhase: string | null;
  recordingMic: boolean;
  micElapsedMs: number;
  micLevel: number;
  disabled: boolean;
  onSeedChange: (seed: number) => void;
  onRerollSeed: () => void;
  onTextChange: (text: string) => void;
  onBoundsChange: (start: number, end: number) => void;
  onPlayInContext: (segment: EditableSegment) => void;
  onRegenerateTts: (segment: EditableSegment, seedOverride?: number) => void;
  onStartMicRecording: (segment: EditableSegment) => void;
  onStopMicRecording: () => void;
  onDiscardReplacement: (segmentId: string) => void;
  onRevertSegment: (segmentId: string) => void;
  onDeleteSegment?: (segmentId: string) => void;
  onPlayOriginalSlice?: (segment: EditableSegment) => void;
}

/**
 * Focused editor for one narration segment: edit script (updates both subtitle
 * and TTS input), adjust range bounds, regenerate audio via Studio TTS or
 * record manually with the mic, preview the take, and enforce exact slot length.
 */
export default function SegmentInspector({
  segment,
  bounds,
  provider,
  voiceSetup,
  seed,
  synthesizing,
  synthesisPhase,
  recordingMic,
  micElapsedMs,
  micLevel,
  disabled,
  onSeedChange,
  onRerollSeed,
  onTextChange,
  onBoundsChange,
  onPlayInContext,
  onRegenerateTts,
  onStartMicRecording,
  onStopMicRecording,
  onDiscardReplacement,
  onRevertSegment,
  onDeleteSegment,
  onPlayOriginalSlice,
}: SegmentInspectorProps) {
  const [playingTake, setPlayingTake] = useState(false);
  const takeAudioRef = useRef<HTMLAudioElement | null>(null);
  const takeUrlRef = useRef<string | null>(null);

  const slotMs = Math.max(0, segment.end - segment.start);
  const fit = segmentClipFit(segment);
  const needsResynth = segmentNeedsResynth(segment);
  const seedable = isProviderSeedable(provider);
  const busy = disabled || synthesizing || recordingMic;

  // Clean up any preview audio element when switching segments or replacing takes.
  useEffect(() => {
    return () => {
      if (takeAudioRef.current) {
        takeAudioRef.current.pause();
        takeAudioRef.current = null;
      }
      if (takeUrlRef.current) {
        URL.revokeObjectURL(takeUrlRef.current);
        takeUrlRef.current = null;
      }
      setPlayingTake(false);
    };
  }, [segment.id, segment.replacement]);

  const togglePlayNewTake = () => {
    if (!segment.replacement) return;
    if (playingTake && takeAudioRef.current) {
      takeAudioRef.current.pause();
      takeAudioRef.current.currentTime = 0;
      setPlayingTake(false);
      return;
    }
    if (takeUrlRef.current) {
      URL.revokeObjectURL(takeUrlRef.current);
    }
    const url = URL.createObjectURL(segment.replacement.previewBlob);
    takeUrlRef.current = url;
    const audio = new Audio(url);
    takeAudioRef.current = audio;
    audio.onended = () => setPlayingTake(false);
    audio.onerror = () => setPlayingTake(false);
    setPlayingTake(true);
    void audio.play().catch(() => setPlayingTake(false));
  };

  const nudgeStart = (deltaMs: number) => {
    const nextStart = Math.max(
      bounds.minStart,
      Math.min(segment.end - MIN_SEGMENT_DURATION_MS, Math.round(segment.start + deltaMs)),
    );
    if (nextStart !== segment.start) {
      onBoundsChange(nextStart, segment.end);
    }
  };

  const nudgeEnd = (deltaMs: number) => {
    const nextEnd = Math.min(
      bounds.maxEnd,
      Math.max(segment.start + MIN_SEGMENT_DURATION_MS, Math.round(segment.end + deltaMs)),
    );
    if (nextEnd !== segment.end) {
      onBoundsChange(segment.start, nextEnd);
    }
  };

  const micOverSlot = recordingMic && micElapsedMs > slotMs;
  const micProgressPct = slotMs > 0 ? Math.min(100, (micElapsedMs / slotMs) * 100) : 0;

  return (
    <div className="space-y-3 rounded-xl border border-white/10 bg-[#151924] p-3">
      {/* Segment header: timestamps, slot duration, quick play & delete */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-mono font-semibold text-white">
            {formatPlaybackTime(segment.start)} – {formatPlaybackTime(segment.end)}
          </span>
          <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-slate-300">
            {formatSeconds(slotMs)} max
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={recordingMic}
            onClick={() => onPlayInContext(segment)}
            className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40"
            title="Play this segment in the lesson player"
          >
            <Play className="size-3" aria-hidden="true" />
            Play slot
          </button>
          {segment.isNew && onDeleteSegment ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onDeleteSegment(segment.id)}
              aria-label="Delete added segment"
              className="rounded-md p-1 text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300 disabled:opacity-40"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Fine-tune slot bounds (clamped between neighbor cues) */}
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
        <span className="inline-flex items-center gap-1">
          Start
          <button
            type="button"
            disabled={busy || segment.start <= bounds.minStart}
            onClick={() => nudgeStart(-TIME_STEP_MS)}
            className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-slate-200 hover:bg-white/10 disabled:opacity-35"
            aria-label="Move segment start 0.1s earlier"
          >
            −0.1s
          </button>
          <button
            type="button"
            disabled={busy || segment.end - segment.start <= MIN_SEGMENT_DURATION_MS}
            onClick={() => nudgeStart(TIME_STEP_MS)}
            className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-slate-200 hover:bg-white/10 disabled:opacity-35"
            aria-label="Move segment start 0.1s later"
          >
            +0.1s
          </button>
        </span>
        <span className="inline-flex items-center gap-1">
          End
          <button
            type="button"
            disabled={busy || segment.end - segment.start <= MIN_SEGMENT_DURATION_MS}
            onClick={() => nudgeEnd(-TIME_STEP_MS)}
            className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-slate-200 hover:bg-white/10 disabled:opacity-35"
            aria-label="Move segment end 0.1s earlier"
          >
            −0.1s
          </button>
          <button
            type="button"
            disabled={busy || segment.end >= bounds.maxEnd}
            onClick={() => nudgeEnd(TIME_STEP_MS)}
            className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-slate-200 hover:bg-white/10 disabled:opacity-35"
            aria-label="Move segment end 0.1s later"
          >
            +0.1s
          </button>
        </span>
      </div>

      {/* Narration script / subtitle input */}
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <label
            htmlFor={`narration-script-${segment.id}`}
            className="text-[11px] font-semibold uppercase tracking-wide text-slate-400"
          >
            Narration script &amp; subtitle
          </label>
          {segment.text !== segment.originalText ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onTextChange(segment.originalText)}
              className="text-[11px] text-slate-400 hover:text-white disabled:opacity-40"
            >
              Reset text
            </button>
          ) : null}
        </div>
        <textarea
          id={`narration-script-${segment.id}`}
          rows={3}
          disabled={recordingMic || synthesizing}
          value={segment.text}
          onChange={(event) => onTextChange(event.target.value)}
          placeholder="Type the narration script for this part (used for both subtitles and TTS)…"
          className="w-full resize-y rounded-lg border border-white/15 bg-[#0b0e14] px-2.5 py-2 text-xs leading-relaxed text-white placeholder:text-slate-500 focus:border-pinata-purple focus:outline-none disabled:opacity-60"
        />
        {needsResynth ? (
          <p className="text-[11px] text-amber-300">
            Script edited since the last TTS take — regenerate audio to match the new text.
          </p>
        ) : null}
      </div>

      {/* Audio regeneration (Studio TTS) + Manual Mic Recording */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy || !voiceSetup.ok || segment.text.trim().length === 0}
            onClick={() => onRegenerateTts(segment)}
            title={
              !voiceSetup.ok
                ? voiceSetup.reason
                : segment.text.trim().length === 0
                  ? "Enter narration script text first"
                  : "Regenerate audio for this segment using Studio TTS"
            }
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-pinata-purple px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-pinata-purple/90 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {synthesizing ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="size-3.5" aria-hidden="true" />
            )}
            {synthesizing ? (synthesisPhase ?? "Generating…") : "Regenerate TTS"}
          </button>

          {recordingMic ? (
            <button
              type="button"
              onClick={onStopMicRecording}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rose-500"
            >
              <Square className="size-3 fill-current" aria-hidden="true" />
              Stop recording
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => onStartMicRecording(segment)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Mic className="size-3.5 text-rose-400" aria-hidden="true" />
              Record mic
            </button>
          )}
        </div>

        {/* Seed & reroll controls for seedable Studio providers */}
        {seedable ? (
          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <label htmlFor={`segment-seed-${segment.id}`} className="shrink-0">
              Seed
            </label>
            <input
              id={`segment-seed-${segment.id}`}
              type="number"
              min={0}
              max={999999}
              disabled={busy}
              value={seed}
              onChange={(event) => {
                const parsed = Number.parseInt(event.target.value, 10);
                if (Number.isFinite(parsed) && parsed >= 0) {
                  onSeedChange(parsed);
                }
              }}
              className="w-20 rounded border border-white/10 bg-[#0b0e14] px-1.5 py-0.5 font-mono text-[11px] text-slate-200 disabled:opacity-50"
            />
            <button
              type="button"
              disabled={busy || !voiceSetup.ok || segment.text.trim().length === 0}
              onClick={onRerollSeed}
              className="inline-flex items-center gap-1 rounded border border-white/10 bg-white/5 px-2 py-0.5 text-slate-200 transition-colors hover:bg-white/10 disabled:opacity-40"
              title="Generate another take with a fresh random seed"
            >
              <Dices className="size-3" aria-hidden="true" />
              New take
            </button>
          </div>
        ) : null}

        {!voiceSetup.ok ? (
          <p className="text-[11px] text-amber-300">TTS unavailable: {voiceSetup.reason}</p>
        ) : null}

        {/* Live microphone recording meter & slot limit timer */}
        {recordingMic ? (
          <div
            role="status"
            className={`space-y-1.5 rounded-lg border px-2.5 py-2 text-xs ${
              micOverSlot
                ? "border-rose-500/50 bg-rose-500/15 text-rose-200"
                : "border-sky-500/40 bg-sky-500/10 text-sky-100"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span
                  className="size-2 animate-pulse rounded-full bg-rose-500"
                  aria-hidden="true"
                />
                Recording…
              </span>
              <span className="font-mono tabular-nums">
                {formatSeconds(micElapsedMs)} / {formatSeconds(slotMs)}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/40">
              <div
                className={`h-full transition-all duration-75 ${
                  micOverSlot ? "bg-rose-400" : "bg-sky-400"
                }`}
                style={{ width: `${micProgressPct}%` }}
              />
            </div>
            <div className="flex items-center gap-2 text-[11px]">
              <span className="text-slate-300">Level</span>
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-black/40">
                <div
                  className="h-full bg-emerald-400 transition-all duration-75"
                  style={{ width: `${Math.round(micLevel * 100)}%` }}
                />
              </div>
              {micOverSlot ? <span className="font-semibold text-rose-300">Over limit</span> : null}
            </div>
          </div>
        ) : null}

        {/* Replacement audio take preview & strict exact-length status */}
        {segment.replacement && fit ? (
          <div
            className={`space-y-2 rounded-lg border p-2.5 text-xs ${
              fit.fits
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-100"
                : "border-rose-500/45 bg-rose-500/12 text-rose-100"
            }`}
          >
            <div className="flex items-start gap-2">
              {fit.fits ? (
                <CheckCircle2
                  className="mt-0.5 size-4 shrink-0 text-emerald-400"
                  aria-hidden="true"
                />
              ) : (
                <AlertTriangle
                  className="mt-0.5 size-4 shrink-0 text-rose-400"
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="font-medium">
                  {fit.fits
                    ? `Fits slot (${formatSeconds(fit.clipDurationMs)} / ${formatSeconds(fit.slotDurationMs)})`
                    : `Too long by ${formatSeconds(fit.overflowMs)} (${formatSeconds(fit.clipDurationMs)} / ${formatSeconds(fit.slotDurationMs)})`}
                </p>
                <p className="text-[11px] opacity-85">
                  {fit.fits
                    ? fit.padMs >= 10
                      ? `Padded with ${formatSeconds(fit.padMs)} trailing silence to keep exact lesson length.`
                      : "Exact match — applied to live preview."
                    : "Blocked: shorten the script, try another take, re-record faster, or expand the slot bounds into open silence."}
                </p>
                {segment.replacement.providerLabel ? (
                  <p className="text-[10px] opacity-70">
                    {segment.replacement.providerLabel}
                    {segment.replacement.seed !== undefined
                      ? ` · seed ${segment.replacement.seed}`
                      : ""}
                  </p>
                ) : (
                  <p className="text-[10px] opacity-70">Manual microphone recording</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={togglePlayNewTake}
                className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-black/25 px-2 py-1 text-[11px] font-medium text-white hover:bg-black/40"
              >
                {playingTake ? (
                  <Square className="size-3 fill-current" aria-hidden="true" />
                ) : (
                  <Play className="size-3" aria-hidden="true" />
                )}
                {playingTake ? "Stop take" : "Listen to new take"}
              </button>
              {onPlayOriginalSlice ? (
                <button
                  type="button"
                  onClick={() => onPlayOriginalSlice(segment)}
                  className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-black/20 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-black/35"
                >
                  <Play className="size-3" aria-hidden="true" />
                  Original audio
                </button>
              ) : null}
              <button
                type="button"
                disabled={busy}
                onClick={() => onDiscardReplacement(segment.id)}
                className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-black/25 disabled:opacity-40"
              >
                <RotateCcw className="size-3" aria-hidden="true" />
                Revert audio
              </button>
            </div>
          </div>
        ) : null}

        {!segment.isNew &&
        (segment.text !== segment.originalText ||
          segment.start !== segment.originalStart ||
          segment.end !== segment.originalEnd ||
          segment.replacement !== null) ? (
          <div className="flex justify-end">
            <button
              type="button"
              disabled={busy}
              onClick={() => onRevertSegment(segment.id)}
              className="text-[11px] text-slate-400 underline-offset-2 hover:text-white hover:underline disabled:opacity-40"
            >
              Reset entire segment
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
