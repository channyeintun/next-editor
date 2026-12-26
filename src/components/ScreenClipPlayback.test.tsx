import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createContext, useContext } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { ScreenClipOpenContext } from "../contexts/ScreenClipOpenContext";
import { useTimelineSyncedVideo } from "../hooks/useTimelineSyncedVideo";
import ScreenClipPlayback from "./ScreenClipPlayback";

const Clock = createContext(0);
vi.mock("../hooks/useNextEditorContext", () => ({
  useLiveTimeValue: (derive: (ms: number) => unknown) => derive(useContext(Clock)),
}));
vi.mock("../hooks/useTimelineSyncedVideo", () => ({
  useTimelineSyncedVideo: vi.fn<typeof useTimelineSyncedVideo>(),
}));

const clips = [
  { start: 1000, end: 3000, url: "https://example.test/one.webm" },
  { start: 4000, end: 7000, url: "https://example.test/two.webm" },
];

function Workspace() {
  const covered = useContext(ScreenClipOpenContext);
  return <div data-testid="workspace" data-covered={covered} />;
}

function Player({ time = 0 }: { time?: number }) {
  return (
    <Clock value={time}>
      <ScreenClipPlayback clips={clips} cursor={<span>Replay cursor</span>}>
        <Workspace />
      </ScreenClipPlayback>
      <button type="button">Play</button>
    </Clock>
  );
}

const dialog = () => screen.queryByRole("dialog", { name: "Screen clip" });
const video = () => screen.getByLabelText<HTMLVideoElement>("Lesson screen clip");

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("ScreenClipPlayback", () => {
  it("opens on the lesson clock, preserves the workspace and leaves the player usable", () => {
    const view = render(<Player />);
    const workspace = screen.getByTestId("workspace");
    const play = screen.getByRole("button", { name: "Play" });
    play.focus();
    expect(dialog()).toBeNull();
    expect(screen.getByText("Replay cursor")).toBeInTheDocument();

    view.rerender(<Player time={1000} />);
    expect(dialog()).toContainElement(video());
    expect(video().muted).toBe(true);
    expect(video().controls).toBe(false);
    expect(video().src).toBe(clips[0].url);
    expect(workspace).toHaveAttribute("data-covered", "true");
    expect(workspace.closest("[inert]")).not.toBeNull();
    expect(play.closest("[inert]")).toBeNull();
    expect(play).toHaveFocus();
    expect(screen.queryByText("Replay cursor")).toBeNull();

    const toggle = screen.getByRole("button", { name: "Maximize screen clip" });
    const originalVideo = video();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(dialog()).toHaveClass("inset-0");
    fireEvent.click(toggle);
    expect(dialog()).toHaveClass("rounded-2xl");
    expect(video()).toBe(originalVideo);

    view.rerender(<Player time={3000} />);
    expect(dialog()).toBeNull();
    expect(screen.getByTestId("workspace")).toBe(workspace);
    expect(workspace.closest("[inert]")).toBeNull();
    expect(screen.getByText("Replay cursor")).toBeInTheDocument();
  });

  it("allows dismissal, restores at the current time, and automatically opens the next clip", () => {
    const view = render(<Player time={1500} />);
    fireEvent.click(screen.getByRole("button", { name: "Close screen clip" }));
    view.rerender(<Player time={2700} />);
    expect(dialog()).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show screen clip" }));
    expect(useTimelineSyncedVideo).toHaveBeenLastCalledWith(
      expect.anything(),
      clips[0].url,
      expect.objectContaining({ startMs: 1000, preciseSeek: true }),
    );
    fireEvent.keyDown(screen.getByRole("button", { name: "Play" }), { key: "Escape" });
    expect(dialog()).toBeNull();
    view.rerender(<Player time={4200} />);
    expect(video().src).toBe(clips[1].url);
    fireEvent.click(dialog()!.previousElementSibling!);
    expect(dialog()).toBeNull();
    view.rerender(<Player time={3500} />);
    expect(screen.queryByRole("button", { name: "Show screen clip" })).toBeNull();
    view.rerender(<Player time={4900} />);
    expect(dialog()).toContainElement(video());
  });

  it("keeps failed media inside a dismissible panel", () => {
    render(<Player time={1200} />);
    fireEvent.error(video());
    expect(dialog()).toContainElement(screen.getByText("Screen clip unavailable"));
    fireEvent.keyDown(screen.getByRole("button", { name: "Close screen clip" }), { key: "Escape" });
    expect(dialog()).toBeNull();
  });
});
