import { useRef } from "react";
import { AudioLines, Captions, ChevronDown, LoaderCircle, X } from "lucide-react";
import HoverRing from "@app/components/hoverRing/HoverRing";
import RecognizerSelect from "@app/speech/RecognizerSelect";
import { RAJ_SETUP_GUIDE_URL } from "@app/studio/tts/raj/protocol";
import { CAPTION_ACCEPT } from "./captionConstraints";
import type { useUploadCaptions } from "./useUploadCaptions";

interface UploadCaptionsFieldProps {
  captions: ReturnType<typeof useUploadCaptions>;
  disabled: boolean;
}

export default function UploadCaptionsField({ captions, disabled }: UploadCaptionsFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const locked = disabled || captions.busy;
  const canTranscribe = !locked && !captions.unavailable;

  return (
    <div className="space-y-1.5">
      <span className="text-xs font-medium text-slate-400">Captions (optional)</span>
      <ul aria-live="polite" className="space-y-1 empty:hidden">
        {captions.tracks.map((track) => (
          <li
            key={track.language}
            className="flex items-start gap-2 rounded-lg border border-slate-700 bg-[#11141c] px-3 py-1.5"
          >
            <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-200">
              {track.language}
            </span>
            <details className="group min-w-0 flex-1 text-xs text-slate-300">
              <summary className="flex h-5 cursor-pointer items-center gap-1 hover:text-white">
                <span className="flex-1 truncate">{track.label}</span>
                <span className="text-[11px]">Preview</span>
                <ChevronDown size={12} aria-hidden="true" className="group-open:rotate-180" />
              </summary>
              <p
                lang={track.language}
                dir="auto"
                className="mt-1 max-h-32 overflow-y-auto leading-relaxed wrap-anywhere"
              >
                {track.cues.map((cue) => cue.text).join(" ")}
              </p>
            </details>
            <button
              type="button"
              onClick={() => captions.remove(track.language)}
              disabled={locked}
              aria-label={`Remove ${track.language} captions`}
              className="inline-flex size-5 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              <X size={12} />
              <HoverRing />
            </button>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-2">
          {captions.progress ? (
            <span role="status" className="flex items-center gap-2 text-xs text-slate-300">
              <LoaderCircle size={14} aria-hidden="true" className="shrink-0 animate-spin" />
              {captions.progress}
            </span>
          ) : (
            <RecognizerSelect
              alternative="raj"
              value={captions.recognizer}
              onChange={captions.selectRecognizer}
              disabled={!canTranscribe}
            />
          )}
          <button
            type="button"
            onClick={captions.progress ? captions.cancel : captions.transcribe}
            disabled={!captions.progress && !canTranscribe}
            className="flex items-center gap-1.5 rounded-md bg-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {captions.progress ? (
              "Cancel transcription"
            ) : (
              <>
                <AudioLines size={14} aria-hidden="true" />
                Transcribe
              </>
            )}
            <HoverRing />
          </button>
        </div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={locked}
          className="flex items-center gap-2 text-[11px] font-medium text-slate-400 underline-offset-2 transition-colors hover:text-slate-200 hover:underline disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Captions size={14} aria-hidden="true" />
          Add caption file (.vtt / .srt)
        </button>
      </div>
      {!captions.progress ? (
        <p className="text-[11px] text-slate-400">
          {captions.unavailable ??
            (captions.recognizer === "raj" ? (
              <>
                Raj transcribes English and Burmese on a{" "}
                <a
                  href={RAJ_SETUP_GUIDE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sky-300 underline underline-offset-2 hover:text-sky-200"
                >
                  local Raj server
                </a>
                .
              </>
            ) : (
              "TinyASR runs in your browser and downloads a language pack on first use."
            ))}
        </p>
      ) : null}
      {captions.error ? (
        <p role="alert" className="text-xs text-rose-300">
          {captions.error}
        </p>
      ) : null}
      <input
        ref={inputRef}
        type="file"
        accept={CAPTION_ACCEPT}
        multiple
        disabled={locked}
        className="hidden"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          // Allow a second pick of the same file.
          event.target.value = "";
          void captions.addFiles(files);
        }}
      />
    </div>
  );
}
