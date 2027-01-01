import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
  createCursorPositionFromClientPoint,
  resolveCursorViewportPosition,
} from "../core/src/utils/cursorCoordinates";
import {
  NodeRuntimeActionsContext,
  NodeRuntimeMetadataContext,
  NodeRuntimeOutputContext,
  type NodeRuntimeActions,
  type NodeRuntimeMetadata,
  type NodeRuntimeOutput,
} from "../contexts/NodeRuntimeContext";
import type { NodeRuntimeStatus } from "../runtime/node/types";
import { RuntimePanelStoreProvider } from "../contexts/RuntimePanelStoreContext";
import TerminalPanel from "./TerminalPanel";

// The Node.js runtime dock with its runtime given through the real contexts; the
// editor session, the xterm surfaces and the agent are stand-ins.
vi.mock("../hooks/usePausedTeachingPoint", () => ({ usePausedTeachingPoint: () => null }));
vi.mock("../hooks/useNextEditorContext", () => ({
  useNextEditorActions: () => ({ handleRuntimeEvent: () => {} }),
  useNextEditorMetadata: () => ({
    currentRecording: null,
    isRecording: false,
    isPlaying: false,
    isReplayLoaded: false,
  }),
}));
vi.mock("./XtermTerminal", async () => {
  const { createElement } = await import("react");
  return {
    default: (props: { label: string; output: string }) =>
      createElement("pre", { "data-testid": props.label }, props.output),
  };
});
vi.mock("./agent/AgentPanel", () => ({ default: () => null }));

const actions = {
  clearRunnerOutput: () => {},
  closeTerminalSession: () => {},
  createTerminalSession: async () => {},
  rerunRunner: async () => {},
  resizeTerminal: () => {},
  sendTerminalInput: async () => {},
  setActiveTerminalSession: () => {},
  startTerminalSession: async () => {},
  updateRunnerConfig: () => {},
} as unknown as NodeRuntimeActions;

function dock(
  status: NodeRuntimeStatus,
  terminalSessions: NodeRuntimeOutput["terminalSessions"] = [],
) {
  const metadata = {
    activeTerminalSessionId: terminalSessions[0]?.id ?? null,
    status,
    errorMessage: null,
    previewPort: null,
    previewUrl: null,
    runnerConfig: { enabled: true, runCommand: "npm run dev", initCommand: "npm install" },
  } as unknown as NodeRuntimeMetadata;
  const output: NodeRuntimeOutput = {
    lastOutput: null,
    terminalSessions,
    latestPreviewMessage: null,
    latestLifecycleEvent: null,
  };

  return (
    <RuntimePanelStoreProvider>
      <NodeRuntimeActionsContext value={actions}>
        <NodeRuntimeMetadataContext value={metadata}>
          <NodeRuntimeOutputContext value={output}>
            <TerminalPanel />
          </NodeRuntimeOutputContext>
        </NodeRuntimeMetadataContext>
      </NodeRuntimeActionsContext>
    </RuntimePanelStoreProvider>
  );
}

