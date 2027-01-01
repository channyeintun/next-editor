/* oxlint-disable vitest/require-mock-type-parameters */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

// The eight runner panels, driven through fake runtime clients: the panels (and
// whatever hooks sit behind them) are real, the network and the in-page
// compilers are not.
const harness = vi.hoisted(() => {
  // The session, editor, workspace and collaboration hooks re-render their
  // caller when their value changes, as the real ones do; a test changes
  // `state`, then calls notify().
  const listeners = new Set<() => void>();
  const reactive = {
    version: 0,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getVersion: () => reactive.version,
    notify: () => {
      reactive.version += 1;
      for (const listener of listeners) listener();
    },
  };
  const state = {
    // No panel reads the session any more. The mock below stays so that a
    // sign-in gate added back to the dock would see these states in tests.
    auth: { isSignedIn: true, isLoading: false },
    metadata: { currentRecording: null as unknown, isRecording: false, isPlaying: false },
    teachingPause: null as number | null,
    project: { id: "project-1", files: {} as Record<string, { path: string; content: string }> },
    // The workspace's loadVersion: only a load (a lesson, or a replayed
    // snapshot) bumps it.
    loadVersion: 1,
    collaboration: null as unknown,
  };
  const client = {
    run: vi.fn<(language: string, request: unknown) => Promise<unknown>>(),
    format: vi.fn<(language: string, request: unknown) => Promise<unknown>>(),
    stop: vi.fn<(language: string) => void>(),
  };
  // The terminal each interactive run was given, in order; a language whose
  // run is one request and one answer adds none.
  const terminals: {
    print: (output: string) => void;
    readLine: () => Promise<string | null>;
  }[] = [];
  const clientClass = (language: string) =>
    class FakePlaygroundClient {
      run(request: unknown, terminal?: (typeof terminals)[number]) {
        if (terminal) terminals.push(terminal);
        return client.run(language, request);
      }
      format(request: unknown) {
        return client.format(language, request);
      }
      abort() {
        client.stop(language);
      }
      dispose() {
        client.stop(language);
      }
    };
  const workspace = {
    getProject: () => state.project,
    updateFileContent: vi.fn(),
  };
  const actions = { editorRef: { current: null }, handleRuntimeEvent: vi.fn() };
  const providers: {
    languageId: string;
    displayName: string;
    provide: (model: unknown, options: unknown, token: unknown) => Promise<unknown>;
    disposed: boolean;
  }[] = [];
  return { state, client, terminals, clientClass, workspace, actions, providers, reactive };
});

vi.mock("@next-editor/infra", async () => {
  const { useSyncExternalStore } = await import("react");
  return {
    useAuth: () => {
      useSyncExternalStore(harness.reactive.subscribe, harness.reactive.getVersion);
      return harness.state.auth;
    },
  };
});
vi.mock("../hooks/usePausedTeachingPoint", () => ({
  usePausedTeachingPoint: () => harness.state.teachingPause,
}));
vi.mock("../hooks/useNextEditorContext", async () => {
  const { useSyncExternalStore } = await import("react");
  return {
    useNextEditorActions: () => harness.actions,
    useNextEditorMetadata: () => {
      useSyncExternalStore(harness.reactive.subscribe, harness.reactive.getVersion);
      return harness.state.metadata;
    },
  };
});
vi.mock("../hooks/useWorkspace", async () => {
  const { useSyncExternalStore } = await import("react");
  return {
    useWorkspaceActions: () => harness.workspace,
    useWorkspaceLoadVersion: () => {
      useSyncExternalStore(harness.reactive.subscribe, harness.reactive.getVersion);
      return harness.state.loadVersion;
    },
    useWorkspaceProjectId: () => {
      useSyncExternalStore(harness.reactive.subscribe, harness.reactive.getVersion);
      return harness.state.project.id;
    },
  };
});
vi.mock("../contexts/CollaborationContext", async () => {
  const { useSyncExternalStore } = await import("react");
  return {
    useOptionalCollaboration: () => {
      useSyncExternalStore(harness.reactive.subscribe, harness.reactive.getVersion);
      return harness.state.collaboration;
    },
  };
});
vi.mock("../monaco", () => ({
  monaco: {
    languages: {
      registerDocumentFormattingEditProvider: (
        languageId: string,
        provider: {
          displayName: string;
          provideDocumentFormattingEdits: (...args: unknown[]) => Promise<unknown>;
        },
      ) => {
        const registration = {
          languageId,
          displayName: provider.displayName,
          provide: provider.provideDocumentFormattingEdits,
          disposed: false,
        };
        harness.providers.push(registration);
        return { dispose: () => (registration.disposed = true) };
      },
    },
  },
  workspacePathFromMonacoModelUri: (uri: { toString(): string }) =>
    uri.toString().replace("file:///", ""),
}));
vi.mock("./XtermTerminal", async () => {
  const { createElement } = await import("react");
  return {
    default: (props: { sessionId: string; output: string; scrollLine?: number }) =>
      createElement(
        "pre",
        {
          "data-testid": "console",
          "data-session": props.sessionId,
          "data-scroll-line": String(props.scrollLine),
        },
        props.output,
      ),
  };
});
vi.mock("./agent/AgentPanel", () => ({ default: () => null }));
vi.mock("../runtime/goPlayground/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../runtime/goPlayground/client")>()),
  GoPlaygroundClient: harness.clientClass("go"),
}));
vi.mock("../runtime/rustPlayground/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../runtime/rustPlayground/client")>()),
  RustPlaygroundClient: harness.clientClass("rust"),
}));
vi.mock("../runtime/zigPlayground/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../runtime/zigPlayground/client")>()),
  ZigPlaygroundClient: harness.clientClass("zig"),
}));
vi.mock("../runtime/kitePlayground/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../runtime/kitePlayground/client")>()),
  KitePlaygroundClient: harness.clientClass("kite"),
}));
vi.mock("../runtime/haskellPlayground/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../runtime/haskellPlayground/client")>()),
  HaskellPlaygroundClient: harness.clientClass("haskell"),
}));
vi.mock("../runtime/kotlinPlayground/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../runtime/kotlinPlayground/client")>()),
  KotlinPlaygroundClient: harness.clientClass("kotlin"),
}));
vi.mock("../runtime/asmPlayground/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../runtime/asmPlayground/client")>()),
  AsmPlaygroundClient: harness.clientClass("asm"),
}));
vi.mock("../runtime/pythonPlayground/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../runtime/pythonPlayground/client")>()),
  PythonPlaygroundClient: harness.clientClass("python"),
}));

