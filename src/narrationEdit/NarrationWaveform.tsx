import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ArrowRightFromLine, ArrowRightToLine, Plus } from "lucide-react";
import type { AudioPeaks } from "../core/src/utils/audioPeaks";
import type { MediaSpan } from "../core/src/utils/mediaSpans";
import { NextEditorActorContext } from "../contexts/NextEditorActorContext";
import { selectLiveTime } from "../core/src/useNextEditor";
import { useLiveTime, useNextEditorActions } from "../hooks/useNextEditorContext";
import { formatPlaybackTime } from "../utils/formatPlaybackTime";
import {
  MIN_SEGMENT_DURATION_MS,
  projectSegmentSpan,
  type EditableSegment,
} from "./narrationSegments";
import type { TimelineSpanEdit } from "./retimeRecording";

/** Drag shorter than this is treated as a click (select segment or seek). */
const CLICK_SLOP_PX = 4;

function drawWaveform(
  canvas: HTMLCanvasElement,
  peaks: AudioPeaks | null,
  durationMs: number,
  audioOffsetMs: number,
) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(ratio, ratio);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#64748b";
  const middle = height / 2;
  if (!peaks || durationMs <= 0) {
    ctx.fillRect(0, middle, width, 1);
    return;
  }
  for (let x = 0; x < width; x++) {
    const from = ((x / width) * durationMs - audioOffsetMs) / peaks.bucketMs;
    const to = (((x + 1) / width) * durationMs - audioOffsetMs) / peaks.bucketMs;
    let level = 0;
    for (let bucket = Math.max(0, Math.floor(from)); bucket < Math.ceil(to); bucket++) {
      level = Math.max(level, peaks.peaks[bucket] ?? 0);
    }
    const bar = Math.max(1, level * (height - 6));
    ctx.fillRect(x, middle - bar / 2, 1, bar);
  }
}

function WaveformPlayhead({ durationMs }: { durationMs: number }) {
  const currentTime = useLiveTime();
  const left = durationMs > 0 ? Math.min(100, Math.max(0, (currentTime / durationMs) * 100)) : 0;
  return (
    <div
      className="pointer-events-none absolute inset-y-0 w-0.5 bg-sky-400"
      style={{ left: `${left}%` }}
    />
  );
}

export interface NarrationWaveformProps {
  peaks: AudioPeaks | null;
  narrationState: "loading" | "ready" | "none" | "failed";
  /** Effective lesson duration on the current (retimed) clock. */
  durationMs: number;
  audioOffsetMs: number;
  segments: readonly EditableSegment[];
  spanEdits: readonly TimelineSpanEdit[];
  selectedSegmentId: string | null;
  disabled?: boolean;
  onSelectSegment: (segmentId: string) => void;
  /** Start/end are on the current (retimed) waveform timeline. */
  onAddSegmentRange: (start: number, end: number) => void;
}

/**
 * Interactive lesson narration waveform: shows cue/segment bands on the current
 * (retimed) timeline, live playhead, click-to-seek/select, and drag or playhead
 * range selection for adding manual segments.
 */
