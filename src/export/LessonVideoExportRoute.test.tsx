import { useSyncExternalStore } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { MyLessonResult, OwnedLesson } from "@next-editor/infra";
import type { Recording } from "../core/src";
import { cameraOverlayStore } from "../stores/cameraOverlayStore";
import type { LessonVideoExportResult } from "./videoExportEngine";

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
  hasEnded: false,
  durationMs: 60_000,
  captionsEnabled: false,
  captionTrackId: null as string | null,
  captionLanguage: null as string | null,
  screenSupported: true,
  cropped: true,
  editorActor: {
    getSnapshot: () => ({
      context: { recording: state.recording },
    }),
  },
  actions: {
    play: vi.fn<() => void>(),
    pause: vi.fn<() => void>(),
    seekTo: vi.fn<(time: number) => void>(),
    setPlaybackSpeed: vi.fn<(speed: number) => void>(),
    setVolume: vi.fn<(volume: number) => void>(),
    extendRecording: vi.fn<(recording: Recording) => void>(),
  },
  captionTrigger: {
    setEnabled: vi.fn<(event: { enabled: boolean }) => void>(),
    selectTrack: vi.fn<(event: { trackId: string; language: string }) => void>(),
  },
  recorderStop: vi.fn<() => Promise<LessonVideoExportResult>>(),
  recorderStart: vi.fn<() => void>(),
  recorderCancel: vi.fn<() => void>(),
  saveVideo: vi.fn<(payload: unknown) => void>(),
}));

vi.mock("@next-editor/infra", () => ({
  useAuth: () => ({ user: state.authUser, isSignedIn: Boolean(state.authUser), isLoading: false }),
  useMyLesson: () => state.myLessonQuery,
  signInUrl: (returnTo: string) =>
    `/api/auth/google/login?returnTo=${encodeURIComponent(returnTo)}`,
}));

vi.mock("../components/Editor", () => ({
  default: ({
    recordingUrl,
    hideControls,
    disableAutoplay,
    disablePersistedPlaybackSettings,
    interactionDisabled,
    overlay,
  }: {
    recordingUrl?: string;
    hideControls?: boolean;
    disableAutoplay?: boolean;
    disablePersistedPlaybackSettings?: boolean;
    interactionDisabled?: boolean;
    overlay?: React.ReactNode;
  }) => (
    <div
      data-testid="mock-editor"
      data-recording-url={recordingUrl}
      data-hide-controls={String(Boolean(hideControls))}
      data-disable-autoplay={String(Boolean(disableAutoplay))}
      data-disable-persisted={String(Boolean(disablePersistedPlaybackSettings))}
      data-interaction-disabled={String(Boolean(interactionDisabled))}
    >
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
      hasEnded: state.hasEnded,
    };
  },
  useNextEditorPlayback: () => ({
    durationMs: state.durationMs,
    editorActor: state.editorActor,
  }),
  useNextEditorActions: () => state.actions,
  useLiveTimeValue: () => 0,
}));

vi.mock("../hooks/useCaptionStore", () => ({
  useCaptionStore: () => ({
    enabled: state.captionsEnabled,
    trackId: state.captionTrackId,
    language: state.captionLanguage,
  }),
  useCaptionStoreTrigger: () => state.captionTrigger,
}));

vi.mock("../utils/displayCapture", () => ({
  isScreenCaptureSupported: () => state.screenSupported,
  acquireDisplayStream: vi.fn<() => Promise<MediaStream>>(
    async () =>
      ({
        getTracks: () => [],
        getVideoTracks: () => [],
        getAudioTracks: () => [],
      }) as unknown as MediaStream,
  ),
}));

vi.mock("../storage/screenRecordingSave", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../storage/screenRecordingSave")>();
  return {
    ...actual,
    saveLessonVideoLocally: (payload: unknown) => state.saveVideo(payload),
  };
});

vi.mock("./videoExportEngine", () => ({
  isRegionCaptureSupported: () => true,
  tryCropDisplayStream: vi.fn<() => Promise<boolean>>(async () => state.cropped),
  preloadLessonMedia: vi.fn<() => Promise<{ audioBlob: Blob | null; cameraBlob: Blob | null }>>(
    async () => ({ audioBlob: null, cameraBlob: null }),
  ),
  createLessonVideoRecorder: vi.fn<() => unknown>(() => ({
    prepare: vi.fn<() => Promise<{ hasAudio: boolean; audioSource: "tab"; mimeType: string }>>(
      async () => ({
        hasAudio: true,
        audioSource: "tab",
        mimeType: "video/webm",
      }),
    ),
    start: () => state.recorderStart(),
    stop: () => state.recorderStop(),
    cancel: () => state.recorderCancel(),
  })),
}));

