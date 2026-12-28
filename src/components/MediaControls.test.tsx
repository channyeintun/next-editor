import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Profiler, type PropsWithChildren } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import MediaControls from "./MediaControls";
import { NextEditorProvider } from "../contexts/NextEditorProvider";
import { PreviewAdapterHandleProvider } from "../contexts/PreviewAdapterHandleContext";
import { RuntimePanelStoreProvider } from "../contexts/RuntimePanelStoreContext";
import { SlidesStoreProvider } from "../contexts/SlidesStoreContext";
import { NodeRuntimeProvider } from "../contexts/NodeRuntimeProvider";
import { WhiteboardStoreProvider } from "../contexts/WhiteboardStoreContext";
import { WorkspaceProvider } from "../contexts/WorkspaceProvider";
import { CaptionStoreProvider } from "../contexts/CaptionStoreContext";
import { useNextEditorActions, useNextEditorMetadata } from "../hooks/useNextEditorContext";
import { compressFrames } from "../core/src/utils/frameStreamEncoder";
import type { Recording } from "../core/src/types";
import type { NextEditorActions } from "../contexts/NextEditorContext";
import type { CaptionGenerationState, CaptionNotice } from "../hooks/useCaptionGeneration";
import { playbackSettingsStore } from "../stores/playbackSettingsStore";

// Captioning runs a speech model; here it only needs to end the way a job does.
const generation = vi.hoisted(() => ({
  fail: null as ((message: string) => void) | null,
  succeed: null as ((notice: string) => void) | null,
}));
vi.mock("../hooks/useCaptionGeneration", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../hooks/useCaptionGeneration")>();
  const { useState } = await import("react");
  return {
    ...actual,
    useCaptionGeneration: () => {
      const [state, setState] = useState<CaptionGenerationState>({ status: "idle" });
      const [notice, setNotice] = useState<CaptionNotice | null>(null);
      generation.fail = (message) => setState({ status: "failed", message });
      generation.succeed = (text) => setNotice({ text, at: performance.now() });
      return { state, notice, start: async () => {}, cancel: () => setState({ status: "idle" }) };
    },
  };
});

const selection = {
  startLineNumber: 1,
  startColumn: 1,
  endLineNumber: 1,
  endColumn: 1,
  selectionStartLineNumber: 1,
  selectionStartColumn: 1,
  positionLineNumber: 1,
  positionColumn: 1,
};

const lesson: Recording = {
  version: 4,
  id: "lesson",
  name: "Lesson",
  createdAt: 1,
  duration: 60_000,
  keyframeInterval: 120,
  frames: compressFrames(
    [0, 30_000, 60_000].map((timestamp, index) => ({
      timestamp,
      state: {
        content: "abc".slice(0, index + 1),
        selection,
        position: { lineNumber: 1, column: 1 },
        viewState: null,
      },
    })),
  ),
};

function Providers({ children }: PropsWithChildren) {
  return (
    <WorkspaceProvider>
      <NodeRuntimeProvider allowAmbientStart={false}>
        <SlidesStoreProvider>
          <WhiteboardStoreProvider>
            <RuntimePanelStoreProvider>
              <PreviewAdapterHandleProvider>
                <NextEditorProvider recordingDrafts={false}>
                  <CaptionStoreProvider>{children}</CaptionStoreProvider>
                </NextEditorProvider>
              </PreviewAdapterHandleProvider>
            </RuntimePanelStoreProvider>
          </WhiteboardStoreProvider>
        </SlidesStoreProvider>
      </NodeRuntimeProvider>
    </WorkspaceProvider>
  );
}

const seen: { actions: NextEditorActions | null; loaded: Recording | null; barCommits: number } = {
  actions: null,
  loaded: null,
  barCommits: 0,
};

function Player({ large = false, recordMode = false }: { large?: boolean; recordMode?: boolean }) {
  seen.actions = useNextEditorActions();
  seen.loaded = useNextEditorMetadata().currentRecording;
  return (
    <Profiler id="player-bar" onRender={() => (seen.barCommits += 1)}>
      <MediaControls recordMode={recordMode} large={large} />
    </Profiler>
  );
}

/** The learner's player bar with the lesson loaded. */
async function renderPlayer({ large = false }: { large?: boolean } = {}) {
  const view = render(
    <Providers>
      <Player large={large} />
    </Providers>,
  );
  act(() => seen.actions!.loadRecording(lesson));
  await waitFor(() => {
    if (seen.loaded?.id !== "lesson") throw new Error("The lesson has not loaded yet");
  });
  return view;
}

