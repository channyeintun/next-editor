import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { AthanLabPanelProps } from "./AthanLabPanel";
import type { HowardPanelProps } from "./HowardPanel";
import type { synthesizeNarrationAhead } from "./inPageDirector";
import type { runStudioRender } from "./runStudioRender";
import type { SavedCustomVoice } from "./tts/customVoices";
import type { VoiceProfile } from "./tts/profiles";

const studio = vi.hoisted(() => ({
  searchParams: new URLSearchParams(),
  runRender: vi.fn<typeof runStudioRender>(),
  voices: [] as SavedCustomVoice[],
  synthesizePocket: vi.fn<() => Promise<Uint8Array>>(),
  /** When set, the voice library read waits on this instead of resolving `voices`. */
  voicesLoad: null as Promise<SavedCustomVoice[]> | null,
  capabilities: { athanlab: false, burmeseVoxCpm2: false },
  athanLabPanel: null as AthanLabPanelProps | null,
  howardPanel: null as HowardPanelProps | null,
  /** The voice the last plan build synthesized with. */
  builtVoiceProfile: undefined as VoiceProfile | undefined,
  /** The workflow's narration pass, one call per lesson. */
  narrateAhead: vi.fn<typeof synthesizeNarrationAhead>(),
  /** The lesson a Burmese voice opens on; the English one unless a test says otherwise. */
  burmeseDefaultSlug: "english-script",
  /** Screen recording switched on, on a browser that has it. */
  screenCapture: false,
  acquireDisplay: vi.fn<() => Promise<MediaStream>>(),
  /** Every script load, whichever lesson it was. */
  loadScript: vi.fn<(slug: string, options?: { latest?: boolean }) => void>(),
  /** Every change the studio makes to the URL, as the updater it hands react-router. */
  setSearchParams: vi.fn<(update: (current: URLSearchParams) => URLSearchParams) => void>(),
  /** The lesson list as useStudioLessons reports it. */
  lessons: { status: "ready", error: null } as {
    status: "loading" | "ready" | "error";
    error: string | null;
  },
}));

vi.mock("react-router", () => ({
  useSearchParams: () => [studio.searchParams, studio.setSearchParams],
}));

vi.mock("@next-editor/infra", () => ({
  invalidateAthanLabAccount: () => Promise.resolve(),
  THUMBNAIL_ACCEPT: "image/png,image/jpeg",
  useMyLessons: () => ({ data: [], isPending: false, isError: false, error: null }),
  useMyPlaylists: () => ({ data: [] }),
  invalidateLessonDerivedQueries: () => Promise.resolve(),
  UploadLessonModal: ({ onClose }: { onClose: () => void }) => (
    <button type="button" onClick={onClose}>
      Close draft upload
    </button>
  ),
  useAuth: () => ({ user: null, isLoading: false }),
  useStudioCapabilities: () => ({ capabilities: studio.capabilities, isLoading: false }),
}));

vi.mock("./AthanLabPanel", () => ({
  default: (props: AthanLabPanelProps) => {
    studio.athanLabPanel = props;
    return null;
  },
}));
vi.mock("./HowardPanel", () => ({
  default: (props: HowardPanelProps) => {
    studio.howardPanel = props;
    return null;
  },
}));
vi.mock("../contexts/NextEditorActorContext", () => ({
  NextEditorActorContext: { useActorRef: () => ({}) },
}));
vi.mock("../hooks/useNextEditorContext", () => ({
  useNextEditorActions: () => ({ editorRef: { current: null } }),
}));
vi.mock("../contexts/RuntimePanelStoreContext", () => ({
  useRuntimePanelStore: () => ({ store: {} }),
}));
vi.mock("../contexts/SlidesStoreContext", () => ({ useSlidesStore: () => ({ store: {} }) }));
vi.mock("../contexts/WhiteboardStoreContext", () => ({
  useWhiteboardStore: () => ({ store: {} }),
}));
vi.mock("../hooks/useWorkspace", () => ({ useWorkspaceActions: () => ({}) }));
vi.mock("../hooks/useNodeRuntime", () => ({
  useNodeRuntimeActions: () => ({}),
  useNodeRuntimeMetadata: () => ({}),
  useNodeRuntimeSnapshotGetter: () => () => null,
}));
vi.mock("../contexts/PreviewPanelContext", () => ({
  usePreviewPanel: () => ({ openPreview: () => {}, closePreview: () => {} }),
}));
vi.mock("../contexts/PreviewAdapterHandleContext", () => ({
  usePreviewAdapterHandle: () => ({
    snapshotGetter: { current: null },
    previewCommandExecutor: { current: null },
    previewScreenshotCapturer: { current: null },
  }),
}));
vi.mock("../components/tour/productTour", () => ({ markTourSeen: () => {} }));
vi.mock("../hooks/useRecordingSettings", () => ({
  useRecordingSettings: () => ({ screenRecordingEnabled: studio.screenCapture }),
}));
vi.mock("../utils/displayCapture", () => ({
  acquireDisplayStream: studio.acquireDisplay,
  isScreenCaptureSupported: () => studio.screenCapture,
}));
// The plan carries what the controller reads back: the slug and title it
// records and the runtime its mode defaults from.
vi.mock("./inPageDirector", () => ({
  buildPlanFromScript: (
    script: { lesson: unknown; runtime: unknown },
    options: { voiceProfile?: VoiceProfile },
  ) => {
    studio.builtVoiceProfile = options.voiceProfile;
    return Promise.resolve({
      plan: { lesson: script.lesson, runtime: script.runtime },
      narration: { blob: new Blob(), bytes: new Uint8Array(), audioSha256: "0".repeat(64) },
      warnings: [],
    });
  },
  synthesizeNarrationAhead: studio.narrateAhead,
}));
vi.mock("./buildTestRender", () => ({
  buildTestRender: async (script: { lesson: unknown; runtime: unknown }) => ({
    plan: { lesson: script.lesson, runtime: script.runtime },
    narration: null,
    warnings: [],
  }),
}));
vi.mock("./runStudioRender", () => ({
  runStudioRender: studio.runRender,
  WAITING_FOR_VISIBLE_TAB_PHASE: "waiting-for-visible-tab",
}));
vi.mock("./tts/pocketSynth", () => ({ synthesizePocketWav: studio.synthesizePocket }));
vi.mock("./tts/modalVoxCpm2Synth", () => ({
  synthesizeModalVoxCpm2Wav: () => Promise.reject(new Error("unused")),
}));
vi.mock("./tts/customVoices", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./tts/customVoices")>()),
  listCustomVoices: () => studio.voicesLoad ?? Promise.resolve(studio.voices),
  deleteCustomVoice: () => Promise.resolve(),
}));
// One English script that can start with the default English provider, one
// Burmese script that cannot, and one published script that this studio's
// schema no longer accepts. Their facts are the lesson list's; only load()
// reads a script.
vi.mock("./plans", async (importOriginal) => {
  const published = (
    slug: string,
    locale: string,
    script: () => { lesson: unknown; runtime: unknown; scenes: unknown[] },
  ) => ({
    title: slug,
    locale,
    runtimeMode: "fixture",
    imported: false,
    id: slug.charAt(0).repeat(64),
    problem: null,
    load: async (options?: { latest?: boolean }) => {
      studio.loadScript(slug, options);
      return { id: slug.charAt(0).repeat(64), script: script() };
    },
  });
  const sources = Object.assign(Object.create(null) as Record<string, unknown>, {
    "english-script": published("english-script", "en-US", () => ({
      lesson: { slug: "english-script", title: "English script", locale: "en-US" },
      runtime: { kind: "none" },
      scenes: [],
    })),
    "burmese-script": published("burmese-script", "my-MM", () => ({
      lesson: { slug: "burmese-script", title: "Burmese script", locale: "my-MM" },
      runtime: { kind: "none" },
      scenes: [],
    })),
    "broken-script": published("broken-script", "en-US", () => {
      throw new Error('Unrecognized key: "legacyField"');
    }),
  });
  return {
    ...(await importOriginal<typeof import("./plans")>()),
    defaultStudioPlanSlugFor: (language: string) =>
      language === "my" ? studio.burmeseDefaultSlug : "english-script",
    // No published lessons until the list is read.
    useStudioLessons: () => ({
      ...studio.lessons,
      sources: studio.lessons.status === "ready" ? sources : Object.create(null),
    }),
    parseLessonScriptYaml: () => {
      throw new Error("unused");
    },
  };
});