const { default: LessonVideoExportRoute } = await import("./LessonVideoExportRoute");

const ownedDraft: OwnedLesson = {
  id: "lesson-1",
  slug: "my-draft-lesson",
  title: "My Draft Lesson",
  description: "",
  thumbnail: "",
  ne: "media/lessons/lesson-1/lesson-1.ne",
  duration: "1:00",
  tags: [],
  status: "draft",
  publishedAt: null,
};

const ownedPublished: OwnedLesson = {
  ...ownedDraft,
  id: "lesson-2",
  slug: "my-published-lesson",
  title: "My Published Lesson",
  status: "published",
  publishedAt: 1000,
};

function createRecording(overrides: Partial<Recording> = {}): Recording {
  return {
    id: "rec-1",
    name: "My Draft Lesson",
    version: 4,
    keyframeInterval: 5000,
    duration: 60_000,
    createdAt: 0,
    frames: [],
    streamFinalized: true,
    audioBlob: new Blob(["audio"], { type: "audio/ogg" }),
    cameraBlob: new Blob(["cam"], { type: "video/webm" }),
    captions: [
      {
        id: "en",
        language: "en",
        label: "EN",
        cues: [{ start: 0, end: 1000, text: "Hi" }],
        default: true,
      },
      { id: "my", language: "my", label: "MY", cues: [{ start: 0, end: 1000, text: "မင်္ဂလာပါ" }] },
    ],
    ...overrides,
  };
}

