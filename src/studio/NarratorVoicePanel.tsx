import { useEffect, useId, useRef, useState } from "react";
import { Trash } from "lucide-react";
import HoverRing from "../components/hoverRing/HoverRing";
import { readStoredPreference, writeStoredPreference } from "../stores/preferenceStorage";
import NarratorLessonClipPicker from "./NarratorLessonClipPicker";
import type { StudioNarrationProvider } from "./narrationLanguage";
import {
  deleteCustomVoice,
  isVoxCpm2ReferenceReady,
  listCustomVoices,
  MAX_SAMPLE_SECONDS,
  MIN_SAMPLE_SECONDS,
  MIN_VOXCPM2_REFERENCE_SECONDS,
  prepareVoiceSample,
  saveCustomVoice,
  updateCustomVoiceTranscript,
  type SavedCustomVoice,
  VOICE_SAMPLE_RATE,
} from "./tts/customVoices";
import { HOWARD_MIN_REFERENCE_SECONDS, isHowardReferenceReady } from "./tts/howard/protocol";
import { synthesizeHowardWav } from "./tts/howardSynth";
import { type LessonClip, saveLessonClipVoice } from "./tts/lessonVoiceClip";
import { synthesizeModalVoxCpm2Wav } from "./tts/modalVoxCpm2Synth";
import { synthesizePocketWav } from "./tts/pocketSynth";
import {
  customVoiceProfileOf,
  localVoxCpm2ProfileOf,
  modalVoxCpm2BurmeseProfileOf,
} from "./tts/profiles";
import RecognizerSelect from "../speech/RecognizerSelect";
import { tinyAsrLocale, type ReferenceRecognizer } from "../speech/recognizer";
import { SPEECH_SAMPLE_RATE } from "../speech/transcription";
import { transcribeWithTinyAsr, transcriptText } from "../speech/tinyasr/client";
import { resampleKaiserSinc } from "./tts/resample";
import { rajServerUrl, transcribeWithRaj } from "./tts/raj/server";
import { synthesizeLocalVoxCpm2Wav } from "./tts/voxcpm2/localSynth";
import { BURMESE_CALIBRATION_SENTENCE, type VoxCpm2SynthesisOptions } from "./tts/voxcpm2/options";
import { floatTo16BitPcm } from "./tts/wav";

/**
 * The narrator voice library inside the Studio render panel. Narrator
 * references live in this browser's IndexedDB: upload or record one, take a
 * clip from one of the author's lessons (NarratorLessonClipPicker), preview
 * it, delete it, and pick the one a render narrates with. The selected sample
 * either clones Pocket-TTS locally, conditions Burmese VoxCPM2 through the
 * authenticated Worker at render time, or gives Howard its speaker on the
 * author's own computer. AthanLab voices come from the user's
 * AthanLab account instead (AthanLabPanel), so with that provider only the
 * voice-task status region is rendered — the library stays loaded for when
 * the author switches back.
 *
 * StudioController renders with the voice this panel reports, and keeps Start
 * render and the provider select disabled while a voice task it reports runs.
 */

const VOICE_CHOICE_KEY = "next-editor:studio:voice-choice";

/** The voice task in progress, as StudioController sees it. */
export interface NarratorVoiceTask {
  /** The running task's notice, e.g. "Preparing the sample (24 kHz mono)…". */
  busy: string | null;
  recording: boolean;
}