describe("TerminalPanel", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("keeps the pointer on the same control when the dock narrows and its tabs lose their text", () => {
    render(dock("ready"));
    const button = (name: string) => screen.getByRole("button", { name });
    const targets = [
      // The tab becomes an icon, the right-hand controls move left.
      [button("Console"), new DOMRect(400, 560, 120, 44), new DOMRect(48, 320, 40, 44)],
      [button("Runtime dock"), new DOMRect(1120, 562, 40, 40), new DOMRect(312, 322, 40, 40)],
      [button("RUN"), new DOMRect(1050, 620, 60, 32), new DOMRect(244, 380, 56, 32)],
    ] as const;
    for (const [control, wide, narrow] of targets) {
      const rect = vi.spyOn(control, "getBoundingClientRect").mockReturnValue(wide);
      const recorded = createCursorPositionFromClientPoint({
        clientX: wide.left + wide.width / 2,
        clientY: wide.top + wide.height / 2,
        visible: true,
        eventTarget: control.querySelector("svg") ?? control,
      });
      rect.mockReturnValue(narrow);
      expect(resolveCursorViewportPosition(recorded)).toEqual({
        x: narrow.left + narrow.width / 2,
        y: narrow.top + narrow.height / 2,
      });
    }
  });

  it("says in its status region that the runner is starting, and hides the spinner", () => {
    const view = render(dock("ready"));
    const status = screen.getByRole("status");
    expect(status).toBeEmptyDOMElement();

    view.rerender(dock("installing"));

    expect(status.textContent).toBe("Runner is starting");
    // The spinner is decoration: the status region carries its meaning.
    expect(screen.queryByLabelText("Runner is starting")).toBeNull();
    expect(document.querySelector(".animate-spin")).toHaveAttribute("aria-hidden", "true");

    view.rerender(dock("ready"));

    expect(status).toBeEmptyDOMElement();
  });

  it("keeps its status region mounted on every tab and while collapsed", () => {
    render(dock("starting"));
    const status = screen.getByRole("status");

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Console" }));
    });
    expect(screen.getByTestId("Console")).toBeInTheDocument();
    expect(screen.getByRole("status")).toBe(status);

    const dockToggle = screen.getByRole("button", { name: "Runtime dock", expanded: true });
    act(() => {
      fireEvent.click(dockToggle);
    });
    expect(screen.queryByTestId("Console")).toBeNull();
    // The toggle keeps its name and reports the collapse in aria-expanded.
    expect(screen.getByRole("button", { name: "Runtime dock", expanded: false })).toBe(dockToggle);
    expect(screen.getByRole("status")).toBe(status);
    expect(status).toHaveTextContent("Runner is starting");
  });

  it("marks the dock tab on screen as pressed", () => {
    render(dock("ready"));
    const pressed = () =>
      ["Runner", "Console", "Agent"].map((name) =>
        screen.getByRole("button", { name }).getAttribute("aria-pressed"),
      );
    expect(pressed()).toEqual(["true", "false", "false"]);

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Console" }));
    });

    expect(pressed()).toEqual(["false", "true", "false"]);
  });

  it("hooks the tour's Runner step and its dock lookup on the collapse toggle", () => {
    render(dock("ready"));

    const collapse = screen.getByRole("button", { name: "Runtime dock" });
    expect(collapse).toHaveAttribute("data-tour", "runner");
    expect(collapse).toHaveAttribute("data-runtime-dock-toggle");
    expect(collapse).not.toHaveAttribute("data-studio-target");
  });

  it("marks the terminal session on screen as pressed", () => {
    render(
      dock("ready", [
        { id: "shell-1", title: "Terminal 1", output: "" },
        { id: "shell-2", title: "Terminal 2", output: "" },
      ]),
    );
    expect(screen.getByRole("button", { name: "Terminal 1" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Terminal 1" }));
    });

    expect(screen.getByRole("button", { name: "Terminal 1", pressed: true })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Terminal 2", pressed: false })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Runner", pressed: false })).toBeInTheDocument();
    // The close button beside each session stays a plain button.
    expect(screen.getByRole("button", { name: "Close Terminal 1" })).not.toHaveAttribute(
      "aria-pressed",
    );
  });

  // Every session used to be "Terminal" with a "Close terminal" button, so
  // neither a sighted nor a screen reader user could tell which shell a close
  // button ended.
  it("names each terminal session and its close button apart", () => {
    render(
      dock("ready", [
        { id: "terminal-1", title: "Terminal 1", output: "" },
        { id: "terminal-2", title: "Terminal 2", output: "" },
      ]),
    );

    for (const title of ["Terminal 1", "Terminal 2"]) {
      expect(screen.getByRole("button", { name: title })).toBeInTheDocument();
      const close = screen.getByRole("button", { name: `Close ${title}` });
      expect(close).toHaveAttribute("title", `Close ${title}`);
    }
  });
});