import {
  RuntimePanelStoreProvider,
  useRuntimePanelStore,
} from "../contexts/RuntimePanelStoreContext";
import type { RuntimePanelStoreInstance } from "../stores/runtimePanelStore";
import type { StudioPlaygroundRuntimeKind } from "../studio/plan";
import {
  runnerDockTargetId,
  STUDIO_DOCK_TOGGLE_TARGET_ID,
  STUDIO_RUN_BUTTON_TARGET_ID,
} from "../studio/targets";
import { GoPlaygroundServiceError } from "../runtime/goPlayground/client";
import { HaskellPlaygroundServiceError } from "../runtime/haskellPlayground/client";
import { KitePlaygroundServiceError } from "../runtime/kitePlayground/client";
import AsmPlaygroundRunnerPanel, { ASM_RUNNER } from "./AsmPlaygroundRunnerPanel";
import GoPlaygroundRunnerPanel, { GO_RUNNER } from "./GoPlaygroundRunnerPanel";
import HaskellPlaygroundRunnerPanel, { HASKELL_RUNNER } from "./HaskellPlaygroundRunnerPanel";
import KitePlaygroundRunnerPanel, { KITE_RUNNER } from "./KitePlaygroundRunnerPanel";
import KotlinPlaygroundRunnerPanel, { KOTLIN_RUNNER } from "./KotlinPlaygroundRunnerPanel";
import PythonPlaygroundRunnerPanel, { PYTHON_RUNNER } from "./PythonPlaygroundRunnerPanel";
import RustPlaygroundRunnerPanel, { RUST_RUNNER } from "./RustPlaygroundRunnerPanel";
import ZigPlaygroundRunnerPanel, { ZIG_RUNNER } from "./ZigPlaygroundRunnerPanel";

const RED = "\u001b[91m";
const YELLOW = "\u001b[93m";
const GREEN = "\u001b[92m";
const DIM = "\u001b[90m";
const RESET = "\u001b[0m";

/** A console line as the dock prints it: the tag coloured, the rest dimmed. */
const decorated = (color: string, tag: string, rest: string) =>
  `${color}${tag}${RESET}${DIM}${rest}${RESET}`;

interface FormatCase {
  monacoLanguageId: string;
  providerName: string;
  command: string;
  busyLabel: string;
  title: string;
  /** What Format prints when it changes the lesson file. */
  formattedLines: string[];
  readOnlyLine: string;
  refused: { files: Record<string, string>; line: string };
}

interface PanelCase {
  kind: StudioPlaygroundRuntimeKind;
  Panel: ComponentType;
  /** The panel's PlaygroundRunnerLanguage, as far as the studio checks it. */
  language: { dockTargetId: string; scrollSurface: string };
  surface: string;
  runnerTab: string;
  command: string;
  entry: string;
  /**
   * The console lines a Run of `entry` prints before and after `result`, and
   * what the status region then says when that is not the last line untagged.
   */
  run: { result: unknown; lines: string[]; status?: string };
  /**
   * Set where a Run is handed the workspace's other text files too, for the
   * program to read; every other language submits its own sources only.
   */
  submitsEveryTextFile?: true;
  refusedRun: { files: Record<string, string>; line: string } | null;
  tags: { error: string; success: string; warning: string | null };
  format: FormatCase | null;
}

const CASES: PanelCase[] = [
  {
    kind: "go-playground",
    Panel: GoPlaygroundRunnerPanel,
    language: GO_RUNNER,
    surface: "go-runner",
    runnerTab: "Go Runner",
    command: "go run *.go",
    entry: "main.go",
    run: {
      result: { status: "success", output: "hello\n", exitCode: 0 },
      lines: ["[go-run] go run main.go", "hello", "[go-run] Program exited"],
    },
    refusedRun: {
      files: { "README.md": "# Lesson" },
      line: "[go-run error] Add at least one .go file to run this lesson",
    },
    tags: { error: "[gofmt error]", success: "[go-run]", warning: "[go-vet]" },
    format: {
      monacoLanguageId: "go",
      providerName: "gofmt (Go Playground)",
      command: "gofmt *.go",
      busyLabel: "Go files are formatting",
      title: "Format every Go file with gofmt (Shift+Alt+F)",
      formattedLines: ["[gofmt] gofmt main.go", "[gofmt] Formatted main.go"],
      readOnlyLine: "[gofmt error] This shared lesson is read-only",
      refused: {
        files: { "README.md": "# Lesson" },
        line: "[gofmt error] Add at least one .go file to format this lesson",
      },
    },
  },
  {
    kind: "rust-playground",
    Panel: RustPlaygroundRunnerPanel,
    language: RUST_RUNNER,
    surface: "rust-runner",
    runnerTab: "Rust Runner",
    command: "cargo run",
    entry: "main.rs",
    run: {
      result: { status: "success", stdout: "hi\n", stderr: "" },
      lines: ["[rust-run] cargo run", "hi", "[rust-run] Program exited"],
    },
    refusedRun: {
      files: { "main.rs": "fn main() {}\n", "lib.rs": "pub fn x() {}\n" },
      line: "[rust-run error] Rust lessons run a single main.rs file",
    },
    tags: { error: "[rustfmt error]", success: "[rust-run]", warning: null },
    format: {
      monacoLanguageId: "rust",
      providerName: "rustfmt (Rust Playground)",
      command: "rustfmt main.rs",
      busyLabel: "main.rs is formatting",
      title: "Format main.rs with rustfmt (Shift+Alt+F)",
      formattedLines: ["[rustfmt] rustfmt main.rs", "[rustfmt] Formatted main.rs"],
      readOnlyLine: "[rustfmt error] This shared lesson is read-only",
      refused: {
        files: { "lib.rs": "pub fn x() {}\n" },
        line: "[rustfmt error] Rust lessons format a single main.rs file",
      },
    },
  },
  {
    kind: "zig-playground",
    Panel: ZigPlaygroundRunnerPanel,
    language: ZIG_RUNNER,
    surface: "zig-runner",
    runnerTab: "Zig Runner",
    command: "zig run main.zig",
    entry: "main.zig",
    run: {
      result: { status: "success", output: "hi\n" },
      lines: ["[zig-run] zig run main.zig", "hi", "[zig-run] Program exited"],
    },
    refusedRun: {
      files: { "lib.zig": "pub fn x() void {}\n" },
      line: "[zig-run error] Zig lessons run a single main.zig file",
    },
    tags: { error: "[zig-fmt error]", success: "[zig-run]", warning: null },
    format: {
      monacoLanguageId: "zig",
      providerName: "zig fmt (Zig Playground)",
      command: "zig fmt main.zig",
      busyLabel: "main.zig is formatting",
      title: "Format main.zig with zig fmt (Shift+Alt+F)",
      formattedLines: ["[zig-fmt] zig fmt main.zig", "[zig-fmt] Formatted main.zig"],
      readOnlyLine: "[zig-fmt error] This shared lesson is read-only",
      refused: {
        files: { "main.zig": "pub fn main() void {}\n", "lib.zig": "pub fn x() void {}\n" },
        line: "[zig-fmt error] Zig lessons format a single main.zig file",
      },
    },
  },
  {
    kind: "kite-playground",
    Panel: KitePlaygroundRunnerPanel,
    language: KITE_RUNNER,
    surface: "kite-runner",
    runnerTab: "Kite Runner",
    command: "kitec run main.kite",
    entry: "main.kite",
    run: {
      result: { status: "success", stdout: "hi\n", stderr: "" },
      lines: ["[kite-run] kitec run main.kite", "hi", "[kite-run] Program exited"],
    },
    refusedRun: null,
    tags: { error: "[kitefmt error]", success: "[kite-run]", warning: null },
    format: {
      monacoLanguageId: "kite",
      providerName: "kitec fmt (Kite)",
      command: "kitec fmt main.kite",
      busyLabel: "main.kite is formatting",
      title: "Format main.kite with kitec fmt (Shift+Alt+F)",
      formattedLines: ["[kitefmt] kitec fmt main.kite", "[kitefmt] Formatted main.kite"],
      readOnlyLine: "[kitefmt error] This shared lesson is read-only",
      refused: {
        files: { "README.md": "# Lesson" },
        line: "[kitefmt error] Add a .kite file to format this lesson",
      },
    },
  },
  {
    kind: "haskell-playground",
    Panel: HaskellPlaygroundRunnerPanel,
    language: HASKELL_RUNNER,
    surface: "haskell-runner",
    runnerTab: "Haskell Runner",
    command: "runghc Main.hs",
    entry: "Main.hs",
    run: {
      result: { status: "success", stdout: "[1,2,3]\n", stderr: "" },
      lines: ["[haskell-run] runghc Main.hs", "[1,2,3]", "[haskell-run] Program exited"],
    },
    refusedRun: {
      files: { "main.hs": "main = pure ()\n" },
      line: "[haskell-run error] Haskell lessons run a single Main.hs file",
    },
    tags: { error: "[haskell-run error]", success: "[haskell-run]", warning: "[haskell-warn]" },
    format: null,
  },
  {
    kind: "kotlin-playground",
    Panel: KotlinPlaygroundRunnerPanel,
    language: KOTLIN_RUNNER,
    surface: "kotlin-runner",
    runnerTab: "Kotlin Runner",
    command: "kotlin *.kt",
    entry: "Main.kt",
    run: {
      result: { status: "success", output: "[1, 2]\n" },
      lines: ["[kotlin-run] kotlin Main.kt", "[1, 2]", "[kotlin-run] Program exited"],
    },
    refusedRun: {
      files: { "README.md": "# Lesson" },
      line: "[kotlin-run error] Add at least one .kt file to run this lesson",
    },
    tags: { error: "[kotlin-run error]", success: "[kotlin-run]", warning: "[kotlin-warn]" },
    format: null,
  },
  {
    kind: "asm-playground",
    Panel: AsmPlaygroundRunnerPanel,
    language: ASM_RUNNER,
    surface: "asm-runner",
    runnerTab: "Assembly Runner",
    command: "nasm -f elf64 main.asm && ld -o main main.o && ./main",
    entry: "main.asm",
    run: {
      result: {
        status: "success",
        stdout: "hi\n",
        stderr: "",
        exitCode: 0,
        registers: [{ name: "rax", value: "60" }],
      },
      lines: [
        "[asm-run] nasm -f elf64 main.asm && ld -o main main.o && ./main",
        "hi",
        "[asm-run] Program exited with status 0",
        "[asm-run] rax=0x3c",
      ],
      // The registers print after the exit line, but the run ended with its status.
      status: "Program exited with status 0",
    },
    refusedRun: null,
    tags: { error: "[asm-run error]", success: "[asm-run]", warning: null },
    format: null,
  },
  {
    kind: "python-playground",
    Panel: PythonPlaygroundRunnerPanel,
    language: PYTHON_RUNNER,
    surface: "python-runner",
    runnerTab: "Python Runner",
    command: "python main.py",
    entry: "main.py",
    run: {
      // A list is what a Python program prints most, and it is not a tag.
      result: { status: "success", output: "[1, 2, 3]\n" },
      lines: ["[python-run] python main.py", "[1, 2, 3]", "[python-run] Program exited"],
    },
    submitsEveryTextFile: true,
    refusedRun: null,
    tags: { error: "[python-run error]", success: "[python-run]", warning: null },
    format: null,
  },
];