export interface NarratorVoicePanelProps {
  provider: StudioNarrationProvider;
  /** A render is running. */
  disabled: boolean;
  /** Active VoxCPM2 synthesis options (for previews when provider is VoxCPM2). */
  voxCpm2Options?: VoxCpm2SynthesisOptions;
  /** Active local VoxCPM2 server model ID (for local VoxCPM2 voice previews). */
  voxCpm2LocalModelId?: string | null;
  /**
   * The voice dialogs are synthesized with, or null for the script default.
   * Reported once the library has been read, and on every change after.
   */
  onSelectedVoiceChange: (voice: SavedCustomVoice | null) => void;
  onTaskChange: (task: NarratorVoiceTask) => void;
  /** A voice task failed; the message is shown in the console's alert. */
  onError: (message: string) => void;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Runs one voice task with `notice` shown as busy, reporting a failure through
 * `onError`. Resolves whether the task succeeded. The try blocks of this panel
 * live at module level so the component compiles under the React Compiler.
 */
async function runVoiceTask(
  setBusy: (notice: string | null) => void,
  onError: (message: string) => void,
  notice: string,
  task: () => Promise<void>,
): Promise<boolean> {
  setBusy(notice);
  try {
    await task();
    return true;
  } catch (error) {
    onError(messageOf(error));
    return false;
  } finally {
    setBusy(null);
  }
}

/**
 * The least speech a provider that narrates from a recorded reference needs
 * of it, or null for one that works without a reference.
 */
function referenceSecondsOf(provider: StudioNarrationProvider): number | null {
  if (provider === "voxcpm2" || provider === "voxcpm2-local") return MIN_VOXCPM2_REFERENCE_SECONDS;
  if (provider === "howard") return HOWARD_MIN_REFERENCE_SECONDS;
  return null;
}

/** Whether a stored voice can be the provider's reference. */
function isReferenceReady(voice: SavedCustomVoice, provider: StudioNarrationProvider): boolean {
  return provider === "howard"
    ? isHowardReferenceReady(voice, MAX_SAMPLE_SECONDS)
    : isVoxCpm2ReferenceReady(voice);
}

/** Decodes a narrator sample to the reference format, checks it, and stores it. */
async function prepareAndSaveVoice(
  bytes: ArrayBuffer,
  name: string,
  provider: StudioNarrationProvider,
  transcript?: string,
): Promise<SavedCustomVoice> {
  const samples = await prepareVoiceSample(bytes);
  const referenceSeconds = referenceSecondsOf(provider);
  if (referenceSeconds !== null && samples.length < referenceSeconds * VOICE_SAMPLE_RATE) {
    throw new Error(
      `Reference narration requires at least ${referenceSeconds}s of clear reference speech`,
    );
  }
  return transcript !== undefined
    ? saveCustomVoice(name, samples, transcript)
    : saveCustomVoice(name, samples);
}

/** Always keep the stored reference intact. Only transfer a fresh 16 kHz buffer. */
async function transcribeVoice(
  voice: SavedCustomVoice,
  recognizer: ReferenceRecognizer,
): Promise<SavedCustomVoice> {
  let transcript: string;
  if (recognizer === "raj") {
    transcript = await transcribeWithRaj(
      rajServerUrl(),
      floatTo16BitPcm(voice.samples),
      voice.sampleRate,
    );
  } else {
    const samples = resampleKaiserSinc(voice.samples, voice.sampleRate, SPEECH_SAMPLE_RATE);
    const { words } = await transcribeWithTinyAsr(
      samples === voice.samples ? samples.slice() : samples,
      {
        language: tinyAsrLocale(recognizer),
      },
    );
    transcript = transcriptText(words);
  }
  if (!transcript.trim()) {
    throw new Error("No speech was found in this reference voice.");
  }
  return updateCustomVoiceTranscript(voice.id, transcript);
}

const BURMESE_PREVIEW_SENTENCE = "မင်္ဂလာပါ။ ဒီအသံနဲ့ သင်ခန်းစာတစ်လျှောက် တစ်သမတ်တည်း ရှင်းပြပေးပါမယ်။";

/** Synthesizes the provider's preview sentence with `voice` and plays it. */
async function playVoicePreview(
  voice: SavedCustomVoice,
  provider: StudioNarrationProvider,
  voxCpm2Options?: VoxCpm2SynthesisOptions,
  voxCpm2LocalModelId?: string | null,
): Promise<void> {
  const wav =
    provider === "voxcpm2"
      ? await synthesizeModalVoxCpm2Wav(
          modalVoxCpm2BurmeseProfileOf(voice, voxCpm2Options),
          BURMESE_PREVIEW_SENTENCE,
          1,
        )
      : provider === "voxcpm2-local"
        ? await synthesizeLocalVoxCpm2Wav(
            localVoxCpm2ProfileOf(voice, voxCpm2LocalModelId ?? "VoxCPM2-local", voxCpm2Options),
            BURMESE_PREVIEW_SENTENCE,
            1,
          )
        : provider === "howard"
          ? await synthesizeHowardWav(
              { referenceVoiceId: voice.id, referenceVoiceSha256: voice.sampleSha256 },
              BURMESE_PREVIEW_SENTENCE,
              1,
            )
          : await synthesizePocketWav(
              customVoiceProfileOf(voice),
              "Hi! This is my cloned voice, reading a quick preview.",
              1,
            );
  const url = URL.createObjectURL(new Blob([wav.slice() as BlobPart], { type: "audio/wav" }));
  const audio = new Audio(url);
  audio.onended = () => URL.revokeObjectURL(url);
  await audio.play();
}

/** A microphone take in progress. */
interface VoiceTake {
  recorder: MediaRecorder;
  stream: MediaStream;
  stopTimer: number;
}

/**
 * Opens the microphone and starts a take that stops itself at
 * MAX_SAMPLE_SECONDS, the most the engine conditions on. `onStart` receives
 * the take once it records, and `onStop` its audio once it stops. A grant that
 * arrives after `isMounted` turns false only releases the microphone.
 */
async function startVoiceTake(
  isMounted: () => boolean,
  onStart: (take: VoiceTake) => void,
  onStop: (audio: Blob) => void,
): Promise<void> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  if (!isMounted()) {
    // The console unmounted while the permission prompt was open.
    for (const track of stream.getTracks()) track.stop();
    return;
  }
  const recorder = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  const take: VoiceTake = { recorder, stream, stopTimer: 0 };
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };
  recorder.onstop = () => {
    window.clearTimeout(take.stopTimer);
    for (const track of stream.getTracks()) track.stop();
    onStop(new Blob(chunks, { type: recorder.mimeType }));
  };
  recorder.start();
  take.stopTimer = window.setTimeout(() => {
    if (recorder.state === "recording") recorder.stop();
  }, MAX_SAMPLE_SECONDS * 1000);
  onStart(take);
}