function renderRoute(path = "/export/lesson-1") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/export/:lessonId" element={<LessonVideoExportRoute />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("LessonVideoExportRoute", () => {
  beforeEach(() => {
    state.myLessonQuery = {
      data: { status: "ok", lesson: ownedDraft },
      isPending: false,
      isError: false,
      refetch: vi.fn<() => Promise<unknown>>(async () => undefined),
    };
    state.authUser = {
      id: "user-1",
      email: "chan@example.com",
      name: "Chan",
      avatarUrl: null,
      username: "chan",
    };
    state.recording = createRecording();
    state.hasEnded = false;
    state.captionsEnabled = false;
    state.captionTrackId = null;
    state.captionLanguage = null;
    state.screenSupported = true;
    state.cropped = true;
    Object.values(state.actions).forEach((fn) => fn.mockReset());
    state.captionTrigger.setEnabled.mockReset();
    state.captionTrigger.selectTrack.mockReset();
    state.recorderStart.mockReset();
    state.recorderStop.mockReset();
    state.recorderCancel.mockReset();
    state.saveVideo.mockReset();
    cameraOverlayStore.trigger.setVisible({ visible: true });
    cameraOverlayStore.trigger.setMinimized({ minimized: false });
  });

  it("blocks unauthenticated visitors and offers sign-in back to the export route", () => {
    state.myLessonQuery.data = { status: "unauthenticated" };
    state.authUser = null;

    renderRoute("/export/lesson-1");

    expect(
      screen.getByRole("heading", { name: "Sign in to export your lesson" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/api/auth/google/login?returnTo=%2Fexport%2Flesson-1",
    );
    expect(screen.queryByTestId("mock-editor")).not.toBeInTheDocument();
  });

  it("refuses lessons owned by someone else or missing from My Library", () => {
    state.myLessonQuery.data = { status: "not-found" };

    renderRoute("/export/other-users-lesson");

    expect(screen.getByRole("heading", { name: "Cannot export this lesson" })).toBeInTheDocument();
    expect(
      screen.getByText(/only available for your own recordings in My Library/i),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("mock-editor")).not.toBeInTheDocument();
  });

  it.each([
    ["draft", ownedDraft],
    ["published", ownedPublished],
  ] as const)("mounts the export editor for an owned %s lesson", (_label, lesson) => {
    state.myLessonQuery.data = { status: "ok", lesson };

    renderRoute(`/export/${lesson.id}`);

    const editor = screen.getByTestId("mock-editor");
    expect(editor).toHaveAttribute("data-recording-url", `/${lesson.ne}`);
    expect(editor).toHaveAttribute("data-hide-controls", "true");
    expect(editor).toHaveAttribute("data-disable-autoplay", "true");
    expect(editor).toHaveAttribute("data-disable-persisted", "true");
    expect(screen.getByRole("heading", { name: lesson.title })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "My Library" })).toHaveAttribute(
      "href",
      "/learn/@chan",
    );
  });

  it("allows toggling captions, camera overlay, narration audio, and player bar", () => {
    state.captionsEnabled = true;

    renderRoute("/export/lesson-1");

    const captionsSwitch = screen.getByRole("switch", { name: "Captions" });
    expect(captionsSwitch).toHaveAttribute("aria-checked", "true");
    fireEvent.click(captionsSwitch);
    expect(state.captionTrigger.setEnabled).toHaveBeenCalledWith({ enabled: false });

    const trackSelect = screen.getByRole("combobox", { name: "Caption track" });
    fireEvent.change(trackSelect, { target: { value: "my" } });
    expect(state.captionTrigger.selectTrack).toHaveBeenCalledWith({
      trackId: "my",
      language: "my",
    });

    const cameraSwitch = screen.getByRole("switch", { name: "Camera" });
    expect(cameraSwitch).toHaveAttribute("aria-checked", "true");
    fireEvent.click(cameraSwitch);
    expect(cameraOverlayStore.getSnapshot().context.visible).toBe(false);

    const narrationSwitch = screen.getByRole("switch", { name: "Narration" });
    expect(narrationSwitch).toHaveAttribute("aria-checked", "true");
    fireEvent.click(narrationSwitch);
    expect(narrationSwitch).toHaveAttribute("aria-checked", "false");

    const playerBarSwitch = screen.getByRole("switch", { name: "Player bar" });
    expect(playerBarSwitch).toHaveAttribute("aria-checked", "false");
    fireEvent.click(playerBarSwitch);
    expect(playerBarSwitch).toHaveAttribute("aria-checked", "true");
    expect(screen.getByTestId("mock-editor")).toHaveAttribute("data-hide-controls", "false");
  });

  it("disables captions, camera, and narration toggles when the lesson lacks those tracks", () => {
    state.recording = createRecording({
      audioBlob: undefined,
      audioUrl: undefined,
      audioFile: undefined,
      cameraBlob: undefined,
      cameraUrl: undefined,
      cameraFile: undefined,
      captions: [],
    });

    renderRoute("/export/lesson-1");

    expect(screen.getByRole("switch", { name: "Captions" })).toBeDisabled();
    expect(screen.getByRole("switch", { name: "Camera" })).toBeDisabled();
    expect(screen.getByRole("switch", { name: "Narration" })).toBeDisabled();
  });

  it("normalizes playback to 1x from t=0, records, and downloads automatically when playback ends", async () => {
    const exportedBlob = new Blob(["final-video"], { type: "video/webm" });
    state.recorderStop.mockResolvedValue({
      blob: exportedBlob,
      mimeType: "video/webm",
      hasAudio: true,
      durationMs: 60_000,
    });

    renderRoute("/export/lesson-1");

    fireEvent.click(screen.getByRole("button", { name: "Export Video" }));

    await waitFor(() => {
      expect(state.recorderStart).toHaveBeenCalledTimes(1);
      expect(state.actions.play).toHaveBeenCalledTimes(1);
    });
    expect(state.actions.setPlaybackSpeed).toHaveBeenCalledWith(1);
    expect(state.actions.setVolume).toHaveBeenCalledWith(1);
    expect(state.actions.seekTo).toHaveBeenCalledWith(0);
    expect(screen.getByTestId("mock-editor")).toHaveAttribute("data-interaction-disabled", "true");

    // Simulate playback reaching the end of the lesson.
    act(() => {
      state.hasEnded = true;
      notifyMetadata();
    });

    await waitFor(
      () => {
        expect(state.saveVideo).toHaveBeenCalledWith({
          blob: exportedBlob,
          mimeType: "video/webm",
          slug: "my-draft-lesson",
          hasAudio: true,
        });
      },
      { timeout: 2000 },
    );
    expect(screen.getByRole("status")).toHaveTextContent("Export complete");
  });
});