/** A file input the bar opens with click(); it has no role or name of its own. */
const filePicker = (container: HTMLElement, accept: string) => {
  const input = container.querySelector<HTMLInputElement>(
    `input[type="file"][accept^="${accept}"]`,
  );
  if (!input) throw new Error(`No file picker accepting ${accept}`);
  return input;
};

const playedFill = () =>
  screen
    .getByRole("slider", { name: "Playback progress" })
    .querySelector<HTMLElement>(".next-editor-progress-bar");

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe("MediaControls", () => {
  // Importing a caption file loads the parser on first use (importCaptionFile's
  // dynamic import), and the edit panel is a lazy chunk too. Load both once up
  // front so the tests time the player, not Vite transforming a module inside
  // findByRole's 1 s window, which missed that window on a loaded machine.
  beforeAll(async () => {
    await Promise.all([import("../captions/parseCaptions"), import("./RecordingEditPanel")]);
  });

  // Outside Settings only the muted state matters, not each step of a slider drag.
  it("does not re-render when the speed or volume changes", async () => {
    await renderPlayer();
    const { speed, volume } = playbackSettingsStore.getSnapshot().context;
    const commits = seen.barCommits;

    act(() => {
      seen.actions!.setVolume(0.4);
      playbackSettingsStore.trigger.setVolume({ volume: 0.4 });
    });
    act(() => {
      seen.actions!.setPlaybackSpeed(1.5);
      playbackSettingsStore.trigger.setSpeed({ speed: 1.5 });
    });
    expect(playbackSettingsStore.getSnapshot().context).toMatchObject({ speed: 1.5, volume: 0.4 });
    expect(seen.barCommits).toBe(commits);

    playbackSettingsStore.trigger.setVolume({ volume });
    playbackSettingsStore.trigger.setSpeed({ speed });
  });

  it("keeps the large bar's played fill distinct from its track", async () => {
    // The large bar is as tall as its thumb, so the fill's edge is all that shows the
    // position: blue-300 on the slate-600 track is 4.2:1 (blue-500 was 2.06:1).
    await renderPlayer({ large: true });
    expect(playedFill()).toHaveStyle({ backgroundColor: "#93c5fd" });
  });

  it("uses the play button's blue on the thin timeline", async () => {
    await renderPlayer();
    expect(screen.getByRole("button", { name: "Play" })).toHaveClass("text-player-blue");
    expect(playedFill()?.style.backgroundColor).toBe("var(--color-player-blue)");
    expect(screen.getByRole("slider", { name: "Playback progress" })).toHaveStyle({
      height: "3px",
      backgroundColor: "#2b313d",
    });
  });

  it("shares the previous volume between the speaker button and the M shortcut", async () => {
    await renderPlayer();
    const { volume } = playbackSettingsStore.getSnapshot().context;
    act(() => seen.actions!.setVolume(0.6));
    fireEvent.click(screen.getByRole("button", { name: "Mute" }));
    expect(playbackSettingsStore.getSnapshot().context.volume).toBe(0);
    expect(screen.getByRole("button", { name: "Unmute" })).toBeEnabled();

    fireEvent.keyDown(document.body, { key: "m" });
    expect(playbackSettingsStore.getSnapshot().context.volume).toBe(0.6);
    expect(screen.getByRole("button", { name: "Mute" })).toBeEnabled();
    fireEvent.keyDown(document.body, { key: "m" });
    fireEvent.click(screen.getByRole("button", { name: "Unmute" }));
    expect(playbackSettingsStore.getSnapshot().context.volume).toBe(0.6);
    playbackSettingsStore.trigger.setVolume({ volume });
  });

  it("shows the time left in slate-300, 12.4:1 on the bar (slate-400 was 6.9997:1)", async () => {
    await renderPlayer();
    expect(screen.getByText("-1:00")).toHaveClass("text-slate-300");
  });

  it("opens the caption picker from Import captions without a hidden Tab stop of its own", async () => {
    const { container } = await renderPlayer();
    const picker = filePicker(container, ".vtt");
    // Out of layout (display: none), so Tab never lands on it; an sr-only input took focus
    // with its focus ring clipped away.
    expect(picker).toHaveClass("hidden");
    expect(picker).not.toHaveClass("sr-only");
    const open = vi.spyOn(picker, "click").mockImplementation(() => {});

    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.click(screen.getByRole("button", { name: "Import captions…" }));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("opens the narration file picker from the File option without a Tab stop of its own", () => {
    // The author's bar before a take: the audio-source row is showing.
    const { container } = render(
      <Providers>
        <Player recordMode />
      </Providers>,
    );
    const picker = filePicker(container, "audio/");
    expect(picker).toHaveClass("hidden");
    expect(picker).not.toHaveClass("sr-only");
    const open = vi.spyOn(picker, "click").mockImplementation(() => {});

    fireEvent.click(screen.getByRole("button", { name: "File" }));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("opens the shortcuts help from Settings with focus in it, and returns focus to Settings", async () => {
    await renderPlayer();
    const settings = screen.getByRole("button", { name: "Settings" });
    fireEvent.click(settings);
    // The menu item unmounts with the menu; focus must not fall to <body>.
    fireEvent.click(screen.getByRole("button", { name: /^Keyboard shortcuts/ }));

    expect(screen.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close keyboard shortcuts" })).toHaveFocus();

    fireEvent.click(screen.getByRole("button", { name: "Close keyboard shortcuts" }));
    expect(screen.queryByRole("dialog", { name: "Keyboard shortcuts" })).not.toBeInTheDocument();
    expect(settings).toHaveFocus();
  });

  it("announces a caption file it could not import", async () => {
    const { container } = await renderPlayer();
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    // The picker has closed and focus is still on Import captions…: only an alert is heard.
    const notCaptions = new File(["just some notes"], "notes.vtt", { type: "text/vtt" });
    fireEvent.change(filePicker(container, ".vtt"), { target: { files: [notCaptions] } });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      'No captions found in "notes.vtt" — expected WebVTT or SRT.',
    );
  });

  it("announces captions it generated or imported, with the Settings menu closed", async () => {
    const { container } = await renderPlayer();
    // Already in the page: words inserted into a region added with them are often not heard.
    const regions = screen.getAllByRole("status");
    const announced = () => regions.map((region) => region.textContent);
    expect(announced().filter((text) => text?.startsWith("Captions"))).toEqual([]);

    act(() => generation.succeed!("Captions generated: English (auto)"));
    expect(announced()).toContain("Captions generated: English (auto)");

    const vtt = "WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nHello\n";
    const captions = new File([vtt], "lesson.my.vtt", { type: "text/vtt" });
    fireEvent.change(filePicker(container, ".vtt"), { target: { files: [captions] } });
    // The latest outcome is the one heard.
    await waitFor(() => expect(announced()).toContain("Captions imported: Burmese"));
    expect(announced()).not.toContain("Captions generated: English (auto)");

    act(() => generation.succeed!("Captions generated: Burmese (auto)"));
    expect(announced()).toContain("Captions generated: Burmese (auto)");
    expect(announced()).not.toContain("Captions imported: Burmese");
  });

  it("does not reopen the edit panel for the next take after starting over", async () => {
    // jsdom cannot measure or draw the panel's waveform.
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    render(
      <Providers>
        <Player recordMode />
      </Providers>,
    );
    act(() => seen.actions!.loadRecording(lesson));
    await waitFor(() => expect(seen.loaded?.id).toBe("lesson"));
    fireEvent.click(
      screen.getByRole("button", { name: "Cut or mute stretches of this recording" }),
    );
    expect(await screen.findByRole("dialog", { name: "Edit recording" })).toBeInTheDocument();

    // New Recording clears the take; the panel goes with it.
    act(() => seen.actions!.clearRecording());
    await waitFor(() => expect(seen.loaded).toBeNull());
    expect(screen.queryByRole("dialog", { name: "Edit recording" })).not.toBeInTheDocument();

    act(() => seen.actions!.loadRecording({ ...lesson, id: "next-take" }));
    await waitFor(() => expect(seen.loaded?.id).toBe("next-take"));
    expect(screen.queryByRole("dialog", { name: "Edit recording" })).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Cut or mute stretches of this recording" }),
    ).toHaveAttribute("aria-expanded", "false");
  });

  it("announces captioning that failed", async () => {
    await renderPlayer();
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    act(() => generation.fail!("The narration could not be loaded (404)."));
    expect(screen.getByRole("alert")).toHaveTextContent("The narration could not be loaded (404).");
  });
});