/** Ends a take without keeping it: its onstop never runs, so nothing is saved. */
function discardVoiceTake(take: VoiceTake): void {
  window.clearTimeout(take.stopTimer);
  take.recorder.onstop = null;
  if (take.recorder.state !== "inactive") take.recorder.stop();
  for (const track of take.stream.getTracks()) track.stop();
}

export default function NarratorVoicePanel({
  provider,
  disabled,
  voxCpm2Options,
  voxCpm2LocalModelId,
  onSelectedVoiceChange,
  onTaskChange,
  onError,
}: NarratorVoicePanelProps) {
  const [customVoices, setCustomVoices] = useState<SavedCustomVoice[]>([]);
  // Whether the library has been read (or failed to), so the empty pre-load
  // list is never reported as the selection.
  const [voicesLoaded, setVoicesLoaded] = useState(false);
  const [voiceChoice, setVoiceChoice] = useState<string>(
    () => readStoredPreference(VOICE_CHOICE_KEY) ?? "default",
  );
  const [voiceBusy, setVoiceBusy] = useState<string | null>(null);
  const [voiceRecording, setVoiceRecording] = useState(false);
  const [useCalibrationTranscript, setUseCalibrationTranscript] = useState(false);
  const useCalibrationRef = useRef(false);
  const [recognizer, setRecognizer] = useState<ReferenceRecognizer>("tinyasr");
  const recognizerLabel = recognizer === "raj" ? "Raj" : "TinyASR";
  const [transcriptDraft, setTranscriptDraft] = useState("");
  const transcriptInputId = useId();
  const voiceFileInputRef = useRef<HTMLInputElement | null>(null);
  const voiceSelectRef = useRef<HTMLSelectElement | null>(null);
  const voiceTakeRef = useRef<VoiceTake | null>(null);
  const [lessonPickerOpen, setLessonPickerOpen] = useState(false);
  const lessonPickerButtonRef = useRef<HTMLButtonElement | null>(null);
  const lessonPickerId = useId();
  // Set when the picker closes: focus then returns to the button that opens it,
  // once that button is enabled again (a saved clip closes it mid-task).
  const returnFocusToLessonButtonRef = useRef(false);
  // True while a take waits for the microphone (the permission prompt or the
  // device opening). A Record click then does nothing, so it cannot start a
  // second take that Stop never reaches.
  const startingTakeRef = useRef(false);
  const mountedRef = useRef(false);

  useEffect(() => {
    void listCustomVoices()
      .then(setCustomVoices)
      .catch((error: unknown) => console.warn("Narrator voices unavailable:", error))
      .finally(() => setVoicesLoaded(true));
  }, []);

  // Leaving the console mid-take stops the microphone at once and discards the
  // take: once unmounted, nothing can show it or confirm saving it.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const take = voiceTakeRef.current;
      voiceTakeRef.current = null;
      if (take) discardVoiceTake(take);
    };
  }, []);

  const selectedVoice = customVoices.find((voice) => voice.id === voiceChoice) ?? null;
  const selectedVoiceId = selectedVoice?.id ?? null;
  const selectedVoiceTranscript = selectedVoice?.transcript ?? "";
  useEffect(() => {
    if (voicesLoaded) onSelectedVoiceChange(selectedVoice);
  }, [selectedVoiceId, selectedVoiceTranscript, voicesLoaded]);

  useEffect(() => {
    setTranscriptDraft(selectedVoiceTranscript);
  }, [selectedVoiceId, selectedVoiceTranscript]);

  useEffect(() => {
    onTaskChange({ busy: voiceBusy, recording: voiceRecording });
  }, [voiceBusy, voiceRecording]);

  // The picker's controls unmount with it; keep focus on the button that opens it.
  useEffect(() => {
    if (lessonPickerOpen || voiceBusy !== null || !returnFocusToLessonButtonRef.current) return;
    returnFocusToLessonButtonRef.current = false;
    lessonPickerButtonRef.current?.focus();
  }, [lessonPickerOpen, voiceBusy]);

  const isVoxCpm2 = provider === "voxcpm2" || provider === "voxcpm2-local";
  const referenceSeconds = referenceSecondsOf(provider);
  const needsReference = referenceSeconds !== null;
  const selectedVoiceIsReferenceReady =
    selectedVoice !== null && isReferenceReady(selectedVoice, provider);
  const requiredVoiceSeconds = referenceSeconds ?? MIN_SAMPLE_SECONDS;

  const chooseVoice = (value: string) => {
    setVoiceChoice(value);
    writeStoredPreference(VOICE_CHOICE_KEY, value);
  };

  /** Stores the voice `prepare` saves, then selects it. Resolves whether it was saved. */
  const storeVoice = (notice: string, prepare: () => Promise<SavedCustomVoice>) =>
    runVoiceTask(setVoiceBusy, onError, notice, async () => {
      const voice = await prepare();
      setCustomVoices(await listCustomVoices());
      chooseVoice(voice.id);
    });

  const saveVoiceFromAudio = (bytes: ArrayBuffer, suggestedName: string, transcript?: string) =>
    storeVoice("Preparing the sample (24 kHz mono)…", () =>
      prepareAndSaveVoice(bytes, suggestedName, provider, transcript),
    );

  const saveTranscript = () => {
    if (!selectedVoice) return;
    const voiceId = selectedVoice.id;
    void runVoiceTask(setVoiceBusy, onError, "Saving reference transcript…", async () => {
      await updateCustomVoiceTranscript(voiceId, transcriptDraft);
      setCustomVoices(await listCustomVoices());
    });
  };

  const autoTranscribe = () => {
    if (!selectedVoice) return;
    const target = selectedVoice;
    void runVoiceTask(
      setVoiceBusy,
      onError,
      `Transcribing "${target.name}" with ${recognizerLabel}…`,
      async () => {
        const updated = await transcribeVoice(target, recognizer);
        setTranscriptDraft(updated.transcript ?? "");
        setCustomVoices(await listCustomVoices());
      },
    );
  };

  const closeLessonPicker = () => {
    setLessonPickerOpen(false);
    returnFocusToLessonButtonRef.current = true;
  };

  const saveLessonClip = (clip: LessonClip) => {
    void storeVoice("Preparing the clip (24 kHz mono)…", () => saveLessonClipVoice(clip)).then(
      (saved) => {
        if (saved) closeLessonPicker();
      },
    );
  };

  const handleVoiceFile = (file: File) => {
    void file
      .arrayBuffer()
      .then((bytes) => saveVoiceFromAudio(bytes, file.name.replace(/\.[^.]+$/, "")))
      .catch((error: unknown) => onError(messageOf(error)));
  };

  const toggleVoiceRecording = () => {
    const active = voiceTakeRef.current;
    if (active) {
      active.recorder.stop();
      return;
    }
    if (startingTakeRef.current) return;
    startingTakeRef.current = true;
    startVoiceTake(
      () => mountedRef.current,
      (take) => {
        voiceTakeRef.current = take;
        setVoiceRecording(true);
      },
      (audio) => {
        voiceTakeRef.current = null;
        setVoiceRecording(false);
        void audio
          .arrayBuffer()
          .then((bytes) =>
            saveVoiceFromAudio(
              bytes,
              "My voice",
              useCalibrationRef.current ? BURMESE_CALIBRATION_SENTENCE : undefined,
            ),
          )
          .catch((error: unknown) => onError(messageOf(error)));
      },
    )
      .catch((error: unknown) => onError(messageOf(error)))
      .finally(() => {
        startingTakeRef.current = false;
      });
  };

  const previewVoice = () => {
    if (!selectedVoice) return;
    void runVoiceTask(
      setVoiceBusy,
      onError,
      `Synthesizing a preview with "${selectedVoice.name}"…`,
      () => playVoicePreview(selectedVoice, provider, voxCpm2Options, voxCpm2LocalModelId),
    );
  };

  const removeVoice = async () => {
    if (!selectedVoice) return;
    if (!window.confirm(`Delete cloned voice "${selectedVoice.name}"?`)) return;
    await deleteCustomVoice(selectedVoice.id);
    setCustomVoices(await listCustomVoices());
    chooseVoice("default");
    // The delete button unmounts with the voice; keep focus on the voice
    // select, which stays mounted, instead of dropping it to the page.
    voiceSelectRef.current?.focus();
  };

  return (
    <>
      {/* AthanLab voices come from the user's AthanLab account (AthanLabPanel);
          the browser-local clone/reference voices are for the others. */}
      {provider === "athanlab" ? null : (
        <div className="mt-2 flex flex-col gap-2">
          {/* The voice a render narrates with, and what can be done with it. */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              ref={voiceSelectRef}
              value={selectedVoice ? selectedVoice.id : "default"}
              disabled={disabled || voiceBusy !== null}
              onChange={(event) => chooseVoice(event.target.value)}
              aria-label="Narrator voice"
              className="min-w-0 flex-1 rounded-md border border-slate-500 bg-[#151a22] px-2 py-1.5 font-mono text-[12px] text-slate-200 disabled:opacity-50"
            >
              <option value="default">
                {needsReference ? "voice: reference required" : "voice: script default"}
              </option>
              {customVoices.map((voice) => (
                <option key={voice.id} value={voice.id}>
                  voice: {voice.name} ({needsReference ? "reference" : "cloned"})
                </option>
              ))}
            </select>
            {selectedVoice ? (
              <>
                <button
                  type="button"
                  disabled={
                    disabled ||
                    voiceBusy !== null ||
                    voiceRecording ||
                    (needsReference && !selectedVoiceIsReferenceReady)
                  }
                  onClick={previewVoice}
                  className="shrink-0 rounded-md bg-[#222d3b] px-2.5 py-1.5 text-[12px] font-bold uppercase tracking-[0.04em] text-[#8db8ef] transition-colors hover:bg-[#2a3a4d] disabled:cursor-not-allowed disabled:opacity-50"
                  title="Synthesize a short preview sentence with this voice"
                >
                  Preview
                  <HoverRing />
                </button>
                <button
                  type="button"
                  disabled={disabled || voiceBusy !== null || voiceRecording}
                  onClick={() => {
                    removeVoice().catch((error: unknown) => onError(messageOf(error)));
                  }}
                  aria-label="Delete voice"
                  className="shrink-0 rounded-md bg-[#3b2222] px-2.5 py-1.5 text-[12px] font-bold uppercase tracking-[0.04em] text-[#ef8d8d] transition-colors hover:bg-[#4d2a2a] disabled:cursor-not-allowed disabled:opacity-50"
                  title="Delete this reference voice from the browser"
                >
                  <Trash aria-hidden="true" className="inline-block size-3.5" />
                  <HoverRing />
                </button>
              </>
            ) : null}
          </div>
          {/* Ways to add a voice: an audio file, the microphone, or a lesson clip. */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-slate-400">
              {needsReference ? "Add reference" : "Add voice"}
            </span>
            <button
              type="button"
              disabled={disabled || voiceBusy !== null || voiceRecording}
              onClick={() => voiceFileInputRef.current?.click()}
              className="shrink-0 rounded-md bg-[#222d3b] px-2.5 py-1.5 text-[12px] font-bold uppercase tracking-[0.04em] text-[#8db8ef] transition-colors hover:bg-[#2a3a4d] disabled:cursor-not-allowed disabled:opacity-50"
              title={`Upload ${requiredVoiceSeconds}–${MAX_SAMPLE_SECONDS}s of clear narrator speech`}
            >
              Upload…
              <HoverRing />
            </button>
            <button
              type="button"
              disabled={disabled || voiceBusy !== null}
              onClick={toggleVoiceRecording}
              className={`shrink-0 rounded-md px-2.5 py-1.5 text-[12px] font-bold uppercase tracking-[0.04em] transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                voiceRecording
                  ? "bg-[#3b2222] text-[#ef8d8d] hover:bg-[#4d2a2a]"
                  : "bg-[#222d3b] text-[#8db8ef] hover:bg-[#2a3a4d]"
              }`}
              title={`Record ${requiredVoiceSeconds}–${MAX_SAMPLE_SECONDS}s of narrator speech`}
            >
              {voiceRecording ? "Stop" : "Record"}
              <HoverRing />
            </button>
            <button
              ref={lessonPickerButtonRef}
              type="button"
              disabled={disabled || voiceBusy !== null || voiceRecording}
              onClick={() => setLessonPickerOpen((open) => !open)}
              aria-expanded={lessonPickerOpen}
              aria-controls={lessonPickerOpen ? lessonPickerId : undefined}
              className="shrink-0 rounded-md bg-[#222d3b] px-2.5 py-1.5 text-[12px] font-bold uppercase tracking-[0.04em] text-[#8db8ef] transition-colors hover:bg-[#2a3a4d] disabled:cursor-not-allowed disabled:opacity-50"
              title="Take a reference clip from one of your lessons"
            >
              Lesson…
              <HoverRing />
            </button>
            <input
              ref={voiceFileInputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) {
                  handleVoiceFile(file);
                }
              }}
            />
          </div>
        </div>
      )}
      {provider !== "athanlab" && lessonPickerOpen ? (
        <NarratorLessonClipPicker
          id={lessonPickerId}
          disabled={disabled || voiceBusy !== null || voiceRecording}
          onUseClip={saveLessonClip}
          onClose={closeLessonPicker}
        />
      ) : null}
      {/* Always mounted, so the voice-task notices it fills are announced. */}
      <div role="status">
        {voiceBusy ? <p className="mt-1 text-[12px] text-slate-400">{voiceBusy}</p> : null}
        {voiceRecording ? (
          <div className="mt-1 space-y-1">
            <p className="text-[12px] text-amber-300">
              Recording… speak naturally for at least {requiredVoiceSeconds}s; stops automatically
              at {MAX_SAMPLE_SECONDS}s.
            </p>
            {isVoxCpm2 ? (
              <div className="rounded-md border border-slate-700 bg-[#121720] p-2 text-[11px] text-slate-300">
                <p className="text-slate-400">Optional calibration line (for Ultimate Cloning):</p>
                <p className="mt-0.5 text-slate-100">{BURMESE_CALIBRATION_SENTENCE}</p>
                <label className="mt-1 flex items-center gap-1.5 text-slate-300">
                  <input
                    type="checkbox"
                    checked={useCalibrationTranscript}
                    onChange={(event) => {
                      useCalibrationRef.current = event.target.checked;
                      setUseCalibrationTranscript(event.target.checked);
                    }}
                    className="size-3 accent-sky-500"
                  />
                  Save this line as the voice&apos;s transcript
                </label>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
      {isVoxCpm2 && selectedVoice ? (
        <div className="mt-2 space-y-1 rounded-md border border-slate-700/80 bg-[#121720] p-2 text-[12px]">
          <label
            htmlFor={transcriptInputId}
            className="block text-[11px] font-bold uppercase tracking-[0.04em] text-slate-400"
          >
            Reference transcript (Ultimate Cloning)
          </label>
          <textarea
            id={transcriptInputId}
            rows={2}
            value={transcriptDraft}
            disabled={disabled || voiceBusy !== null || voiceRecording}
            onChange={(event) => setTranscriptDraft(event.target.value)}
            placeholder="Exact words spoken in the reference recording…"
            className="w-full rounded-md border border-slate-600 bg-[#151a22] px-2 py-1 text-[11px] text-slate-200 placeholder:text-slate-500 disabled:opacity-50"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={
                disabled ||
                voiceBusy !== null ||
                voiceRecording ||
                transcriptDraft.trim() === selectedVoiceTranscript
              }
              onClick={saveTranscript}
              className="shrink-0 rounded-md bg-[#222d3b] px-2 py-1 text-[11px] font-bold uppercase tracking-[0.04em] text-[#8db8ef] transition-colors hover:bg-[#2a3a4d] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Save transcript
              <HoverRing />
            </button>
            <RecognizerSelect
              alternative="raj"
              label="Reference transcription"
              value={recognizer}
              onChange={setRecognizer}
              disabled={disabled || voiceBusy !== null || voiceRecording}
            />
            <button
              type="button"
              disabled={disabled || voiceBusy !== null || voiceRecording}
              onClick={autoTranscribe}
              className="shrink-0 rounded-md bg-[#222d3b] px-2 py-1 text-[11px] font-bold uppercase tracking-[0.04em] text-[#8db8ef] transition-colors hover:bg-[#2a3a4d] disabled:cursor-not-allowed disabled:opacity-50"
              title={
                recognizer === "raj"
                  ? "Use your local Raj server"
                  : "Transcribe in this browser. The first use downloads a language pack."
              }
            >
              Transcribe with {recognizerLabel}
              <HoverRing />
            </button>
          </div>
        </div>
      ) : null}
      {provider === "voxcpm2" ? (
        <p
          className={`mt-1 text-[12px] ${
            selectedVoiceIsReferenceReady ? "text-slate-400" : "text-amber-300"
          }`}
        >
          A {MIN_VOXCPM2_REFERENCE_SECONDS}–{MAX_SAMPLE_SECONDS}s narrator reference is required so
          every dialog keeps the same character. The selected sample goes to your private Modal
          deployment with each narration job. Modal stores each job&apos;s input and keeps its audio
          for up to 7 days. Supports Burmese (
          <span className="font-mono text-slate-300">my-MM</span>) and all 30 VoxCPM2 languages.
        </p>
      ) : null}
      {provider === "voxcpm2-local" ? (
        <p
          className={`mt-1 text-[12px] ${
            selectedVoiceIsReferenceReady ? "text-slate-400" : "text-amber-300"
          }`}
        >
          A {MIN_VOXCPM2_REFERENCE_SECONDS}–{MAX_SAMPLE_SECONDS}s narrator reference is required so
          every dialog keeps the same character on your local VoxCPM2 server. Supports Burmese (
          <span className="font-mono text-slate-300">my-MM</span>) and all 30 VoxCPM2 languages.
        </p>
      ) : null}
      {provider === "howard" ? (
        <p
          className={`mt-1 text-[12px] ${
            selectedVoiceIsReferenceReady ? "text-slate-400" : "text-amber-300"
          }`}
        >
          A {HOWARD_MIN_REFERENCE_SECONDS}–{MAX_SAMPLE_SECONDS}s narrator reference is required:
          Howard takes the speaker from it, so every dialog keeps the same voice. Use only a voice
          you have permission to clone.
        </p>
      ) : null}
    </>
  );
}
