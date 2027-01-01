import { useSyncExternalStore } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { MyLessonResult, OwnedLesson } from "@next-editor/infra";
import type { CaptionTrack, Recording } from "../core/src";
import type { ReplacementAudio } from "./narrationSegments";

const metadataListeners = new Set<() => void>();
let metadataVersion = 0;
function notifyMetadata() {
  metadataVersion += 1;
  metadataListeners.forEach((listener) => listener());
}

const state = vi.hoisted(() => ({
  myLessonQuery: {
    data: undefined as MyLessonResult | undefined,
    isPending: false,
    isError: false,
    refetch: vi.fn<() => Promise<unknown>>(async () => undefined),
  },
  authUser: {
    id: "user-1",
    email: "chan@example.com",
    name: "Chan",
    avatarUrl: null,
    username: "chan",
  } as {
    id: string;
    email: string;
    name: string | null;
    avatarUrl: string | null;
    username: string;
  } | null,
  recording: null as Recording | null,
  durationMs: 10_000,
  editorActor: {
    getSnapshot: () => ({
      context: { recording: state.recording, timeline: { currentTime: 0 } },
    }),
  },
  actions: {
    play: vi.fn<() => void>(),
    pause: vi.fn<() => void>(),
    seekTo: vi.fn<(time: number) => void>(),
    loadRecording: vi.fn<(recording: Recording) => void>(),
    addCaptionTrack: vi.fn<(recordingId: string, track: CaptionTrack) => void>(),
  },
  captionTrigger: {
    setEnabled: vi.fn<(event: { enabled: boolean }) => void>(),
    selectTrack: vi.fn<(event: { trackId: string; language: string }) => void>(),
  },
  captionGenStart: vi.fn<(recording: Recording) => Promise<void>>(async () => undefined),
  synthesizeTake: vi.fn<() => Promise<ReplacementAudio>>(),
  replaceLessonMedia: vi.fn<
    (input: {
      lessonId: string;
      recording: Recording;
      previousAudioFile: string | null;
      publishedNe: Uint8Array | null;
    }) => Promise<{
      outcome: "replaced";
      audioFile: string;
      previousAudioFile: string | null;
      duration: string;
    }>
  >(),
  invalidateQueries: vi.fn<() => Promise<void>>(async () => undefined),
}));

vi.mock("@next-editor/infra", () => ({
  useAuth: () => ({ user: state.authUser, isSignedIn: Boolean(state.authUser), isLoading: false }),
  useMyLesson: () => state.myLessonQuery,
  useStudioCapabilities: () => ({
    capabilities: { burmeseVoxCpm2: false, athanlab: false },
    isLoading: false,
  }),
  invalidateLessonDerivedQueries: () => state.invalidateQueries(),
  signInUrl: (returnTo: string) =>
    `/api/auth/google/login?returnTo=${encodeURIComponent(returnTo)}`,
}));

vi.mock("../../infra/client/upload/replaceLessonMedia", () => ({
  LessonReplaceError: class LessonReplaceError extends Error {
    readonly done: readonly string[] = [];
  },
  replaceLessonMedia: (input: {
    lessonId: string;
    recording: Recording;
    previousAudioFile: string | null;
    publishedNe: Uint8Array | null;
  }) => state.replaceLessonMedia(input),
}));

vi.mock("../components/Editor", () => ({
  default: ({ recordingUrl, overlay }: { recordingUrl?: string; overlay?: React.ReactNode }) => (
    <div data-testid="mock-editor" data-recording-url={recordingUrl}>
      {overlay}
    </div>
  ),
}));

vi.mock("../hooks/useNextEditorContext", () => ({
  useNextEditorMetadata: () => {
    useSyncExternalStore(
      (cb) => {
        metadataListeners.add(cb);
        return () => metadataListeners.delete(cb);
      },
      () => metadataVersion,
    );
    return {
      currentRecording: state.recording,
      isPlaying: false,
    };
  },
  useNextEditorPlayback: () => ({
    durationMs: state.durationMs,
    editorActor: state.editorActor,
  }),
  useNextEditorActions: () => state.actions,
  useLiveTime: () => 0,
}));