// jsdom has no IndexedDB; the workflow's thumbnails live there.
vi.mock("./workflow/workflowStorage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./workflow/workflowStorage")>()),
  storeWorkflowThumbnails: () => Promise.resolve(),
  loadWorkflowThumbnail: () => Promise.resolve(null),
  clearWorkflowThumbnails: () => Promise.resolve(),
}));

const { default: StudioController } = await import("./StudioController");

const narrator: SavedCustomVoice = {
  id: "voice-1",
  name: "Narrator",
  createdAtIso: "2026-01-01T00:00:00.000Z",
  sampleRate: 24_000,
  samples: new Float32Array(24_000 * 6),
  sampleSha256: "narrator-sha",
};

function renderController(Controller = StudioController) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <Controller />
    </QueryClientProvider>,
  );
}

let freshInstances = 0;

/**
 * A fresh StudioController module for an autostart test: the unattended render
 * is one-shot per module load. The query string makes a separate instance of
 * this module only — React and React Query stay the shared ones.
 */
async function freshStudioController(): Promise<typeof StudioController> {
  freshInstances += 1;
  const module = (await import(
    /* @vite-ignore */ `./StudioController.tsx?instance=${freshInstances}`
  )) as typeof import("./StudioController");
  return module.default;
}

/** Long enough for every effect and resolved promise of the mount to settle. */
const settle = () => act(() => new Promise((resolve) => window.setTimeout(resolve, 20)));

/** Report an automation-controlled browser (navigator.webdriver) until restored. */
function stubWebdriver(): () => void {
  const own = Object.getOwnPropertyDescriptor(navigator, "webdriver");
  Object.defineProperty(navigator, "webdriver", { configurable: true, get: () => true });
  return () => {
    if (own) Object.defineProperty(navigator, "webdriver", own);
    else delete (navigator as { webdriver?: boolean }).webdriver;
  };
}

/** The header badge: the status region whose text starts with its sr-only label. */
function renderStatus(): HTMLElement {
  const region = screen
    .getAllByRole("status")
    .find((element) => element.textContent?.startsWith("Render status:"));
  if (!region) throw new Error("No render status region");
  return region;
}

function startButton(): HTMLElement {
  return screen.getByRole("button", { name: /^(start render|render again)$/i });
}