export default function NarrationWaveform({
  peaks,
  narrationState,
  durationMs,
  audioOffsetMs,
  segments,
  spanEdits,
  selectedSegmentId,
  disabled = false,
  onSelectSegment,
  onAddSegmentRange,
}: NarrationWaveformProps) {
  const { seekTo } = useNextEditorActions();
  const editorActor = NextEditorActorContext.useActorRef();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ startX: number; startTime: number } | null>(null);
  const [selection, setSelection] = useState<MediaSpan | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const draw = () => drawWaveform(canvas, peaks, durationMs, audioOffsetMs);
    draw();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [peaks, durationMs, audioOffsetMs]);

  const timeAt = (clientX: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || durationMs <= 0) return 0;
    const fraction = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    return fraction * durationMs;
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled || durationMs <= 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { startX: event.clientX, startTime: timeAt(event.clientX) };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || Math.abs(event.clientX - drag.startX) < CLICK_SLOP_PX) return;
    const time = timeAt(event.clientX);
    setSelection({ start: Math.min(drag.startTime, time), end: Math.max(drag.startTime, time) });
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag) return;
    if (Math.abs(event.clientX - drag.startX) < CLICK_SLOP_PX) {
      setSelection(null);
      const clickedTime = drag.startTime;
      const hit = segments.find((seg) => {
        const span = projectSegmentSpan(seg, spanEdits);
        return clickedTime >= span.start && clickedTime <= span.end;
      });
      if (hit) {
        onSelectSegment(hit.id);
      }
      seekTo(clickedTime);
    }
  };

  const markEdge = (edge: "start" | "end") => {
    if (durationMs <= 0) return;
    const time = Math.min(durationMs, Math.max(0, selectLiveTime(editorActor.getSnapshot())));
    setSelection((current) =>
      edge === "start"
        ? { start: time, end: Math.max(time, current?.end ?? time) }
        : { start: Math.min(time, current?.start ?? time), end: time },
    );
  };

  const canAddSelection =
    !disabled && selection !== null && selection.end - selection.start >= MIN_SEGMENT_DURATION_MS;

  const handleAddSelection = () => {
    if (!selection || !canAddSelection) return;
    onAddSegmentRange(selection.start, selection.end);
    setSelection(null);
  };

  const percent = (time: number) =>
    durationMs > 0 ? `${Math.min(100, Math.max(0, (time / durationMs) * 100))}%` : "0%";

  return (
    <div className="space-y-2">
      <div
        role="region"
        aria-label="Narration waveform"
        className="relative h-16 cursor-crosshair touch-none select-none overflow-hidden rounded-lg border border-white/10 bg-[#0b0e14]"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        <canvas ref={canvasRef} className="absolute inset-0 size-full" />

        {segments.map((segment) => {
          const span = projectSegmentSpan(segment, spanEdits);
          const isSelected = segment.id === selectedSegmentId;
          const bg = segment.replacement
            ? isSelected
              ? "bg-emerald-500/35 border-emerald-300"
              : "bg-emerald-500/20 border-emerald-400/50"
            : isSelected
              ? "bg-pinata-purple/35 border-pinata-purple"
              : "bg-white/8 border-white/15";
          return (
            <div
              key={segment.id}
              className={`pointer-events-none absolute inset-y-0 border-x ${bg}`}
              style={{
                left: percent(span.start),
                width: percent(span.end - span.start),
              }}
            />
          );
        })}

        {selection ? (
          <div
            className="pointer-events-none absolute inset-y-0 border-x border-sky-300 bg-sky-400/25"
            style={{
              left: percent(selection.start),
              width: percent(selection.end - selection.start),
            }}
          />
        ) : null}

        <WaveformPlayhead durationMs={durationMs} />

        {narrationState === "loading" ? (
          <span className="pointer-events-none absolute right-2 top-1.5 text-[11px] text-slate-300">
            Reading audio…
          </span>
        ) : narrationState === "none" ? (
          <span className="pointer-events-none absolute right-2 top-1.5 text-[11px] text-slate-400">
            No narration track yet
          </span>
        ) : narrationState === "failed" ? (
          <span className="pointer-events-none absolute right-2 top-1.5 text-[11px] text-rose-300">
            Audio waveform unavailable
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <button
          type="button"
          disabled={disabled || durationMs <= 0}
          onClick={() => markEdge("start")}
          className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2 py-1 text-slate-300 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40"
          title="Set manual range start at current playhead"
        >
          <ArrowRightFromLine className="size-3" aria-hidden="true" />
          Start
        </button>
        <button
          type="button"
          disabled={disabled || durationMs <= 0}
          onClick={() => markEdge("end")}
          className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2 py-1 text-slate-300 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40"
          title="Set manual range end at current playhead"
        >
          <ArrowRightToLine className="size-3" aria-hidden="true" />
          End
        </button>
        <button
          type="button"
          disabled={!canAddSelection}
          onClick={handleAddSelection}
          className="inline-flex items-center gap-1 rounded-md border border-sky-400/30 bg-sky-500/15 px-2 py-1 font-medium text-sky-200 transition-colors hover:bg-sky-500/25 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="size-3" aria-hidden="true" />
          Add segment
        </button>
        <span className="ml-auto tabular-nums text-slate-400">
          {selection
            ? `${formatPlaybackTime(selection.start)}–${formatPlaybackTime(selection.end)}`
            : "Drag waveform to add a range"}
        </span>
      </div>
    </div>
  );
}