vi.mock("../contexts/NextEditorActorContext", () => ({
  NextEditorActorContext: {
    useActorRef: () => state.editorActor,
  },
}));

vi.mock("../hooks/useCaptionStore", () => ({
  useCaptionStoreTrigger: () => state.captionTrigger,
}));

vi.mock("../hooks/useCaptionGeneration", () => ({
  useCaptionGeneration: () => ({
    state: { status: "idle" as const },
    notice: null,
    start: state.captionGenStart,
    cancel: vi.fn<() => void>(),
  }),
}));

vi.mock("../hooks/useRecordingSettings", () => ({
  useRecordingSettings: () => ({ microphoneDeviceId: null, screenRecordingEnabled: false }),
}));

vi.mock("../storage/recordingSiblingMedia", () => ({
  loadRecordingNarration: async (rec: Recording) => rec.audioBlob ?? null,
}));

vi.mock("../core/src/utils/audioPeaks", () => ({
  computeAudioPeaks: async () => ({ peaks: new Float32Array([0.5, 0.5]), bucketMs: 100 }),
}));

vi.mock("./narrationSplice", async () => {
  const actual = await vi.importActual<typeof import("./narrationSplice")>("./narrationSplice");
  return {
    ...actual,
    decodeBlobToMono: async () => new Float32Array(24_000 * 10),
    encodeNarrationSamples: async () => new Blob(["spliced-audio"], { type: "audio/ogg" }),
  };
});

vi.mock("./segmentTts", async () => {
  const actual = await vi.importActual<typeof import("./segmentTts")>("./segmentTts");
  return {
    ...actual,
    synthesizeSegmentTake: () => state.synthesizeTake(),
  };
});

vi.mock("../studio/NarratorVoicePanel", () => ({
  default: () => <div data-testid="mock-narrator-voice-panel" />,
}));

vi.mock("../studio/AthanLabPanel", () => ({
  default: () => <div data-testid="mock-athanlab-panel" />,
}));

vi.mock("../studio/HowardPanel", () => ({
  default: () => <div data-testid="mock-howard-panel" />,
}));

import LessonNarrationEditRoute from "./LessonNarrationEditRoute";

function makeLesson(overrides: Partial<OwnedLesson> = {}): OwnedLesson {
  return {
    id: "lesson-1",
    slug: "intro-lesson-lesson1",
    title: "Intro to Rust",
    description: "",
    tags: [],
    ne: "media/lessons/lesson-1/lesson-1.ne",
    thumbnail: "default-thumbnail.webp",
    duration: "0:10",
    status: "published",
    publishedAt: 1_700_000_000_000,
    ...overrides,
  };
}

function makeRecording(overrides: Partial<Recording> = {}): Recording {
  return {
    version: 4,
    id: "rec-1",
    name: "Intro",
    frames: [],
    keyframeInterval: 120,
    duration: 10_000,
    createdAt: 1_700_000_000_000,
    audioBlob: new Blob(["original-audio"], { type: "audio/ogg" }),
    audioFile: "lesson-1-aaaa1111.ogg",
    streamFinalized: true,
    captions: [
      {
        id: "en-default",
        language: "en",
        default: true,
        cues: [
          { start: 1000, end: 3000, text: "Original line one" },
          { start: 4000, end: 6000, text: "Original line two" },
        ],
      },
    ],
    ...overrides,
  };
}

function renderRoute(path = "/edit/lesson-1") {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/edit/:lessonId" element={<LessonNarrationEditRoute />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  state.authUser = {
    id: "user-1",
    email: "chan@example.com",
    name: "Chan",
    avatarUrl: null,
    username: "chan",
  };
  state.myLessonQuery = {
    data: { status: "ok", lesson: makeLesson() },
    isPending: false,
    isError: false,
    refetch: vi.fn<() => Promise<unknown>>(async () => undefined),
  };
  state.recording = makeRecording();
  state.durationMs = 10_000;
  state.actions.play.mockReset();
  state.actions.pause.mockReset();
  state.actions.seekTo.mockReset();
  state.actions.loadRecording.mockReset();
  state.actions.addCaptionTrack.mockReset();
  state.captionTrigger.setEnabled.mockReset();
  state.captionTrigger.selectTrack.mockReset();
  state.captionGenStart.mockReset();
  state.synthesizeTake.mockReset();
  state.replaceLessonMedia.mockReset();
  state.invalidateQueries.mockReset();
  state.replaceLessonMedia.mockResolvedValue({
    outcome: "replaced",
    audioFile: "lesson-1-bbbb2222.ogg",
    previousAudioFile: "lesson-1-aaaa1111.ogg",
    duration: "0:11",
  });
  notifyMetadata();
});