describe("StudioController status messages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    studio.searchParams = new URLSearchParams();
    studio.voices = [];
  });

  it("announces render progress and its failure, also while the console is collapsed", async () => {
    let failRender: (error: Error) => void = () => {};
    studio.runRender.mockImplementation((_plan, _mode, deps) => {
      deps.onPhase?.("perform");
      return new Promise((_resolve, reject) => {
        failRender = reject;
      });
    });
    renderController();
    expect(renderStatus()).toHaveTextContent("Render status: ready");

    fireEvent.click(startButton());
    await waitFor(() => expect(renderStatus()).toHaveTextContent("Render status: perform"));

    fireEvent.click(screen.getByRole("button", { name: "Studio render console" }));
    failRender(new Error("The live preview command bridge is not mounted"));

    await waitFor(() => expect(renderStatus()).toHaveTextContent("Render status: failed"));
    fireEvent.click(screen.getByRole("button", { name: "Studio render console" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The live preview command bridge is not mounted",
    );
  });

  it("asks for the tab in front while the render holds for it, also while collapsed", async () => {
    let finishWait: () => void = () => {};
    studio.runRender.mockImplementation((_plan, _mode, deps) => {
      deps.onPhase?.("waiting-for-visible-tab");
      return new Promise((_resolve, reject) => {
        finishWait = () => {
          deps.onPhase?.("start-recording");
          reject(new Error("stopped by the test"));
        };
      });
    });
    renderController();
    fireEvent.click(startButton());
    await waitFor(() =>
      expect(renderStatus()).toHaveTextContent("Render status: waiting-for-visible-tab"),
    );
    fireEvent.click(screen.getByRole("button", { name: "Studio render console" }));
    expect(screen.getByText(/Bring this tab to the front/)).toBeVisible();
    // The tab strip is the cue Chan can see from another tab.
    expect(document.title).toBe("Waiting for you · Studio | Next Editor");

    finishWait();
    await waitFor(() => expect(renderStatus()).toHaveTextContent("Render status: failed"));
    expect(screen.queryByText(/Bring this tab to the front/)).toBeNull();
    // The title is set in an effect of the render that shows the failure: it
    // can land a moment after the status text does.
    await waitFor(() => expect(document.title).toBe("Studio | Next Editor"));
  });

  // Over the stage it covered code the performance pointed at, and it sat in
  // every frame of the screen recording.
  it("steps off the screen while the recorder runs, and comes back after it", async () => {
    let finishPerform: () => void = () => {};
    studio.runRender.mockImplementation((_plan, _mode, deps) => {
      deps.onPhase?.("perform");
      return new Promise((_resolve, reject) => {
        finishPerform = () => {
          deps.onPhase?.("qa");
          reject(new Error("stopped by the test"));
        };
      });
    });
    renderController();
    const panel = renderStatus().closest(".fixed");

    fireEvent.click(startButton());
    await waitFor(() => expect(renderStatus()).toHaveTextContent("Render status: perform"));
    expect(panel).toHaveClass("invisible");

    finishPerform();
    await waitFor(() => expect(renderStatus()).toHaveTextContent("Render status: failed"));
    expect(panel).not.toHaveClass("invisible");
  });

  it("keeps the collapse toggle's name constant while aria-expanded reports the state", () => {
    renderController();
    const toggle = screen.getByRole("button", { name: "Studio render console" });
    // The body stays mounted under the hidden attribute.
    const lessonSelect = screen.getByRole("combobox", { name: "Lesson to render" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(lessonSelect).toBeVisible();

    fireEvent.click(toggle);
    expect(toggle).toHaveAccessibleName("Studio render console");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(lessonSelect).not.toBeVisible();

    fireEvent.click(toggle);
    expect(toggle).toHaveAccessibleName("Studio render console");
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(lessonSelect).toBeVisible();
  });

  it("says what Studio does and links to the script guide", () => {
    renderController();

    expect(screen.getByText(/Studio narrates it, performs it in this editor/)).toBeVisible();
    const guide = screen.getByRole("link", { name: "How to write a script" });
    expect(guide).toHaveAttribute("href", expect.stringContaining("lesson-script-authoring.md"));
    expect(guide).toHaveAttribute("target", "_blank");
    expect(guide).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("opens on a lesson the stored voice can speak when the URL names none", () => {
    studio.burmeseDefaultSlug = "burmese-script";
    try {
      // A first visit has the English voice, which cannot speak the Burmese default.
      const firstVisit = renderController();
      const lesson = () => screen.getByRole("combobox", { name: "Lesson to render" });
      expect(lesson()).toHaveValue("english-script");
      expect(startButton()).toBeEnabled();
      firstVisit.unmount();

      localStorage.setItem("next-editor:studio:narration-provider", "athanlab");
      renderController();
      expect(lesson()).toHaveValue("burmese-script");
    } finally {
      studio.burmeseDefaultSlug = "english-script";
    }
  });

  it("describes the disabled Start button with its reason, without announcing the reason", () => {
    studio.searchParams = new URLSearchParams("plan=burmese-script");
    renderController();

    const start = startButton();
    expect(start).toBeDisabled();
    expect(start).toHaveAccessibleDescription(/needs Burmese narration/);
    const reason = screen.getByText(/needs Burmese narration/);
    expect(reason.closest('[role="status"], [role="alert"], [aria-live]')).toBeNull();
  });

  it("keeps the console up for a script that no longer parses, and reports why on Start", async () => {
    studio.searchParams = new URLSearchParams("plan=broken-script");
    renderController();

    // The label comes from the lesson list, which knows the mode without the script.
    expect(screen.getByText(/^runtime/).textContent).toMatch(/^runtime fixture · run #/);
    const start = startButton();
    expect(start).toBeEnabled();

    fireEvent.click(start);
    expect(await screen.findByRole("alert")).toHaveTextContent('Unrecognized key: "legacyField"');
    expect(studio.runRender).not.toHaveBeenCalled();
  });

  it("says the lesson the URL names is not there, and keeps Start from it", () => {
    studio.searchParams = new URLSearchParams("plan=no-such-lesson");
    renderController();

    const start = startButton();
    expect(start).toBeDisabled();
    expect(start).toHaveAccessibleDescription(/Unknown lesson "no-such-lesson"/);
    expect(screen.getByText(/^runtime/).textContent).toMatch(/^runtime \? · run #/);
  });

  it("says the published lessons could not be read", () => {
    studio.lessons = { status: "error", error: "HTTP 500." };
    try {
      renderController();
      const start = startButton();
      expect(start).toBeDisabled();
      expect(start).toHaveAccessibleDescription(/published lessons could not be read.*HTTP 500/);
    } finally {
      studio.lessons = { status: "ready", error: null };
    }
  });

  // getDisplayMedia needs the click's user activation, which an earlier await
  // (such as fetching the script) would spend.
  it("asks for the screen before it waits for the script", async () => {
    studio.screenCapture = true;
    studio.acquireDisplay.mockRejectedValue(new Error("dismissed"));
    studio.runRender.mockReturnValue(new Promise(() => {}));
    try {
      renderController();
      await settle();

      fireEvent.click(startButton());
      // Before anything the click handler awaits.
      expect(studio.acquireDisplay).toHaveBeenCalledTimes(1);
      expect(studio.loadScript).not.toHaveBeenCalled();

      await waitFor(() => expect(studio.runRender).toHaveBeenCalledTimes(1));
      // Read as it is published now: the index is asked for again first.
      expect(studio.loadScript).toHaveBeenCalledWith(
        "english-script",
        expect.objectContaining({ latest: true }),
      );
    } finally {
      studio.screenCapture = false;
    }
  });

  it("shows the lesson the URL names in the picker when the list does not have it", () => {
    studio.searchParams = new URLSearchParams("plan=no-such-lesson");
    renderController();

    const picker = screen.getByRole("combobox", { name: "Lesson to render" });
    expect(picker).toHaveValue("no-such-lesson");
    expect(screen.getByRole("option", { name: "no-such-lesson (not available)" })).toBeDisabled();
    // Every listed lesson is a change away, the first one too.
    fireEvent.change(picker, { target: { value: "broken-script" } });
    const update = studio.setSearchParams.mock.calls.at(-1)?.[0];
    expect(update?.(new URLSearchParams("plan=no-such-lesson")).get("plan")).toBe("broken-script");
  });
});

describe("StudioController preferences", () => {
  let ownLocalStorage: PropertyDescriptor | undefined;

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    studio.searchParams = new URLSearchParams();
    studio.voices = [];
    ownLocalStorage = Object.getOwnPropertyDescriptor(window, "localStorage");
  });

  afterEach(() => {
    if (ownLocalStorage) Object.defineProperty(window, "localStorage", ownLocalStorage);
    else delete (window as { localStorage?: Storage }).localStorage;
  });

  it("falls back to the default provider and voice where site data is blocked", () => {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    });
    renderController();

    expect(screen.getByRole("combobox", { name: "Narration language and provider" })).toHaveValue(
      "pocket",
    );
    expect(screen.getByRole("combobox", { name: "Narrator voice" })).toHaveValue("default");
  });
});

describe("StudioController unattended render", () => {
  let restoreWebdriver: () => void = () => {};

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    studio.voices = [];
    restoreWebdriver = stubWebdriver();
  });

  afterEach(() => {
    restoreWebdriver();
    studio.voicesLoad = null;
    studio.capabilities = { athanlab: false, burmeseVoxCpm2: false };
    studio.athanLabPanel = null;
    studio.howardPanel = null;
  });

  it("waits for the saved voices, then renders with the stored one", async () => {
    let resolveVoices: (voices: SavedCustomVoice[]) => void = () => {};
    studio.voicesLoad = new Promise((resolve) => {
      resolveVoices = resolve;
    });
    localStorage.setItem("next-editor:studio:voice-choice", narrator.id);
    studio.runRender.mockReturnValue(new Promise(() => {}));
    studio.searchParams = new URLSearchParams("autostart=1");
    renderController(await freshStudioController());

    await settle();
    expect(studio.runRender).not.toHaveBeenCalled();

    resolveVoices([narrator]);
    await waitFor(() => expect(studio.runRender).toHaveBeenCalledTimes(1));
    expect(studio.builtVoiceProfile).toMatchObject({ customVoiceId: narrator.id });
  });

  it("renders in English when the stored VoxCPM2 provider is not enabled, as the console falls back", async () => {
    localStorage.setItem("next-editor:studio:narration-provider", "voxcpm2");
    studio.runRender.mockReturnValue(new Promise(() => {}));
    studio.searchParams = new URLSearchParams("autostart=1");
    renderController(await freshStudioController());

    await waitFor(() => expect(studio.runRender).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("combobox", { name: "Narration language and provider" })).toHaveValue(
      "pocket",
    );
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("waits for a ready AthanLab panel before an AthanLab render", async () => {
    studio.capabilities = { athanlab: true, burmeseVoxCpm2: false };
    localStorage.setItem("next-editor:studio:narration-provider", "athanlab");
    studio.runRender.mockReturnValue(new Promise(() => {}));
    studio.searchParams = new URLSearchParams("plan=burmese-script&autostart=1");
    renderController(await freshStudioController());

    await settle();
    const panel = studio.athanLabPanel;
    if (!panel) throw new Error("AthanLabPanel not rendered");
    act(() => panel.onReadyChange(false, "Checking your AthanLab key…", false));
    await settle();
    expect(studio.runRender).not.toHaveBeenCalled();

    act(() => {
      panel.onVoiceChange("voice-a", "Voice A");
      panel.onReadyChange(true, null, true);
    });
    await waitFor(() => expect(studio.runRender).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("waits for the Howard server to name its model, then narrates keyed by it", async () => {
    localStorage.setItem("next-editor:studio:narration-provider", "howard");
    localStorage.setItem("next-editor:studio:voice-choice", narrator.id);
    studio.voices = [narrator];
    studio.runRender.mockReturnValue(new Promise(() => {}));
    studio.searchParams = new URLSearchParams("plan=burmese-script&autostart=1");
    renderController(await freshStudioController());

    await settle();
    // Offered to every account: Howard needs no flag and no key.
    expect(screen.getByRole("combobox", { name: "Narration language and provider" })).toHaveValue(
      "howard",
    );
    const panel = studio.howardPanel;
    if (!panel) throw new Error("HowardPanel not rendered");
    expect(studio.runRender).not.toHaveBeenCalled();

    // No server has ever answered, so there is no model to key narration by.
    act(() =>
      panel.onServerChange({
        modelId: null,
        reachable: false,
        reason: "Howard: no server answers at http://127.0.0.1:8080",
      }),
    );
    await settle();
    expect(studio.runRender).not.toHaveBeenCalled();
    expect(startButton()).toBeDisabled();

    act(() =>
      panel.onServerChange({ modelId: "Howard-0.6B-Q8_0.gguf", reachable: true, reason: null }),
    );
    await waitFor(() => expect(studio.runRender).toHaveBeenCalledTimes(1));
    expect(studio.builtVoiceProfile).toMatchObject({
      providerId: "howard-local",
      serverModelId: "Howard-0.6B-Q8_0.gguf",
      referenceVoiceId: narrator.id,
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("renders with Howard from kept narration while its server is off", async () => {
    localStorage.setItem("next-editor:studio:narration-provider", "howard");
    localStorage.setItem("next-editor:studio:voice-choice", narrator.id);
    studio.voices = [narrator];
    studio.runRender.mockReturnValue(new Promise(() => {}));
    studio.searchParams = new URLSearchParams("plan=burmese-script&autostart=1");
    renderController(await freshStudioController());

    await settle();
    const panel = studio.howardPanel;
    if (!panel) throw new Error("HowardPanel not rendered");
    // The server named this model on an earlier day; nothing answers now.
    act(() =>
      panel.onServerChange({
        modelId: "Howard-0.6B-Q8_0.gguf",
        reachable: false,
        reason: "Howard: no server answers at http://127.0.0.1:8080",
      }),
    );

    await waitFor(() => expect(studio.runRender).toHaveBeenCalledTimes(1));
    expect(studio.builtVoiceProfile).toMatchObject({ serverModelId: "Howard-0.6B-Q8_0.gguf" });
  });

  it("waits while the lesson list is being read", async () => {
    studio.lessons = { status: "loading", error: null };
    try {
      studio.searchParams = new URLSearchParams("autostart=1");
      renderController(await freshStudioController());
      await settle();
      expect(studio.runRender).not.toHaveBeenCalled();
      expect(screen.queryByRole("alert")).toBeNull();
    } finally {
      studio.lessons = { status: "ready", error: null };
    }
  });

  it("fails at once on a lesson the list does not name", async () => {
    studio.searchParams = new URLSearchParams("plan=no-such-lesson&autostart=1");
    renderController(await freshStudioController());

    expect(await screen.findByRole("alert")).toHaveTextContent('Unknown lesson "no-such-lesson"');
    expect(studio.runRender).not.toHaveBeenCalled();
  });

  it("fails at once when the published lessons cannot be read", async () => {
    studio.lessons = { status: "error", error: "HTTP 500." };
    try {
      studio.searchParams = new URLSearchParams("autostart=1");
      renderController(await freshStudioController());

      expect((await screen.findByRole("alert")).textContent).toMatch(
        /published lessons could not be read.*HTTP 500/,
      );
      expect(studio.runRender).not.toHaveBeenCalled();
    } finally {
      studio.lessons = { status: "ready", error: null };
    }
  });

  it("refuses a script the provider cannot narrate with the Start guard's own reason", async () => {
    studio.searchParams = new URLSearchParams("plan=burmese-script&autostart=1");
    renderController(await freshStudioController());

    const alert = await screen.findByRole("alert");
    const guardReason = screen.getByText(/needs Burmese narration/, {
      selector: "#studio-start-blocked-reason",
    });
    expect(alert.textContent).toBe(guardReason.textContent);
    expect(studio.runRender).not.toHaveBeenCalled();
  });
});

// The library itself is NarratorVoicePanel's (NarratorVoicePanel.test.tsx);
// these pin what the console does with what the panel reports.
describe("StudioController narrator voice", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    studio.searchParams = new URLSearchParams();
    studio.voices = [narrator];
    localStorage.setItem("next-editor:studio:voice-choice", narrator.id);
  });

  it("renders with the voice the panel reports", async () => {
    studio.runRender.mockReturnValue(new Promise(() => {}));
    renderController();
    // The library has been read once the selected voice's controls appear; the
    // panel reports from an effect of that commit.
    await screen.findByRole("button", { name: "Preview" });
    await act(() => Promise.resolve());

    fireEvent.click(startButton());

    await waitFor(() => expect(studio.runRender).toHaveBeenCalledTimes(1));
    expect(studio.builtVoiceProfile).toMatchObject({ customVoiceId: narrator.id });
  });

  it("holds Start render and the provider select while a voice task runs", async () => {
    studio.synthesizePocket.mockReturnValue(new Promise(() => {}));
    renderController();
    expect(startButton()).toBeEnabled();

    fireEvent.click(await screen.findByRole("button", { name: "Preview" }));

    await waitFor(() => expect(startButton()).toBeDisabled());
    expect(
      screen.getByRole("combobox", { name: "Narration language and provider" }),
    ).toBeDisabled();
    expect(screen.getByText('Synthesizing a preview with "Narrator"…')).toBeInTheDocument();
  });
});

describe("StudioController run history", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    studio.searchParams = new URLSearchParams();
    studio.voices = [];
  });

  /** A passing render of english-script; equal semantics make the two runs repeatable. */
  function passingRun(name: string): Awaited<ReturnType<typeof runStudioRender>> {
    return {
      report: { planSlug: "english-script", outcome: "passed", checks: [], errors: [] },
      manifest: { planSlug: "english-script", planHash: "0".repeat(64), runtimeMode: "fixture" },
      semantics: {
        planSha256: "0".repeat(64),
        actionSequence: [],
        actionStartsMs: {},
        finalWorkspaceHash: "workspace",
        captionText: "",
        audioSha256: "audio",
        consoleLines: [],
        previewState: { finalRoute: null, checkpoints: [] },
        previewInteractionSequence: [],
        durationMs: 1_000,
      },
      artifacts: {
        neBlob: new Blob([name]),
        audioBlob: new Blob(),
        audioFileName: "lesson-english-script.m4a",
        recording: {},
      },
    } as unknown as Awaited<ReturnType<typeof runStudioRender>>;
  }

  it("tests any language without a voice, screen capture, or a draft action", async () => {
    studio.searchParams = new URLSearchParams("plan=burmese-script");
    studio.screenCapture = true;
    const run = passingRun("silent");
    run.report.noAudio = true;
    run.artifacts = { neBlob: new Blob(), recording: run.artifacts!.recording };
    studio.runRender.mockResolvedValueOnce(run);
    try {
      renderController(await freshStudioController());
      expect(startButton()).toBeDisabled();
      fireEvent.click(screen.getByRole("button", { name: "Test without audio" }));
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "Download test bundle" })).toBeEnabled(),
      );
      expect(studio.runRender.mock.calls[0]?.[3]).toMatchObject({ noAudio: true });
      expect(studio.loadScript).toHaveBeenCalledWith("burmese-script", { latest: true });
      expect(studio.acquireDisplay).not.toHaveBeenCalled();
      expect(studio.synthesizePocket).not.toHaveBeenCalled();
      expect(screen.queryByRole("button", { name: /create draft|replace published/i })).toBeNull();
    } finally {
      studio.screenCapture = false;
    }
  });

  it("keeps estimated timing out of the next narrated comparison", async () => {
    const run = passingRun("silent");
    run.report.noAudio = true;
    studio.runRender.mockResolvedValueOnce(run).mockResolvedValueOnce(passingRun("spoken"));
    renderController(await freshStudioController());
    fireEvent.click(screen.getByRole("button", { name: "Test without audio" }));
    await waitFor(() => expect(window.__NEXT_EDITOR_STUDIO__?.runs).toHaveLength(1));
    fireEvent.click(startButton());
    await waitFor(() => expect(window.__NEXT_EDITOR_STUDIO__?.runs).toHaveLength(2));
    expect(window.__NEXT_EDITOR_STUDIO__?.comparison).toBeNull();
    expect(studio.runRender.mock.calls[1]?.[3]).toHaveProperty("narration");
    expect(screen.getByRole("button", { name: /Create draft/ })).toBeEnabled();
  });

  it("offers the newest run's bundle and keeps the earlier run's report and semantics", async () => {
    const first = passingRun("first");
    const second = passingRun("second");
    studio.runRender.mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    // A fresh module: its run history starts empty and stays out of the later tests.
    renderController(await freshStudioController());

    fireEvent.click(startButton());
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Download bundle" })).toBeEnabled(),
    );
    // Only the history can supply the second run's repeatability baseline now.
    sessionStorage.clear();

    fireEvent.click(startButton());
    await waitFor(() => expect(window.__NEXT_EDITOR_STUDIO__?.runs).toHaveLength(2));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Download bundle" })).toBeEnabled(),
    );

    const handle = window.__NEXT_EDITOR_STUDIO__;
    expect(handle?.runs[0]?.report).toBe(first.report);
    expect(handle?.runs[0]?.manifest).toBe(first.manifest);
    expect(handle?.runs[1]?.report).toBe(second.report);
    expect(handle?.comparison?.length).toBeGreaterThan(0);
  });
});