const FORMAT_CASES = CASES.filter(
  (panel): panel is PanelCase & { format: FormatCase } => panel.format !== null,
);

const SOURCE = "unformatted  source\n";
const FORMATTED = "unformatted source\n";

function setFiles(files: Record<string, string>, id = "project-1") {
  harness.state.project = {
    id,
    files: Object.fromEntries(
      Object.entries(files).map(([path, content]) => [path, { path, content }]),
    ),
  };
}

function formatEveryFile() {
  harness.client.format.mockImplementation(async (_language, request) => {
    const files = Array.isArray(request)
      ? request
      : (request as { files: { path: string; content: string }[] }).files;
    return { files: files.map((file) => ({ ...file, content: file.content.replace("  ", " ") })) };
  });
}

function model(path: string, content: string) {
  return {
    uri: { toString: () => `file:///${path}` },
    getVersionId: () => 1,
    getValue: () => content,
    isDisposed: () => false,
    getFullModelRange: () => ({
      startLineNumber: 1,
      startColumn: 1,
      endLineNumber: 2,
      endColumn: 1,
    }),
  };
}

let store: RuntimePanelStoreInstance;

function StoreProbe() {
  store = useRuntimePanelStore().store;
  return null;
}

async function renderPanel({ Panel }: PanelCase) {
  const view = render(
    <RuntimePanelStoreProvider>
      <StoreProbe />
      <Panel />
    </RuntimePanelStoreProvider>,
  );
  await act(async () => {});
  return view;
}