describe("LessonNarrationEditRoute", () => {
  it("prompts sign-in when unauthenticated", () => {
    state.myLessonQuery.data = { status: "unauthenticated" };
    renderRoute();
    expect(screen.getByText(/Sign in to edit your lesson/i)).toBeInTheDocument();
  });

  it("refuses lessons not owned by the signed-in user", () => {
    state.myLessonQuery.data = { status: "not-found" };
    renderRoute("/edit/other-lesson");
    expect(screen.getByText(/Cannot edit this lesson/i)).toBeInTheDocument();
  });

  it.each([true, false])("retimes a longer take (had narration %s)", async (hadNarration) => {
    if (!hadNarration) {
      state.recording = makeRecording({ audioBlob: undefined, audioFile: undefined });
    }
    // 2.6s replacement on a 2.0s slot (+0.6s) should succeed and ripple the timeline!
    state.synthesizeTake.mockResolvedValue({
      samples: new Float32Array(24_000 * 2.6),
      sampleRate: 24_000,
      durationMs: 2600,
      previewBlob: new Blob(["wav"], { type: "audio/wav" }),
      source: "tts",
      seed: 42,
      providerLabel: "Pocket-TTS · Alba (built-in)",
      synthesizedText: "Corrected longer narration line",
    });

    renderRoute();

    const textarea = await screen.findByLabelText(/Narration script & subtitle/i);
    expect(textarea).toHaveValue("Original line one");
    await waitFor(() =>
      expect(Boolean(screen.queryByText(/No narration track yet/i))).toBe(!hadNarration),
    );

    fireEvent.change(textarea, { target: { value: "Corrected longer narration line" } });
    expect(state.actions.addCaptionTrack).toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /Regenerate TTS/i }));

    await waitFor(() => {
      expect(screen.getByText(/New audio ready/i)).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(state.actions.loadRecording).toHaveBeenCalled();
    });
    expect(screen.queryByText(/No narration track yet/i)).not.toBeInTheDocument();
    expect(Boolean(screen.queryByRole("button", { name: "Original audio" }))).toBe(hadNarration);

    const saveButton = screen.getByRole("button", { name: /Save changes/i });
    await waitFor(() => expect(saveButton).toBeEnabled());

    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(state.replaceLessonMedia).toHaveBeenCalledTimes(1);
    });

    const savedArg = state.replaceLessonMedia.mock.calls[0][0];
    expect(savedArg.lessonId).toBe("lesson-1");
    expect(savedArg.previousAudioFile).toBe(hadNarration ? "lesson-1-aaaa1111.ogg" : null);
    expect(savedArg.recording.captionFiles).toBeUndefined();
    expect(savedArg.recording.cameraBlob).toBeUndefined();
    // Lesson duration increased from 10_000ms to 10_600ms (+600ms).
    expect(savedArg.recording.duration).toBe(10_600);
    // Cue 1 grew to [1000, 3600] and Cue 2 shifted by +600ms to [4600, 6600].
    expect(savedArg.recording.captions?.[0].cues).toEqual([
      { start: 1000, end: 3600, text: "Corrected longer narration line" },
      { start: 4600, end: 6600, text: "Original line two" },
    ]);
    expect(screen.getByText(/Lesson updated/i)).toBeInTheDocument();
  });

  it("offers Auto-generate captions for lessons without existing captions", async () => {
    state.recording = makeRecording({ captions: undefined });
    renderRoute();

    const genBtn = await screen.findByRole("button", { name: /Auto-generate captions/i });
    fireEvent.click(genBtn);
    expect(state.captionGenStart).toHaveBeenCalledTimes(1);
  });
});