describe("StudioController workflow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    studio.searchParams = new URLSearchParams();
    studio.voices = [];
  });

  function pickLesson(slug: string) {
    fireEvent.click(screen.getByRole("tab", { name: "Workflow" }));
    fireEvent.change(screen.getByRole("searchbox", { name: "Filter lessons" }), {
      target: { value: slug },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: slug }));
  }

  it("renders the picked lessons one after another and reports each one", async () => {
    studio.runRender.mockResolvedValue({
      report: {
        planSlug: "english-script",
        outcome: "passed",
        checks: [],
        errors: [],
        receipts: [],
      },
      manifest: { planSlug: "english-script", planHash: "0".repeat(64), runtimeMode: "fixture" },
      semantics: null,
      artifacts: {
        neBlob: new Blob(),
        audioBlob: new Blob(),
        audioFileName: "a.ogg",
        recording: {},
      },
    } as unknown as Awaited<ReturnType<typeof runStudioRender>>);
    studio.narrateAhead.mockResolvedValue({
      outcome: "ready",
      dialogCount: 1,
      synthesizedCount: 1,
    });
    // A fresh module: this render stays out of the other tests' run history.
    renderController(await freshStudioController());
    pickLesson("english-script");
    fireEvent.click(screen.getByRole("checkbox", { name: "Publish the draft" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Create a draft" }));
    expect(screen.getByRole("checkbox", { name: "Narrate every lesson first" })).toBeChecked();

    fireEvent.click(screen.getByRole("button", { name: "Start workflow (1)" }));

    await waitFor(() => expect(screen.getByText("1/1 done")).toBeInTheDocument());
    expect(screen.getByText("rendered")).toBeInTheDocument();
    expect(screen.getByText(/^narrate all → render only/)).toBeInTheDocument();
    expect(studio.runRender).toHaveBeenCalledTimes(1);
    // The lesson was narrated ahead with the script its render then built from.
    expect(studio.narrateAhead).toHaveBeenCalledTimes(1);
    expect(studio.narrateAhead.mock.calls[0][0].lesson.slug).toBe("english-script");
    expect(studio.narrateAhead.mock.invocationCallOrder[0]).toBeLessThan(
      studio.runRender.mock.invocationCallOrder[0],
    );
    expect(window.__NEXT_EDITOR_STUDIO__?.workflow?.state).toBe("finished");
    // The narration pass and the render both read the script as published now.
    expect(studio.loadScript.mock.calls).toEqual([
      ["english-script", expect.objectContaining({ latest: true })],
      ["english-script", expect.objectContaining({ latest: true })],
    ]);
  });

  it("names only the checks that fail a render as the reasons it failed", async () => {
    studio.runRender.mockResolvedValue({
      report: {
        planSlug: "english-script",
        outcome: "failed",
        checks: [
          { id: "gate.passing", ok: true, detail: "fine" },
          { id: "capture.end.console", ok: false, advisory: true, detail: "a warning only" },
          { id: "gate.audio", ok: false, detail: "no narration audio" },
        ],
        errors: [],
        receipts: [],
      },
      manifest: { planSlug: "english-script", planHash: "0".repeat(64), runtimeMode: "fixture" },
      semantics: null,
      artifacts: null,
    } as unknown as Awaited<ReturnType<typeof runStudioRender>>);
    studio.narrateAhead.mockResolvedValue({
      outcome: "ready",
      dialogCount: 1,
      synthesizedCount: 1,
    });
    renderController(await freshStudioController());
    pickLesson("english-script");
    fireEvent.click(screen.getByRole("checkbox", { name: "Publish the draft" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Create a draft" }));
    fireEvent.click(screen.getByRole("button", { name: "Start workflow (1)" }));

    // The whole message: the advisory warning is not one of the reasons listed. The
    // run's results still show it, as a warning.
    await waitFor(() =>
      expect(
        screen.getByText("The render failed a check: gate.audio — no narration audio"),
      ).toBeInTheDocument(),
    );
  });

  it("renders a narrated lesson although the narration pass emptied the AthanLab balance", async () => {
    studio.capabilities = { athanlab: true, burmeseVoxCpm2: false };
    localStorage.setItem("next-editor:studio:narration-provider", "athanlab");
    studio.runRender.mockResolvedValue({
      report: {
        planSlug: "burmese-script",
        outcome: "passed",
        checks: [],
        errors: [],
        receipts: [],
      },
      manifest: { planSlug: "burmese-script", planHash: "0".repeat(64), runtimeMode: "fixture" },
      semantics: null,
      artifacts: {
        neBlob: new Blob(),
        audioBlob: new Blob(),
        audioFileName: "a.ogg",
        recording: {},
      },
    } as unknown as Awaited<ReturnType<typeof runStudioRender>>);
    renderController(await freshStudioController());
    await settle();
    const panel = studio.athanLabPanel;
    if (!panel) throw new Error("AthanLabPanel not rendered");
    act(() => {
      panel.onVoiceChange("voice-a", "Voice A");
      panel.onReadyChange(true, null, true);
    });
    // The pass buys the last characters: the panel then reports the empty
    // balance, with the key and the voice still set up.
    studio.narrateAhead.mockImplementation(async () => {
      act(() =>
        panel.onReadyChange(false, "Your AthanLab balance is empty — no characters left.", true),
      );
      return { outcome: "ready", dialogCount: 1, synthesizedCount: 1 };
    });
    pickLesson("burmese-script");
    fireEvent.click(screen.getByRole("checkbox", { name: "Publish the draft" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Create a draft" }));

    fireEvent.click(screen.getByRole("button", { name: "Start workflow (1)" }));

    await waitFor(() => expect(screen.getByText("1/1 done")).toBeInTheDocument());
    expect(studio.narrateAhead).toHaveBeenCalledTimes(1);
    expect(studio.runRender).toHaveBeenCalledTimes(1);
    expect(studio.builtVoiceProfile).toMatchObject({ providerId: "athanlab" });
  });

  it("resumes a narrated workflow on an empty AthanLab balance, and starts no new one", async () => {
    studio.capabilities = { athanlab: true, burmeseVoxCpm2: false };
    localStorage.setItem("next-editor:studio:narration-provider", "athanlab");
    // The first performance fails for a reason of its own; the second passes.
    studio.runRender.mockRejectedValueOnce(new Error("performance flake")).mockResolvedValue({
      report: {
        planSlug: "burmese-script",
        outcome: "passed",
        checks: [],
        errors: [],
        receipts: [],
      },
      manifest: { planSlug: "burmese-script", planHash: "0".repeat(64), runtimeMode: "fixture" },
      semantics: null,
      artifacts: {
        neBlob: new Blob(),
        audioBlob: new Blob(),
        audioFileName: "a.ogg",
        recording: {},
      },
    } as unknown as Awaited<ReturnType<typeof runStudioRender>>);
    renderController(await freshStudioController());
    await settle();
    const panel = studio.athanLabPanel;
    if (!panel) throw new Error("AthanLabPanel not rendered");
    act(() => {
      panel.onVoiceChange("voice-a", "Voice A");
      panel.onReadyChange(true, null, true);
    });
    const emptyBalance = "Your AthanLab balance is empty — no characters left.";
    studio.narrateAhead.mockImplementation(async () => {
      act(() => panel.onReadyChange(false, emptyBalance, true));
      return { outcome: "ready", dialogCount: 1, synthesizedCount: 1 };
    });
    pickLesson("burmese-script");
    fireEvent.click(screen.getByRole("checkbox", { name: "Publish the draft" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Create a draft" }));
    fireEvent.click(screen.getByRole("button", { name: "Start workflow (1)" }));

    const resume = await screen.findByRole("button", { name: "Resume" });
    expect(resume).toBeEnabled();
    expect(screen.queryByText(emptyBalance)).toBeNull();

    // A new workflow would have to buy its narration: that stays blocked.
    fireEvent.click(screen.getByRole("button", { name: "New workflow" }));
    expect(screen.getByRole("button", { name: /^Start workflow/ })).toBeDisabled();
    expect(screen.getByText(emptyBalance)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back to the current workflow" }));

    fireEvent.click(screen.getByRole("button", { name: "Resume" }));

    await waitFor(() => expect(screen.getByText("1/1 done")).toBeInTheDocument());
    expect(studio.runRender).toHaveBeenCalledTimes(2);
  });

  it("refuses a lesson the chosen narration cannot speak before anything renders", () => {
    renderController();
    pickLesson("burmese-script");
    fireEvent.click(screen.getByRole("checkbox", { name: "Publish the draft" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Create a draft" }));

    const start = screen.getByRole("button", { name: "Start workflow (1)" });
    expect(start).toBeDisabled();
    expect(start).toHaveAccessibleDescription(/^burmese-script: /);
    fireEvent.click(start);
    expect(studio.runRender).not.toHaveBeenCalled();
  });

  it("renders at full speed when the workflow's setting asks for it", async () => {
    studio.runRender.mockReturnValue(new Promise(() => {}));
    studio.narrateAhead.mockResolvedValue({
      outcome: "ready",
      dialogCount: 1,
      synthesizedCount: 1,
    });
    renderController(await freshStudioController());
    pickLesson("english-script");
    fireEvent.click(screen.getByRole("checkbox", { name: "Publish the draft" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Create a draft" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Full speed" }));

    fireEvent.click(screen.getByRole("button", { name: "Start workflow (1)" }));

    await waitFor(() => expect(studio.runRender).toHaveBeenCalledTimes(1));
    expect(studio.runRender.mock.calls[0][3]).toMatchObject({ speed: "full" });
  });
});

describe("StudioController render speed", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    studio.searchParams = new URLSearchParams();
    studio.voices = [];
    studio.runRender.mockReturnValue(new Promise(() => {}));
  });

  it("renders in real time unless Full speed is checked, and remembers the choice", async () => {
    const first = renderController();
    await settle();
    const fullSpeed = () => screen.getByRole("checkbox", { name: /^Full speed/ });
    expect(fullSpeed()).not.toBeChecked();
    expect(fullSpeed().closest("label")).toHaveAttribute(
      "title",
      expect.stringMatching(/no live preview.*as fast as this computer runs.*real time/),
    );

    fireEvent.click(fullSpeed());
    fireEvent.click(startButton());
    await waitFor(() => expect(studio.runRender).toHaveBeenCalledTimes(1));
    expect(studio.runRender.mock.calls[0][3]).toMatchObject({ speed: "full" });
    first.unmount();

    renderController();
    expect(fullSpeed()).toBeChecked();
  });

  it("takes the speed from the URL over the checkbox", async () => {
    localStorage.setItem("next-editor:studio:full-speed", "true");
    studio.searchParams = new URLSearchParams("speed=real");
    renderController();
    await settle();

    fireEvent.click(startButton());
    await waitFor(() => expect(studio.runRender).toHaveBeenCalledTimes(1));
    expect(studio.runRender.mock.calls[0][3]).toMatchObject({ speed: "real" });
  });

  it("shows the URL's speed on the checkbox, and says the URL sets it", async () => {
    studio.searchParams = new URLSearchParams("speed=full");
    renderController();
    await settle();

    const fullSpeed = screen.getByRole("checkbox", { name: /^Full speed/ });
    expect(fullSpeed).toBeChecked();
    expect(fullSpeed).toBeDisabled();
    expect(fullSpeed).toHaveAccessibleDescription(/The URL sets the speed \(speed=full\)/);
  });

  it("says it ignores a speed it does not know", () => {
    studio.searchParams = new URLSearchParams("speed=warp");
    renderController();
    expect(screen.getByText(/speed=warp/).closest("p")).toHaveTextContent(
      "Ignoring speed=warp — expected full or real.",
    );
  });
});

describe("StudioController window handle", () => {
  let restoreWebdriver: () => void = () => {};

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    studio.searchParams = new URLSearchParams();
    studio.voices = [];
    delete window.__NEXT_EDITOR_STUDIO__;
    restoreWebdriver = stubWebdriver();
  });

  afterEach(() => {
    restoreWebdriver();
  });

  it("keeps the automation, the narration pass and fatal across a render", async () => {
    let failRender: (error: Error) => void = () => {};
    studio.runRender.mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          failRender = reject;
        }),
    );
    renderController(await freshStudioController());
    await settle();

    const automation = window.__NEXT_EDITOR_STUDIO__?.automation;
    expect(automation).toBeDefined();
    expect(window.__NEXT_EDITOR_STUDIO__?.narration).toEqual({
      active: null,
      ready: [],
      stopped: null,
    });
    expect(window.__NEXT_EDITOR_STUDIO__?.waitingFor).toBeNull();
    expect(automation?.status()).toMatchObject({ ready: true, provider: "pocket" });

    act(() => {
      expect(automation?.startRender({ slug: "english-script", speed: "full" })).toEqual({
        started: true,
      });
    });
    await waitFor(() => expect(studio.runRender).toHaveBeenCalledTimes(1));
    expect(studio.runRender.mock.calls[0][3]).toMatchObject({
      speed: "full",
      screenStream: undefined,
    });
    expect(window.__NEXT_EDITOR_STUDIO__).toMatchObject({ running: true, fatal: null, automation });
    // A second start while one runs is refused, not queued.
    expect(automation?.startRender({ slug: "english-script" })).toEqual({
      refused: "A render or a workflow is running.",
    });

    failRender(new Error("The live preview command bridge is not mounted"));
    await waitFor(() => expect(window.__NEXT_EDITOR_STUDIO__?.running).toBe(false));
    expect(window.__NEXT_EDITOR_STUDIO__).toMatchObject({
      fatal: "The live preview command bridge is not mounted",
      automation,
      narration: { active: null, ready: [], stopped: null },
    });
  });

  it("publishes the step the render is at, and null once it ends", async () => {
    let failRender: (error: Error) => void = () => {};
    studio.runRender.mockImplementation((_plan, _mode, deps) => {
      deps.onPhase?.("perform");
      return new Promise((_resolve, reject) => {
        failRender = reject;
      });
    });
    renderController(await freshStudioController());
    await settle();

    act(() => {
      window.__NEXT_EDITOR_STUDIO__?.automation?.startRender({ slug: "english-script" });
    });
    await waitFor(() => expect(window.__NEXT_EDITOR_STUDIO__?.phase).toBe("perform"));
    failRender(new Error("stopped"));
    await waitFor(() => expect(window.__NEXT_EDITOR_STUDIO__?.running).toBe(false));
    expect(window.__NEXT_EDITOR_STUDIO__?.phase).toBeNull();
  });

  it("renders an automation start that names no launch at the lesson's own, and takes the URL's off", async () => {
    studio.searchParams = new URLSearchParams("plan=english-script&runtime=live&speed=full");
    studio.runRender.mockReturnValue(new Promise(() => {}));
    renderController(await freshStudioController());
    await settle();

    act(() => {
      expect(
        window.__NEXT_EDITOR_STUDIO__?.automation?.startRender({ slug: "english-script" }),
      ).toEqual({ started: true });
    });
    await waitFor(() => expect(studio.runRender).toHaveBeenCalledTimes(1));
    // The lesson's default mode and the unchecked box, not what the URL held.
    expect(studio.runRender.mock.calls[0][1]).toBe("fixture");
    expect(studio.runRender.mock.calls[0][3]).toMatchObject({ speed: "real" });
    const update = studio.setSearchParams.mock.calls.at(-1)?.[0];
    const next = update?.(new URLSearchParams("plan=a&runtime=live&speed=full"));
    expect(next?.toString()).toBe("plan=english-script");
  });

  it("refuses a workflow while a render it just started has not re-rendered", async () => {
    studio.runRender.mockReturnValue(new Promise(() => {}));
    renderController(await freshStudioController());
    await settle();
    const automation = window.__NEXT_EDITOR_STUDIO__?.automation;

    let workflowStart: Promise<unknown> = Promise.resolve();
    act(() => {
      automation?.startRender({ slug: "english-script" });
      workflowStart = automation!.startWorkflow({
        slugs: ["english-script"],
        settings: {
          createDraft: false,
          publish: false,
          defaultThumbnailWhenMissing: false,
          playlistId: null,
          narrateFirst: false,
          fullSpeed: false,
        },
        thumbnails: [],
      });
    });
    expect(await workflowStart).toEqual({ refused: "A render or a workflow is running." });
  });

  it("refuses a workflow's lesson for the reason the render gives when the list cannot be read", async () => {
    studio.lessons = { status: "error", error: "HTTP 500." };
    try {
      renderController(await freshStudioController());
      await settle();
      expect(
        await window.__NEXT_EDITOR_STUDIO__?.automation?.startWorkflow({
          slugs: ["english-script"],
          settings: {
            createDraft: false,
            publish: false,
            defaultThumbnailWhenMissing: false,
            playlistId: null,
            narrateFirst: false,
            fullSpeed: false,
          },
          thumbnails: [],
        }),
      ).toEqual({
        refused: expect.stringMatching(
          /^english-script: The published lessons could not be read, so "english-script" is not available: HTTP 500\./,
        ),
      });
    } finally {
      studio.lessons = { status: "ready", error: null };
    }
  });

  it("says at once why a request for an unknown lesson never became a run", async () => {
    studio.searchParams = new URLSearchParams("plan=no-such-lesson&autostart=1");
    renderController(await freshStudioController());

    await waitFor(() =>
      expect(window.__NEXT_EDITOR_STUDIO__?.fatal).toMatch(/^Unknown lesson "no-such-lesson"/),
    );
    expect(window.__NEXT_EDITOR_STUDIO__?.running).toBe(false);
    expect(window.__NEXT_EDITOR_STUDIO__?.runs).toEqual([]);
    expect(studio.runRender).not.toHaveBeenCalled();
  });

  it("refuses an unknown lesson through the automation with the Start guard's reason", async () => {
    renderController(await freshStudioController());
    await settle();
    expect(window.__NEXT_EDITOR_STUDIO__?.automation?.startRender({ slug: "nope" })).toEqual({
      refused: 'Unknown lesson "nope": it is not published on this site and not imported.',
    });
  });

  it("says what a start waits for while the lesson list is read", async () => {
    studio.lessons = { status: "loading", error: null };
    try {
      renderController(await freshStudioController());
      await settle();
      expect(window.__NEXT_EDITOR_STUDIO__?.waitingFor).toBe("the list of published lessons");
      expect(
        window.__NEXT_EDITOR_STUDIO__?.automation?.startRender({ slug: "english-script" }),
      ).toEqual({
        refused: "The studio is not ready: waiting for the list of published lessons.",
      });
    } finally {
      studio.lessons = { status: "ready", error: null };
    }
  });

  it("waits for the AthanLab panel's answer, then leaves an empty balance to the blocked reasons", async () => {
    studio.capabilities = { athanlab: true, burmeseVoxCpm2: false };
    localStorage.setItem("next-editor:studio:narration-provider", "athanlab");
    try {
      renderController(await freshStudioController());
      await settle();
      const automation = window.__NEXT_EDITOR_STUDIO__?.automation;
      expect(automation?.status()).toMatchObject({
        ready: false,
        waitingFor: "your AthanLab setup",
      });

      const emptyBalance = "Your AthanLab balance is empty — no characters left.";
      const panel = studio.athanLabPanel;
      if (!panel) throw new Error("AthanLabPanel not rendered");
      act(() => {
        panel.onVoiceChange("voice-a", "Voice A");
        panel.onReadyChange(false, emptyBalance, true);
      });
      expect(automation?.status()).toMatchObject({
        ready: true,
        providerIsPaid: true,
        voice: "Voice A",
        workflowBlockedReason: emptyBalance,
      });
      expect(automation?.startRender({ slug: "burmese-script" })).toEqual({
        refused: emptyBalance,
      });
    } finally {
      studio.capabilities = { athanlab: false, burmeseVoxCpm2: false };
      studio.athanLabPanel = null;
    }
  });

  it("is not there in a browser a person drives", async () => {
    restoreWebdriver();
    restoreWebdriver = () => {};
    renderController(await freshStudioController());
    await settle();
    expect(window.__NEXT_EDITOR_STUDIO__?.automation).toBeUndefined();
  });
});

// Last: a passing render stays in the module's run history for every later mount.
describe("StudioController draft upload focus", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    studio.searchParams = new URLSearchParams();
    studio.voices = [];
  });

  it("returns focus to Create draft… when the draft upload closes", async () => {
    studio.runRender.mockResolvedValue({
      report: { planSlug: "english-script", outcome: "passed", checks: [], errors: [] },
      manifest: { planSlug: "english-script", planHash: "0".repeat(64), runtimeMode: "fixture" },
      semantics: null,
      artifacts: {
        neBlob: new Blob(),
        audioBlob: new Blob(),
        audioFileName: "lesson-english-script.m4a",
        recording: {},
      },
    } as unknown as Awaited<ReturnType<typeof runStudioRender>>);
    renderController();

    fireEvent.click(startButton());
    const createDraft = await screen.findByRole("button", { name: "Create draft…" });
    createDraft.focus();
    fireEvent.click(createDraft);
    expect(screen.queryByRole("button", { name: "Create draft…" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Close draft upload" }));

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Create draft…" })).toHaveFocus(),
    );
  });
});