async function click(button: HTMLElement) {
  await act(async () => {
    fireEvent.click(button);
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

const consoleLines = () => store.getSnapshot().context.consoleLines;
const activeProviders = () => harness.providers.filter((provider) => !provider.disposed);

describe("playground runner panels", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    harness.providers.length = 0;
    harness.terminals.length = 0;
    harness.state.auth = { isSignedIn: true, isLoading: false };
    harness.state.metadata = { currentRecording: null, isRecording: false, isPlaying: false };
    harness.state.teachingPause = null;
    harness.state.loadVersion = 1;
    harness.state.collaboration = null;
    harness.client.run.mockReturnValue(new Promise(() => {}));
    harness.client.format.mockReturnValue(new Promise(() => {}));
  });

  afterEach(() => {
    cleanup();
  });

  it.each(CASES)("$kind: names its dock, runner tab, command and console", async (panel) => {
    setFiles({ [panel.entry]: SOURCE });
    const { container } = await renderPanel(panel);

    const dock = container.firstElementChild;
    // The rule itself rather than the helper: a dock is "<scroll surface>-dock".
    expect(dock).toHaveAttribute("data-studio-target", `${panel.surface}-dock`);
    expect(dock).toHaveAttribute("data-cursor-replay-target", "runtime-dock");
    expect(screen.getByRole("button", { name: panel.runnerTab })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Agent" })).toHaveAttribute("data-tour", "agent");
    expect(screen.getByRole("button", { name: panel.runnerTab })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Agent" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText(panel.command, { selector: "p" })).toBeInTheDocument();
    expect(screen.getByTestId("console")).toHaveAttribute("data-session", panel.surface);
    const run = screen.getByRole("button", { name: "Run" });
    expect(run).toHaveAttribute("data-studio-target", STUDIO_RUN_BUTTON_TARGET_ID);
    expect(run).toHaveAttribute("data-cursor-replay-target", STUDIO_RUN_BUTTON_TARGET_ID);
    // The studio and the tour find the collapse toggle; the tour's Runner step,
    // which is about the Node.js runtime dock, does not.
    const collapse = screen.getByRole("button", { name: "Runtime dock" });
    expect(collapse).toHaveAttribute("data-studio-target", STUDIO_DOCK_TOGGLE_TARGET_ID);
    expect(collapse).toHaveAttribute("data-cursor-replay-target", STUDIO_DOCK_TOGGLE_TARGET_ID);
    expect(collapse).toHaveAttribute("data-runtime-dock-toggle");
    expect(collapse).not.toHaveAttribute("data-tour");
  });

  it.each(CASES)("$kind: marks the Agent tab pressed once it is on screen", async (panel) => {
    setFiles({ [panel.entry]: SOURCE });
    await renderPanel(panel);

    await click(screen.getByRole("button", { name: "Agent" }));

    expect(screen.getByRole("button", { name: "Agent", pressed: true })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: panel.runnerTab, pressed: false }),
    ).toBeInTheDocument();
  });

  it.each(CASES)(
    "$kind: keeps the height and collapse controls outside the scrolling tab strip",
    async (panel) => {
      setFiles({ [panel.entry]: SOURCE });
      await renderPanel(panel);

      // On a narrow phone dock the tabs scroll inside their own strip; the
      // controls after it must not scroll or shrink with it, or the viewer's
      // full-height toggle is clipped off the end of the header.
      const tabStrip = screen.getByRole("button", { name: panel.runnerTab }).parentElement;
      expect(tabStrip).toHaveClass("min-w-0", "overflow-x-auto");
      for (const name of ["Full-height runtime dock", "Runtime dock"]) {
        const control = screen.getByRole("button", { name });
        expect(tabStrip).not.toContainElement(control);
        expect(control).toHaveClass("shrink-0", "size-10");
      }
    },
  );

  it.each(CASES)("$kind: keeps the dock toggles' names and reports their state", async (panel) => {
    setFiles({ [panel.entry]: SOURCE });
    await renderPanel(panel);
    const fullHeight = screen.getByRole("button", {
      name: "Full-height runtime dock",
      pressed: false,
    });
    const dockToggle = screen.getByRole("button", { name: "Runtime dock", expanded: true });

    await click(fullHeight);
    expect(screen.getByRole("button", { name: "Full-height runtime dock", pressed: true })).toBe(
      fullHeight,
    );

    await click(dockToggle);
    expect(screen.getByRole("button", { name: "Runtime dock", expanded: false })).toBe(dockToggle);
    // A collapsed dock has no height to choose.
    expect(fullHeight).toBeDisabled();
  });

  // Run needs no sign-in for any language: the proxied ones (Go, Rust, Zig,
  // Haskell, Kotlin) are rate-limited by IP when signed out, and Kite and
  // assembly never call a service at all.
  it.each(CASES)("$kind: runs signed out, with no sign-in button", async (panel) => {
    setFiles({ [panel.entry]: SOURCE });
    harness.client.run.mockResolvedValue(panel.run.result);
    harness.state.auth = { isSignedIn: false, isLoading: false };
    await renderPanel(panel);

    expect(screen.queryByRole("button", { name: /sign in/i })).toBeNull();
    await click(screen.getByRole("button", { name: "Run" }));

    expect(harness.client.run).toHaveBeenCalledTimes(1);
    expect(consoleLines()).toEqual(panel.run.lines);
  });

  it.each(CASES)("$kind: never waits for a session", async (panel) => {
    setFiles({ [panel.entry]: SOURCE });
    harness.state.auth = { isSignedIn: false, isLoading: true };
    await renderPanel(panel);

    expect(screen.getByRole("button", { name: "Run" })).toBeEnabled();
  });

  it.each(CASES.filter((panel) => panel.refusedRun !== null))(
    "$kind: refuses a workspace the lesson cannot run",
    async (panel) => {
      setFiles(panel.refusedRun!.files);
      await renderPanel(panel);

      await click(screen.getByRole("button", { name: "Run" }));

      expect(consoleLines()).toEqual([panel.refusedRun!.line]);
      expect(harness.client.run).not.toHaveBeenCalled();
      expect(screen.getByRole("status").textContent).toBe(
        panel.refusedRun!.line.replace(/^\[[^\]]+\] /, ""),
      );
    },
  );

  it.each(CASES)("$kind: runs the lesson through its client", async (panel) => {
    setFiles({ [panel.entry]: SOURCE, "README.md": "# Lesson" });
    harness.client.run.mockResolvedValue(panel.run.result);
    await renderPanel(panel);

    await click(screen.getByRole("button", { name: "Run" }));

    expect(harness.client.run).toHaveBeenCalledTimes(1);
    const [, request] = harness.client.run.mock.calls[0];
    const files = Array.isArray(request) ? request : (request as { files: unknown }).files;
    expect(files).toEqual([
      { path: panel.entry, content: SOURCE },
      ...(panel.submitsEveryTextFile ? [{ path: "README.md", content: "# Lesson" }] : []),
    ]);
    expect(consoleLines()).toEqual(panel.run.lines);
  });

  it("go: prints the service's reason, and the detail of a program it refused", async () => {
    const [go] = CASES;
    setFiles({ "main.go": SOURCE });
    harness.client.run.mockRejectedValue(
      new GoPlaygroundServiceError("invalid-source", 'import "os/exec" is not allowed'),
    );
    await renderPanel(go);

    await click(screen.getByRole("button", { name: "Run" }));

    expect(consoleLines()).toEqual([
      "[go-run] go run main.go",
      "[go-run error] This program can't run in a Go lesson",
      'import "os/exec" is not allowed',
    ]);
  });

  it("go: says in its status region that a run is busy, then how it ended", async () => {
    const [go] = CASES;
    setFiles({ "main.go": SOURCE });
    let finishRun: (result: unknown) => void = () => {};
    harness.client.run.mockReturnValue(new Promise((resolve) => (finishRun = resolve)));
    await renderPanel(go);
    const status = screen.getByRole("status");
    expect(status).toBeEmptyDOMElement();

    await click(screen.getByRole("button", { name: "Run" }));
    expect(status).toHaveTextContent("Program is running");

    await act(async () => {
      finishRun(go.run.result);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(screen.getByRole("status")).toBe(status);
    expect(status.textContent).toBe("Program exited");
  });

  it("go: names a refused program's failure ahead of the service's detail", async () => {
    const [go] = CASES;
    setFiles({ "main.go": SOURCE });
    harness.client.run.mockRejectedValue(
      new GoPlaygroundServiceError("invalid-source", 'import "os/exec" is not allowed'),
    );
    await renderPanel(go);

    await click(screen.getByRole("button", { name: "Run" }));

    expect(screen.getByRole("status").textContent).toBe("This program can't run in a Go lesson");
  });

  it("go: keeps its status region while the dock is collapsed", async () => {
    const [go] = CASES;
    setFiles({ "main.go": SOURCE });
    await renderPanel(go);
    const status = screen.getByRole("status");

    await click(screen.getByRole("button", { name: "Runtime dock", expanded: true }));

    expect(screen.queryByTestId("console")).toBeNull();
    expect(screen.getByRole("status")).toBe(status);
  });

  it("haskell: says nothing for a run a newer one superseded", async () => {
    const haskell = CASES.find((panel) => panel.kind === "haskell-playground")!;
    setFiles({ "Main.hs": SOURCE });
    harness.client.run.mockRejectedValue(
      new HaskellPlaygroundServiceError("aborted", "superseded"),
    );
    await renderPanel(haskell);

    await click(screen.getByRole("button", { name: "Run" }));

    expect(consoleLines()).toEqual(["[haskell-run] runghc Main.hs"]);
  });

  // The Worker charges a proxied Run's rate limit and calls upstream as soon as
  // the request arrives, so replacing it with the same files spends both twice.
  it.each(CASES)("$kind: keeps the Run in flight when Run is pressed again", async (panel) => {
    setFiles({ [panel.entry]: SOURCE });
    let finishRun: (result: unknown) => void = () => {};
    harness.client.run.mockReturnValue(new Promise((resolve) => (finishRun = resolve)));
    await renderPanel(panel);
    const runButton = screen.getByRole("button", { name: "Run" });

    await click(runButton);
    await click(runButton);
    expect(harness.client.run).toHaveBeenCalledTimes(1);
    expect(consoleLines()).toEqual(panel.run.lines.slice(0, 1));
    expect(screen.getByRole("status")).toHaveTextContent("Program is running");

    await act(async () => {
      finishRun(panel.run.result);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(harness.client.stop).not.toHaveBeenCalled();
    expect(consoleLines()).toEqual(panel.run.lines);
    expect(screen.getByRole("status").textContent).toBe(
      panel.run.status ?? panel.run.lines.at(-1)!.replace(/^\[[^\]]+\] /, ""),
    );
  });

  it.each(CASES)("$kind: replaces the Run in flight once its files change", async (panel) => {
    setFiles({ [panel.entry]: SOURCE });
    let finishStale: (result: unknown) => void = () => {};
    let finishRun: (result: unknown) => void = () => {};
    harness.client.run
      .mockReturnValueOnce(new Promise((resolve) => (finishStale = resolve)))
      .mockReturnValueOnce(new Promise((resolve) => (finishRun = resolve)));
    await renderPanel(panel);
    const runButton = screen.getByRole("button", { name: "Run" });

    await click(runButton);
    setFiles({ [panel.entry]: FORMATTED });
    await click(runButton);
    expect(harness.client.run).toHaveBeenCalledTimes(2);
    const [, request] = harness.client.run.mock.calls[1];
    const files = Array.isArray(request) ? request : (request as { files: unknown }).files;
    expect(files).toEqual([{ path: panel.entry, content: FORMATTED }]);

    await act(async () => {
      finishStale(panel.run.result);
      finishRun(panel.run.result);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    // Only the newer Run prints how it ended.
    const [header] = panel.run.lines;
    expect(consoleLines()).toEqual([header, "", ...panel.run.lines]);
  });

  it.each(CASES)("$kind: runs unchanged files again once the last Run ended", async (panel) => {
    setFiles({ [panel.entry]: SOURCE });
    harness.client.run.mockResolvedValue(panel.run.result);
    await renderPanel(panel);
    const runButton = screen.getByRole("button", { name: "Run" });

    await click(runButton);
    await click(runButton);

    expect(harness.client.run).toHaveBeenCalledTimes(2);
    expect(consoleLines()).toEqual([...panel.run.lines, "", ...panel.run.lines]);
  });

  it.each(CASES)("$kind: colours only the tags its own console emits", async (panel) => {
    setFiles({ [panel.entry]: SOURCE });
    await renderPanel(panel);
    const foreignTag = panel.kind === "go-playground" ? "[rust-run]" : "[go-run]";
    const lines = [
      `${panel.tags.error} failed`,
      `${panel.tags.success} done`,
      ...(panel.tags.warning ? [`${panel.tags.warning} careful`] : []),
      `${foreignTag} not ours`,
      "[1, 2, 3]",
    ];

    act(() => store.trigger.setConsoleLines({ consoleLines: lines }));

    expect(screen.getByTestId("console").textContent).toBe(
      [
        decorated(RED, panel.tags.error, " failed"),
        decorated(GREEN, panel.tags.success, " done"),
        ...(panel.tags.warning ? [decorated(YELLOW, panel.tags.warning, " careful")] : []),
        `${foreignTag} not ours`,
        "[1, 2, 3]",
      ].join("\n"),
    );
  });

  it.each(FORMAT_CASES)(
    "$kind: offers Format and registers its Monaco formatter",
    async (panel) => {
      setFiles({ [panel.entry]: SOURCE });
      await renderPanel(panel);

      expect(screen.getByRole("button", { name: "Format" })).toHaveAttribute(
        "title",
        panel.format.title,
      );
      expect(activeProviders()).toEqual([
        expect.objectContaining({
          languageId: panel.format.monacoLanguageId,
          displayName: panel.format.providerName,
        }),
      ]);
    },
  );

  it.each(FORMAT_CASES)(
    "$kind: keeps one formatter registration while the console re-renders it",
    async (panel) => {
      setFiles({ [panel.entry]: SOURCE });
      harness.client.run.mockResolvedValue(panel.run.result);
      await renderPanel(panel);
      const [registration] = activeProviders();

      await click(screen.getByRole("button", { name: "Run" }));

      expect(consoleLines()).toEqual(panel.run.lines);
      expect(harness.providers).toEqual([registration]);
      expect(activeProviders()).toEqual([registration]);
    },
  );

  it.each(FORMAT_CASES)(
    "$kind: formats through the latest panel state from its one registration",
    async (panel) => {
      setFiles({ [panel.entry]: SOURCE });
      formatEveryFile();
      await renderPanel(panel);
      const [registration] = activeProviders();

      // The lesson turns read-only after the formatter was registered.
      harness.state.collaboration = { provider: {}, canWrite: false };
      act(() => harness.reactive.notify());
      await act(async () => {
        await registration.provide(
          model(panel.entry, SOURCE),
          {},
          {
            isCancellationRequested: false,
          },
        );
      });

      expect(harness.providers).toEqual([registration]);
      expect(harness.client.format).not.toHaveBeenCalled();
      expect(consoleLines()).toEqual([panel.format.readOnlyLine]);
    },
  );

  it.each(CASES.filter((panel) => panel.format === null))(
    "$kind: has no formatter to offer or register",
    async (panel) => {
      setFiles({ [panel.entry]: SOURCE });
      await renderPanel(panel);

      expect(screen.queryByRole("button", { name: "Format" })).toBeNull();
      expect(harness.providers).toEqual([]);
    },
  );

  it.each(FORMAT_CASES)("$kind: formats the open file as a Monaco edit", async (panel) => {
    setFiles({ [panel.entry]: SOURCE });
    formatEveryFile();
    await renderPanel(panel);

    let edits: unknown;
    await act(async () => {
      edits = await activeProviders()[0].provide(
        model(panel.entry, SOURCE),
        {},
        {
          isCancellationRequested: false,
        },
      );
    });

    expect(edits).toEqual([
      {
        range: { startLineNumber: 1, startColumn: 1, endLineNumber: 2, endColumn: 1 },
        text: FORMATTED,
      },
    ]);
    // The open file changes through the edit, so Monaco keeps its undo stack.
    expect(harness.workspace.updateFileContent).not.toHaveBeenCalled();
    expect(consoleLines()).toEqual(panel.format.formattedLines);
  });

  it.each(FORMAT_CASES)(
    "$kind: formats from the button straight into the workspace",
    async (panel) => {
      setFiles({ [panel.entry]: SOURCE });
      formatEveryFile();
      await renderPanel(panel);

      await click(screen.getByRole("button", { name: "Format" }));

      expect(harness.workspace.updateFileContent).toHaveBeenCalledWith(panel.entry, FORMATTED);
      expect(consoleLines()).toEqual(panel.format.formattedLines);
    },
  );

  // Like a repeated Run: the Worker charges a proxied Format's rate limit and
  // calls upstream on arrival, and a second Kite Format reloads the compiler.
  it.each(FORMAT_CASES)(
    "$kind: keeps the Format in flight when Format is pressed again",
    async (panel) => {
      setFiles({ [panel.entry]: SOURCE });
      let finishFormat: () => void = () => {};
      harness.client.format.mockImplementation(
        (_language, request) =>
          new Promise((resolve) => {
            const files = Array.isArray(request)
              ? request
              : (request as { files: { path: string; content: string }[] }).files;
            finishFormat = () =>
              resolve({
                files: files.map((file) => ({ ...file, content: file.content.replace("  ", " ") })),
              });
          }),
      );
      await renderPanel(panel);
      const formatButton = screen.getByRole("button", { name: "Format" });

      await click(formatButton);
      await click(formatButton);
      expect(harness.client.format).toHaveBeenCalledTimes(1);
      expect(consoleLines()).toEqual(panel.format.formattedLines.slice(0, 1));

      await act(async () => {
        finishFormat();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      expect(harness.workspace.updateFileContent).toHaveBeenCalledTimes(1);
      expect(harness.workspace.updateFileContent).toHaveBeenCalledWith(panel.entry, FORMATTED);
      expect(consoleLines()).toEqual(panel.format.formattedLines);
    },
  );

  it.each(FORMAT_CASES)("$kind: shows the formatter while it works", async (panel) => {
    setFiles({ [panel.entry]: SOURCE });
    await renderPanel(panel);

    await click(screen.getByRole("button", { name: "Format" }));

    expect(screen.getByText(panel.format.command, { selector: "p" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(panel.format.busyLabel);
  });

  it.each(FORMAT_CASES)("$kind: says how a format ended", async (panel) => {
    setFiles({ [panel.entry]: SOURCE });
    formatEveryFile();
    await renderPanel(panel);

    await click(screen.getByRole("button", { name: "Format" }));

    // The result line without its tag: "Formatted main.go".
    expect(screen.getByRole("status").textContent).toBe(
      panel.format.formattedLines.at(-1)!.replace(/^\[[^\]]+\] /, ""),
    );
  });

  it.each(FORMAT_CASES)("$kind: refuses files the formatter cannot take", async (panel) => {
    setFiles(panel.format.refused.files);
    await renderPanel(panel);

    await click(screen.getByRole("button", { name: "Format" }));

    expect(consoleLines()).toEqual([panel.format.refused.line]);
    expect(harness.client.format).not.toHaveBeenCalled();
  });

  it.each(FORMAT_CASES)("$kind: will not format a read-only shared lesson", async (panel) => {
    setFiles({ [panel.entry]: SOURCE });
    harness.state.collaboration = { provider: {}, canWrite: false };
    await renderPanel(panel);

    expect(screen.getByRole("button", { name: "Format" })).toBeDisabled();
    await act(async () => {
      await activeProviders()[0].provide(
        model(panel.entry, SOURCE),
        {},
        {
          isCancellationRequested: false,
        },
      );
    });
    expect(consoleLines()).toEqual([panel.format.readOnlyLine]);
  });

  it.each(FORMAT_CASES)("$kind: formats signed out", async (panel) => {
    setFiles({ [panel.entry]: SOURCE });
    formatEveryFile();
    harness.state.auth = { isSignedIn: false, isLoading: false };
    await renderPanel(panel);

    await act(async () => {
      await activeProviders()[0].provide(
        model(panel.entry, SOURCE),
        {},
        {
          isCancellationRequested: false,
        },
      );
    });

    expect(harness.client.format).toHaveBeenCalledTimes(1);
    expect(consoleLines()).toEqual(panel.format.formattedLines);
  });

  it("zig: tells a build.zig.zon model it is not the lesson file rather than stale", async () => {
    const zig = CASES.find((panel) => panel.kind === "zig-playground")!;
    setFiles({ "main.zig": SOURCE, "build.zig.zon": ".{}\n" });
    await renderPanel(zig);

    await act(async () => {
      await activeProviders()[0].provide(
        model("build.zig.zon", ".{}\n"),
        {},
        {
          isCancellationRequested: false,
        },
      );
    });

    expect(consoleLines()).toEqual(["[zig-fmt error] Zig lessons format a single main.zig file"]);
  });

  it("go: calls a model that no longer matches the workspace stale", async () => {
    const [go] = CASES;
    setFiles({ "main.go": SOURCE });
    await renderPanel(go);

    await act(async () => {
      await activeProviders()[0].provide(
        model("main.go", "edited\n"),
        {},
        {
          isCancellationRequested: false,
        },
      );
    });

    expect(consoleLines()).toEqual([
      "[gofmt error] Files changed while formatting; no formatting was applied",
    ]);
    expect(harness.client.format).not.toHaveBeenCalled();
  });

  it("kite: leaves every file as it was when Format would remove code", async () => {
    const kite = CASES.find((panel) => panel.kind === "kite-playground")!;
    setFiles({ "main.kite": SOURCE, "shapes.kite": "fn area() {} /* ok */\n" });
    harness.client.format.mockRejectedValue(
      new KitePlaygroundServiceError(
        "invalid-source",
        "Format would remove code from shapes.kite; fix the errors first",
      ),
    );
    await renderPanel(kite);

    await click(screen.getByRole("button", { name: "Format" }));

    expect(harness.client.format).toHaveBeenCalledTimes(1);
    expect(harness.workspace.updateFileContent).not.toHaveBeenCalled();
    expect(consoleLines()).toEqual([
      "[kitefmt] kitec fmt main.kite",
      "[kitefmt error] kitec could not format this program",
      "Format would remove code from shapes.kite; fix the errors first",
    ]);
  });

  // Python is the language whose run is interactive: it prints while it runs
  // and can wait for a typed line.
  describe("a run on the dock as a terminal", () => {
    const PYTHON = CASES.find((panel) => panel.kind === "python-playground")!;
    const HEADER = "[python-run] python main.py";
    const inputRow = () => screen.queryByRole("textbox", { name: "Input for the program" });

    /** Starts a Run that stays in flight; `finish` ends it with a result. */
    async function startRun(panel = PYTHON) {
      setFiles({ [panel.entry]: SOURCE });
      let finish: (result: unknown) => void = () => {};
      harness.client.run.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
      await renderPanel(panel);
      await click(screen.getByRole("button", { name: "Run" }));
      return {
        terminal: harness.terminals.at(-1)!,
        finish: (result: unknown) => act(async () => finish(result)),
      };
    }

    it.each(CASES.filter((panel) => panel !== PYTHON))(
      "$kind: is one request and one answer, with no terminal and no input row",
      async (panel) => {
        await startRun(panel);

        expect(harness.terminals).toEqual([]);
        expect(inputRow()).toBeNull();
      },
    );

    it("prints what the program has written while it still runs", async () => {
      const { terminal } = await startRun();

      act(() => terminal.print("one\n"));
      expect(consoleLines()).toEqual([HEADER, "one"]);
      act(() => terminal.print("one\ntwo\nthr"));

      expect(consoleLines()).toEqual([HEADER, "one", "two", "thr"]);
      expect(inputRow()).toBeNull();
      expect(screen.getByRole("status").textContent).toBe("Program is running");
    });

    it("shows an input row while the program waits, and hands over the typed line", async () => {
      const { terminal, finish } = await startRun();
      act(() => terminal.print("Name: "));
      let line: Promise<string | null> = Promise.resolve(null);
      act(() => {
        line = terminal.readLine();
      });

      expect(consoleLines()).toEqual([HEADER, "Name: "]);
      expect(inputRow()).toHaveFocus();
      expect(screen.getByRole("status").textContent).toBe("Program is waiting for a line of input");

      fireEvent.change(inputRow()!, { target: { value: "Chan" } });
      await click(screen.getByRole("button", { name: "Enter" }));

      await expect(line).resolves.toBe("Chan");
      expect(inputRow()).toBeNull();
      expect(screen.getByRole("status").textContent).toBe("Program is running");

      // The program echoes the line where it was typed, and goes on.
      act(() => terminal.print("Name: Chan\nHello, Chan\n"));
      await finish({ status: "success", output: "Name: Chan\nHello, Chan\n", stdin: ["Chan"] });

      expect(consoleLines()).toEqual([
        HEADER,
        "Name: Chan",
        "Hello, Chan",
        "[python-run] Program exited",
      ]);
      expect(screen.getByRole("status").textContent).toBe("Program exited");
    });

    it("hands over an empty line when Enter is pressed on an empty row", async () => {
      const { terminal } = await startRun();
      let line: Promise<string | null> = Promise.resolve(null);
      act(() => {
        line = terminal.readLine();
      });

      fireEvent.submit(inputRow()!.closest("form")!);

      await expect(line).resolves.toBe("");
    });

    it("ends the program's input on Ctrl+D, on an empty row only", async () => {
      const { terminal } = await startRun();
      let line: Promise<string | null> = Promise.resolve("unanswered");
      act(() => {
        line = terminal.readLine();
      });

      fireEvent.change(inputRow()!, { target: { value: "text" } });
      fireEvent.keyDown(inputRow()!, { key: "d", ctrlKey: true });
      expect(inputRow()).toHaveValue("text");

      fireEvent.change(inputRow()!, { target: { value: "" } });
      await act(async () => {
        fireEvent.keyDown(inputRow()!, { key: "d", ctrlKey: true });
      });

      await expect(line).resolves.toBeNull();
      expect(inputRow()).toBeNull();
    });

    it("leaves the keyboard with a learner who is typing outside the dock", async () => {
      const { terminal } = await startRun();
      const editor = document.body.appendChild(document.createElement("textarea"));
      editor.focus();

      act(() => void terminal.readLine());

      expect(inputRow()).not.toBeNull();
      expect(editor).toHaveFocus();
      editor.remove();
    });

    it("ends the run with its result's lines, in place of the output shown", async () => {
      const { terminal, finish } = await startRun();
      // The page read the output in the middle of a line the result cut.
      act(() => terminal.print("whole\nhalf a li"));

      await finish({ status: "runtime-error", output: "whole\n", exitDetail: "stopped" });

      expect(consoleLines()).toEqual([HEADER, "whole", "[python-run error] stopped"]);
    });

    it("says a run printed nothing only when it did", async () => {
      const { finish } = await startRun();

      await finish({ status: "success", output: "" });

      expect(consoleLines()).toEqual([
        HEADER,
        "[python-run] (no output)",
        "[python-run] Program exited",
      ]);
    });

    it("starts the program again when Run is pressed while it waits", async () => {
      const { terminal } = await startRun();
      act(() => terminal.print("Name: "));
      act(() => void terminal.readLine());
      fireEvent.change(inputRow()!, { target: { value: "half typed" } });

      await click(screen.getByRole("button", { name: "Run" }));

      // The same files, yet a new run: the waiting one is ended, not joined.
      expect(harness.client.stop).toHaveBeenCalledTimes(1);
      expect(harness.client.run).toHaveBeenCalledTimes(2);
      expect(consoleLines()).toEqual([HEADER, "Name: ", "", HEADER]);
      expect(inputRow()).toBeNull();

      // The run that was ended can no longer print or ask.
      act(() => terminal.print("Name: late"));
      act(() => void terminal.readLine());
      expect(consoleLines()).toEqual([HEADER, "Name: ", "", HEADER]);
      expect(inputRow()).toBeNull();

      const fresh = harness.terminals.at(-1)!;
      act(() => void fresh.readLine());
      expect(inputRow()).toHaveValue("");
    });

    it("keeps a Clear pressed while the program runs", async () => {
      const { terminal, finish } = await startRun();
      act(() => terminal.print("one\ntwo\n"));

      await click(screen.getByRole("button", { name: "Clear" }));
      act(() => terminal.print("one\ntwo\nthree\n"));
      await finish({ status: "success", output: "one\ntwo\nthree\n" });

      expect(consoleLines()).toEqual(["three", "[python-run] Program exited"]);
    });

    it("takes the input row away when playback takes over", async () => {
      const { terminal } = await startRun();
      act(() => void terminal.readLine());
      expect(inputRow()).not.toBeNull();

      harness.state.metadata = {
        isPlaying: true,
        isRecording: false,
        currentRecording: { runtimeSnapshot: { mode: "single-file", status: "idle" } },
      };
      act(() => harness.reactive.notify());

      expect(inputRow()).toBeNull();
      expect(harness.client.stop).toHaveBeenCalledTimes(1);
    });

    it("records each step of the session as a console change", async () => {
      harness.state.metadata = { currentRecording: null, isRecording: true, isPlaying: false };
      const { terminal, finish } = await startRun();
      harness.actions.handleRuntimeEvent.mockClear();

      act(() => terminal.print("Name: "));
      expect(harness.actions.handleRuntimeEvent).toHaveBeenCalledTimes(1);
      // The same output again is no change, so no event.
      act(() => terminal.print("Name: "));
      expect(harness.actions.handleRuntimeEvent).toHaveBeenCalledTimes(1);
      act(() => terminal.print("Name: Chan\nHello, Chan\n"));
      expect(harness.actions.handleRuntimeEvent).toHaveBeenCalledTimes(2);
      await finish({ status: "success", output: "Name: Chan\nHello, Chan\n", stdin: ["Chan"] });
      expect(harness.actions.handleRuntimeEvent).toHaveBeenCalledTimes(3);
    });
  });

  it.each(CASES)("$kind: replays the recorded dock during playback", async (panel) => {
    setFiles({ [panel.entry]: SOURCE });
    harness.state.metadata = {
      isPlaying: true,
      isRecording: false,
      currentRecording: {
        runtimeSnapshot: {
          mode: "single-file",
          status: "idle",
          activeTab: "runner",
          isFullHeight: true,
          consoleLines: ["recorded output"],
          terminalScrollLines: { [panel.surface]: 4 },
        },
      },
    };
    const { container } = await renderPanel(panel);

    expect(container.firstElementChild).toHaveClass("min-h-0", "flex-1");
    expect(screen.getByTestId("console")).toHaveTextContent("recorded output");
    expect(screen.getByTestId("console")).toHaveAttribute("data-scroll-line", "4");
    expect(screen.getByRole("button", { name: "Run" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Clear" })).toBeDisabled();
    expect(screen.getByRole("button", { name: panel.runnerTab })).toBeDisabled();
    // The recorded height and collapse show, and stay the viewer's to change.
    expect(
      screen.getByRole("button", { name: "Full-height runtime dock", pressed: true }),
    ).toBeEnabled();
    expect(screen.getByRole("button", { name: "Runtime dock", expanded: true })).toBeEnabled();
    expect(screen.queryByRole("button", { name: /^sign in/i })).toBeNull();
  });

  it("keeps the pointed result readable on pause without replacing the learner's own output", async () => {
    const panel = CASES[0];
    harness.state.metadata.currentRecording = { id: "stops" };
    await renderPanel(panel);
    act(() => {
      store.trigger.setConsoleLines({ consoleLines: ["my own output"] });
      store.trigger.setPlaybackSnapshot({
        snapshot: {
          mode: "single-file",
          status: "idle",
          activeTab: "runner",
          consoleLines: ["Pine"],
          terminalScrollLines: { [panel.surface]: 4 },
        },
      });
    });
    expect(screen.getByTestId("console")).toHaveTextContent("my own output");
    harness.state.teachingPause = 4200;
    act(() => harness.reactive.notify());
    expect(screen.getByTestId("console")).toHaveTextContent("Pine");
    expect(screen.getByTestId("console")).toHaveAttribute("data-scroll-line", "4");
    expect(screen.getByRole("button", { name: "Run" })).toBeEnabled();
    expect(consoleLines()).toEqual(["my own output"]);
    harness.state.teachingPause = null;
    act(() => harness.reactive.notify());
    expect(screen.getByTestId("console")).toHaveTextContent("my own output");
  });

  it.each(CASES)("$kind: stops a pending run when playback takes over", async (panel) => {
    setFiles({ [panel.entry]: SOURCE });
    let finishRun: (result: unknown) => void = () => {};
    harness.client.run.mockReturnValue(new Promise((resolve) => (finishRun = resolve)));
    await renderPanel(panel);
    await click(screen.getByRole("button", { name: "Run" }));
    expect(harness.client.stop).not.toHaveBeenCalled();

    harness.state.metadata = {
      isPlaying: true,
      isRecording: false,
      currentRecording: { runtimeSnapshot: { mode: "single-file", status: "idle" } },
    };
    act(() => harness.reactive.notify());
    await act(async () => finishRun(panel.run.result));

    expect(harness.client.stop).toHaveBeenCalledTimes(1);
    // The stopped run's result never reaches the console.
    expect(consoleLines()).toEqual(panel.run.lines.slice(0, 1));
  });

  // In a live room every file create, rename or delete, a collaborator's or
  // the learner's own, re-projects the room's project into the workspace under
  // the same id and load version.
  it.each(CASES)(
    "$kind: keeps a pending run and its console when a live room adds a file",
    async (panel) => {
      setFiles({ [panel.entry]: SOURCE });
      harness.state.collaboration = { provider: {}, canWrite: true };
      let finishRun: (result: unknown) => void = () => {};
      harness.client.run.mockReturnValue(new Promise((resolve) => (finishRun = resolve)));
      await renderPanel(panel);
      await click(screen.getByRole("button", { name: "Run" }));
      act(() =>
        store.trigger.setTerminalScrollLines({ terminalScrollLines: { [panel.surface]: 4 } }),
      );

      setFiles({ [panel.entry]: SOURCE, "notes.txt": "added by a collaborator" });
      act(() => harness.reactive.notify());
      await act(async () => {
        finishRun(panel.run.result);
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      expect(harness.client.stop).not.toHaveBeenCalled();
      expect(consoleLines()).toEqual(panel.run.lines);
      expect(store.getSnapshot().context.terminalScrollLines).toEqual({ [panel.surface]: 4 });
    },
  );

  it.each(
    CASES.flatMap((panel) => [
      {
        ...panel,
        boundary: "a lesson load",
        cross: () => {
          harness.state.loadVersion += 1;
        },
      },
      {
        ...panel,
        boundary: "a new project id (a zip import or a starter swap)",
        cross: () => setFiles({ [panel.entry]: SOURCE }, "starter-workspace"),
      },
    ]),
  )("$kind: resets its console and stops a pending run at $boundary", async (panel) => {
    setFiles({ [panel.entry]: SOURCE });
    let finishRun: (result: unknown) => void = () => {};
    harness.client.run.mockReturnValue(new Promise((resolve) => (finishRun = resolve)));
    await renderPanel(panel);
    await click(screen.getByRole("button", { name: "Run" }));
    act(() =>
      store.trigger.setTerminalScrollLines({ terminalScrollLines: { [panel.surface]: 4 } }),
    );
    expect(consoleLines()).toEqual(panel.run.lines.slice(0, 1));

    panel.cross();
    act(() => harness.reactive.notify());
    await act(async () => finishRun(panel.run.result));

    expect(harness.client.stop).toHaveBeenCalledTimes(1);
    // The stopped run's result never reaches the next lesson's console.
    expect(consoleLines()).toEqual([]);
    expect(store.getSnapshot().context.terminalScrollLines).toEqual({});
  });

  it.each(CASES)("$kind: clears its console and forgets where it was scrolled", async (panel) => {
    setFiles({ [panel.entry]: SOURCE });
    await renderPanel(panel);
    act(() => {
      store.trigger.setConsoleLines({ consoleLines: ["output"] });
      store.trigger.setTerminalScrollLines({
        terminalScrollLines: { [panel.surface]: 12, "other-runner": 3 },
      });
    });

    await click(screen.getByRole("button", { name: "Clear" }));

    expect(consoleLines()).toEqual([]);
    expect(store.getSnapshot().context.terminalScrollLines).toEqual({ "other-runner": 3 });
    expect(screen.getByRole("button", { name: "Clear" })).toBeDisabled();
  });
});

describe("playground runner languages", () => {
  it.each(CASES)("$kind: agrees with the studio on its dock", (panel) => {
    expect(panel.language.dockTargetId).toBe(runnerDockTargetId(panel.language.scrollSurface));
    expect(panel.language.scrollSurface).toBe(panel.surface);
  });
});
