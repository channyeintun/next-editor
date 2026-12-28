import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import {
  createCursorPositionFromClientPoint,
  resolveCursorViewportPosition,
} from "../core/src/utils/cursorCoordinates";
import type { WorkspaceSidebarState } from "../stores/workspaceStore";
import type { WorkspaceActions } from "../stores/workspaceActions";
import type { NextEditorActions } from "../contexts/NextEditorContext";
import type { WorkspaceProject, WorkspaceTreeFile } from "../types/workspace";
import { createWorkspaceFile } from "../types/workspaceFiles";
import FileSidebar from "./FileSidebar";
import FileSidebarToggleButton from "./fileSidebar/FileSidebarToggleButton";
import { fitSidebarPointer } from "./fileSidebar/sidebarPointer";

function treeFile(path: string): WorkspaceTreeFile {
  return { path, name: path.split("/").at(-1) ?? path, language: "typescript" };
}

type SidebarTestState = WorkspaceSidebarState & { sidebarCollapsed: boolean };

const INITIAL_STATE: SidebarTestState = {
  sidebarCollapsed: false,
  activeFilePath: "index.html",
  files: [
    { path: "index.html", name: "index.html", language: "html" },
    treeFile("src/app.ts"),
    treeFile("src/lib/util.ts"),
  ],
  folders: ["src", "src/lib"],
  treeVersion: 0,
  collapsedFolders: [],
  sidebarScrollTop: 0,
  sidebarWidth: 260,
  lessonType: "html-css",
  previewFilePath: "",
};

// A small reactive stand-in for the workspace store: the sidebar re-renders on
// every update, as it does under the real provider.
const workspace = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  const store = { version: 0, state: {} as SidebarTestState };
  return {
    store,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getVersion: () => store.version,
    update: (patch: Partial<SidebarTestState>) => {
      store.state = { ...store.state, ...patch };
      store.version += 1;
      for (const listener of listeners) {
        listener();
      }
    },
  };
});

const actions = vi.hoisted(() => ({
  createFile: vi.fn<WorkspaceActions["createFile"]>(),
  createFolder: vi.fn<WorkspaceActions["createFolder"]>(),
  deleteFile: vi.fn<WorkspaceActions["deleteFile"]>(),
  deleteFolder: vi.fn<WorkspaceActions["deleteFolder"]>(),
  renameFile: vi.fn<WorkspaceActions["renameFile"]>(),
  renameFolder: vi.fn<WorkspaceActions["renameFolder"]>(),
  saveProject: vi.fn<WorkspaceActions["saveProject"]>(),
  setActiveFilePath: vi.fn<WorkspaceActions["setActiveFilePath"]>(),
  setCollapsedFolders: vi.fn<WorkspaceActions["setCollapsedFolders"]>(),
  setSidebarCollapsed: vi.fn<WorkspaceActions["setSidebarCollapsed"]>(),
  setSidebarScrollTop: vi.fn<WorkspaceActions["setSidebarScrollTop"]>(),
  getSidebarScrollTop: vi.fn<WorkspaceActions["getSidebarScrollTop"]>(),
  setSidebarWidth: vi.fn<WorkspaceActions["setSidebarWidth"]>(),
  setPreviewFilePath: vi.fn<WorkspaceActions["setPreviewFilePath"]>(),
  getProject: vi.fn<WorkspaceActions["getProject"]>(),
  getActiveFilePath: vi.fn<WorkspaceActions["getActiveFilePath"]>(),
  getFile: vi.fn<WorkspaceActions["getFile"]>(),
}));
const editorActions = vi.hoisted(() => ({
  pause: vi.fn<NextEditorActions["pause"]>(),
  handleWorkspaceEvent: vi.fn<NextEditorActions["handleWorkspaceEvent"]>(),
}));

vi.mock("../hooks/useWorkspace", async () => {
  const { useSyncExternalStore } = await import("react");
  return {
    useWorkspaceActions: () => actions as unknown as WorkspaceActions,
    useWorkspaceSidebarState: () => {
      useSyncExternalStore(workspace.subscribe, workspace.getVersion);
      return workspace.store.state;
    },
    useWorkspaceSidebarCollapsed: () =>
      useSyncExternalStore(workspace.subscribe, () => workspace.store.state.sidebarCollapsed),
    useWorkspaceSidebarWidth: () => 260,
  };
});
vi.mock("../hooks/useNextEditorContext", () => ({
  useNextEditorActions: () => editorActions as unknown as NextEditorActions,
}));
// A room is only joined where a test sets one.
const room = vi.hoisted(() => ({
  collaboration: null as { stopFollowing: (reason: string) => void } | null,
}));
vi.mock("../contexts/CollaborationContext", () => ({
  useOptionalCollaboration: () => room.collaboration,
}));
// Go to File's own tests live beside it; it needs the slides and whiteboard providers.
vi.mock("./quickOpen/QuickOpenButton", () => ({ default: () => null }));

beforeEach(() => {
  workspace.store.state = { ...INITIAL_STATE };
  // The name field checks a name against the project the store holds.
  actions.getProject.mockImplementation(() => {
    const { files, folders } = workspace.store.state;
    return {
      files: Object.fromEntries(
        files.map((file) => [file.path, createWorkspaceFile(file.path, "")]),
      ),
      folders,
    } as unknown as WorkspaceProject;
  });
  actions.setCollapsedFolders.mockImplementation((paths) =>
    workspace.update({ collapsedFolders: paths }),
  );
  actions.setActiveFilePath.mockImplementation((path) =>
    workspace.update({ activeFilePath: path }),
  );
  actions.getActiveFilePath.mockImplementation(() => workspace.store.state.activeFilePath);
  actions.setSidebarScrollTop.mockImplementation((scrollTop) =>
    workspace.update({ sidebarScrollTop: scrollTop }),
  );
  actions.getSidebarScrollTop.mockImplementation(() => workspace.store.state.sidebarScrollTop);
  actions.getFile.mockImplementation((path) =>
    workspace.store.state.files.some((file) => file.path === path)
      ? createWorkspaceFile(path, "")
      : null,
  );
  actions.createFile.mockImplementation((path) =>
    workspace.update({ files: [...workspace.store.state.files, treeFile(path)] }),
  );
  actions.renameFile.mockImplementation((currentPath, nextPath) =>
    workspace.update({
      files: workspace.store.state.files.map((file) =>
        file.path === currentPath ? treeFile(nextPath) : file,
      ),
    }),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  room.collaboration = null;
  for (const action of Object.values(actions)) {
    action.mockReset();
  }
  for (const action of Object.values(editorActions)) {
    action.mockReset();
  }
});

const row = (name: string) => screen.getByRole("button", { name });

describe("FileSidebar rows from the keyboard", () => {
  it("advertise their shortcuts", () => {
    render(<FileSidebar />);

    expect(row("app.ts")).toHaveAttribute("aria-keyshortcuts", "Shift+F10 F2 Delete");
    expect(row("lib")).toHaveAttribute("aria-keyshortcuts", "Shift+F10 F2 Delete");
  });

  it("open the name field on F2", () => {
    render(<FileSidebar />);

    fireEvent.keyDown(row("app.ts"), { key: "F2" });

    const field = screen.getByRole("textbox");
    expect(field).toHaveValue("app.ts");
    expect(field).toHaveFocus();
  });

  it("open the menu under the row on Shift+F10, with focus on its first item", () => {
    render(<FileSidebar />);
    const appRow = row("app.ts");
    appRow.focus();

    fireEvent.keyDown(appRow, { key: "F10", shiftKey: true });

    expect(screen.getByRole("group", { name: "File actions" })).toBeInTheDocument();
    expect(row("New File")).toHaveFocus();
    // The focused row is already the target; the keys do not open the file.
    expect(actions.setActiveFilePath).not.toHaveBeenCalled();
  });

  it("open a folder's menu on the Menu key", () => {
    render(<FileSidebar />);

    fireEvent.keyDown(row("lib"), { key: "ContextMenu" });

    expect(screen.getByRole("group", { name: "Folder actions" })).toBeInTheDocument();
  });

  it("get focus back when the menu closes on Escape", () => {
    render(<FileSidebar />);
    const appRow = row("app.ts");
    appRow.focus();
    fireEvent.keyDown(appRow, { key: "ContextMenu" });

    fireEvent.keyDown(row("New File"), { key: "Escape" });

    expect(screen.queryByRole("group", { name: "File actions" })).not.toBeInTheDocument();
    expect(appRow).toHaveFocus();
  });

  it("keep focus in the name field when Rename closes the menu", () => {
    render(<FileSidebar />);
    const appRow = row("app.ts");
    appRow.focus();
    fireEvent.keyDown(appRow, { key: "ContextMenu" });

    fireEvent.click(row("Rename"));

    expect(screen.getByRole("textbox")).toHaveFocus();
  });

  it("delete after a confirm on Delete, or Cmd+Backspace", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<FileSidebar />);

    fireEvent.keyDown(row("app.ts"), { key: "Delete" });
    expect(confirm).toHaveBeenLastCalledWith("Delete src/app.ts?");
    expect(actions.deleteFile).toHaveBeenCalledWith("src/app.ts");

    fireEvent.keyDown(row("lib"), { key: "Backspace", metaKey: true });
    expect(confirm).toHaveBeenLastCalledWith("Delete folder src/lib and its contents?");
    expect(actions.deleteFolder).toHaveBeenCalledWith("src/lib");

    // A plain Backspace is not a delete.
    fireEvent.keyDown(row("index.html"), { key: "Backspace" });
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it("refuse to delete the last file, as the menu does", () => {
    workspace.store.state = { ...INITIAL_STATE, files: [treeFile("main.ts")], folders: [] };
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<FileSidebar />);

    fireEvent.keyDown(row("main.ts"), { key: "Delete" });

    expect(confirm).not.toHaveBeenCalled();
    expect(actions.deleteFile).not.toHaveBeenCalled();
  });
});

describe("FileSidebar name field", () => {
  it("is named for the item it renames, and says how to save or cancel", () => {
    render(<FileSidebar />);

    fireEvent.keyDown(row("app.ts"), { key: "F2" });
    const fileField = screen.getByRole("textbox", { name: "File name for app.ts" });
    expect(fileField).toHaveAccessibleDescription("Press Enter to save or Escape to cancel");
    fireEvent.keyDown(fileField, { key: "Escape" });

    fireEvent.keyDown(row("lib"), { key: "F2" });
    expect(screen.getByRole("textbox", { name: "Folder name for lib" })).toHaveValue("lib");
  });

  it("is named for what it creates", () => {
    render(<FileSidebar />);

    fireEvent.click(row("Create file"));
    fireEvent.keyDown(screen.getByRole("textbox", { name: "New file name" }), { key: "Escape" });

    fireEvent.click(row("Create folder"));
    expect(screen.getByRole("textbox", { name: "New folder name" })).toHaveAccessibleDescription(
      "Press Enter to save or Escape to cancel",
    );
  });

  it("stays open and says why when the name is taken, until the name changes", () => {
    render(<FileSidebar />);
    fireEvent.click(row("Create file"));
    const field = screen.getByRole("textbox", { name: "New file name" });

    fireEvent.change(field, { target: { value: "index.html" } });
    fireEvent.keyDown(field, { key: "Enter" });

    expect(actions.createFile).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent('"index.html" already exists here.');
    expect(field).toHaveFocus();
    expect(field).toBeInvalid();
    expect(field).toHaveAccessibleDescription(
      '"index.html" already exists here. Press Enter to save or Escape to cancel',
    );

    fireEvent.change(field, { target: { value: "about.html" } });

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(field).toBeValid();
    expect(field).toHaveAccessibleDescription("Press Enter to save or Escape to cancel");
  });

  it("stays open on blur after refusing a rename the workspace cannot hold", () => {
    render(<FileSidebar />);
    fireEvent.keyDown(row("app.ts"), { key: "F2" });
    const field = screen.getByRole("textbox", { name: "File name for app.ts" });

    fireEvent.change(field, { target: { value: ".." } });
    act(() => field.blur());

    expect(actions.renameFile).not.toHaveBeenCalled();
    expect(field).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("That name can't be used here.");

    fireEvent.keyDown(field, { key: "Escape" });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("hands focus back to the row when Escape cancels a rename", () => {
    render(<FileSidebar />);
    fireEvent.keyDown(row("app.ts"), { key: "F2" });

    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" });

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(row("app.ts")).toHaveFocus();
  });

  it("moves focus to the renamed row when Enter commits", () => {
    render(<FileSidebar />);
    fireEvent.keyDown(row("app.ts"), { key: "F2" });
    const field = screen.getByRole("textbox");

    fireEvent.change(field, { target: { value: "main.ts" } });
    fireEvent.keyDown(field, { key: "Enter" });

    expect(actions.renameFile).toHaveBeenCalledWith("src/app.ts", "src/main.ts");
    expect(row("main.ts")).toHaveFocus();
  });

  it("moves focus to a new file's row, or back to Create file when cancelled", () => {
    render(<FileSidebar />);
    const createFile = row("Create file");
    createFile.focus();
    fireEvent.click(createFile);

    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" });
    expect(createFile).toHaveFocus();

    fireEvent.click(createFile);
    const field = screen.getByRole("textbox");
    fireEvent.change(field, { target: { value: "notes.md" } });
    fireEvent.keyDown(field, { key: "Enter" });

    expect(actions.createFile).toHaveBeenCalledWith("notes.md", expect.any(String));
    expect(row("notes.md")).toHaveFocus();
  });

  it("leaves Enter and Escape to an input method that is composing a name", () => {
    render(<FileSidebar />);
    fireEvent.click(row("Create file"));
    const field = screen.getByRole("textbox", { name: "New file name" });
    fireEvent.change(field, { target: { value: "ノート.md" } });

    // The key that picks or drops a candidate belongs to the input method.
    expect(fireEvent.keyDown(field, { key: "Enter", isComposing: true })).toBe(true);
    // Safari's key that ends a composition comes after compositionend.
    expect(fireEvent.keyDown(field, { key: "Enter", keyCode: 229 })).toBe(true);
    expect(fireEvent.keyDown(field, { key: "Escape", isComposing: true })).toBe(true);
    expect(actions.createFile).not.toHaveBeenCalled();
    expect(field).toBeInTheDocument();
    expect(field).toHaveValue("ノート.md");

    fireEvent.keyDown(field, { key: "Enter" });
    expect(actions.createFile).toHaveBeenCalledWith("ノート.md", expect.any(String));
  });

  it("ends a follow when it creates a file, which then opens, and not for a folder", () => {
    const stopFollowing = vi.fn<(reason: string) => void>();
    room.collaboration = { stopFollowing };
    render(<FileSidebar />);

    fireEvent.click(row("Create folder"));
    let field = screen.getByRole("textbox", { name: "New folder name" });
    fireEvent.change(field, { target: { value: "docs" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(actions.createFolder).toHaveBeenCalledWith("docs");
    expect(stopFollowing).not.toHaveBeenCalled();

    fireEvent.click(row("Create file"));
    field = screen.getByRole("textbox", { name: "New file name" });
    fireEvent.change(field, { target: { value: "notes.md" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(stopFollowing).toHaveBeenCalledExactlyOnceWith("local-file-navigation");
    expect(stopFollowing.mock.invocationCallOrder[0]).toBeLessThan(
      actions.createFile.mock.invocationCallOrder[0],
    );
  });

  it("leaves focus alone when a blur closes the field", () => {
    render(<FileSidebar />);
    const createFile = row("Create file");
    createFile.focus();
    fireEvent.click(createFile);

    const field = screen.getByRole("textbox");
    act(() => field.blur());

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(document.body).toHaveFocus();
  });
});

describe("FileSidebar landmark", () => {
  it("puts the collapse control immediately after Upload files", () => {
    render(<FileSidebar />);
    const sidebar = within(screen.getByRole("complementary", { name: "Files" }));
    const toggle = sidebar.getByRole("button", { name: "File explorer", pressed: true });
    expect(sidebar.getByRole("button", { name: "Upload files" }).nextElementSibling).toBe(toggle);
    expect(toggle).toHaveAccessibleDescription("Hide file explorer");
    fireEvent.click(toggle);
    expect(actions.setSidebarCollapsed).toHaveBeenCalledExactlyOnceWith(true);
  });

  it("moves focus with the explorer toggle across a full collapse and reopen", () => {
    vi.useFakeTimers();
    try {
      actions.setSidebarCollapsed.mockImplementation((sidebarCollapsed) =>
        workspace.update({ sidebarCollapsed }),
      );
      render(
        <>
          <FileSidebarToggleButton inHeader />
          <FileSidebar />
        </>,
      );
      const toggle = row("File explorer");
      toggle.focus();
      fireEvent.click(toggle);
      act(() => vi.advanceTimersByTime(300));
      expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
      const reopen = row("File explorer");
      expect(reopen).toHaveFocus();

      fireEvent.click(reopen);
      act(() => vi.advanceTimersToNextFrame());
      expect(row("File explorer")).toHaveFocus();
      expect(row("File explorer")).toHaveAttribute("aria-pressed", "true");
    } finally {
      vi.useRealTimers();
    }
  });

  it("is a complementary region named by its Files heading", () => {
    render(<FileSidebar />);

    const sidebar = screen.getByRole("complementary", { name: "Files" });
    expect(within(sidebar).getByRole("heading", { level: 2, name: "Files" })).toBeInTheDocument();
  });
});

describe("FileSidebar active file", () => {
  it("marks only the open file's row as current, and follows a click", () => {
    render(<FileSidebar />);

    expect(row("index.html")).toHaveAttribute("aria-current", "true");
    expect(row("app.ts")).not.toHaveAttribute("aria-current");
    expect(row("src")).not.toHaveAttribute("aria-current");

    fireEvent.click(row("app.ts"));

    expect(row("app.ts")).toHaveAttribute("aria-current", "true");
    expect(row("index.html")).not.toHaveAttribute("aria-current");
  });
});

describe("FileSidebar tree structure", () => {
  const itemOf = (element: HTMLElement) => element.closest("li")!;

  it("replays a point on the same filename when its row moves and the name is truncated", () => {
    render(<FileSidebar />);
    const name = screen.getByText("util.ts");
    const rect = vi.spyOn(name, "getBoundingClientRect");
    rect.mockReturnValue(new DOMRect(96, 300, 50, 20));
    const recorded = createCursorPositionFromClientPoint({
      clientX: 121,
      clientY: 310,
      visible: true,
      eventTarget: name,
    });
    expect(name).toHaveAttribute("data-studio-aim");
    expect(row("util.ts")).toHaveAttribute("data-studio-target", "file:src/lib/util.ts");
    rect.mockReturnValue(new DOMRect(96, 124, 32, 20));
    expect(resolveCursorViewportPosition(recorded)).toEqual({ x: 112, y: 134 });
  });

  it("nests each folder's entries in a list inside the folder's item", () => {
    render(<FileSidebar />);

    const files = screen.getByRole("list", { name: "Files" });
    expect(Array.from(files.children, (child) => child.tagName)).toEqual(["LI", "LI"]);
    expect(within(files).getAllByRole("listitem")).toHaveLength(5);

    const src = itemOf(row("src"));
    expect(within(src).getAllByRole("list")).toHaveLength(2);
    expect(src).toContainElement(row("app.ts"));
    expect(itemOf(row("lib"))).toContainElement(row("util.ts"));
    expect(itemOf(row("lib"))).not.toContainElement(row("app.ts"));
    expect(src).not.toContainElement(row("index.html"));
  });

  it("drops a collapsed folder's list, and lists a new entry inside its folder", () => {
    render(<FileSidebar />);

    fireEvent.click(row("lib"));
    expect(row("lib")).toHaveAttribute("aria-expanded", "false");
    expect(within(itemOf(row("lib"))).queryByRole("list")).not.toBeInTheDocument();

    fireEvent.keyDown(row("lib"), { key: "ContextMenu" });
    fireEvent.click(row("New File"));

    const field = screen.getByRole("textbox");
    expect(itemOf(row("lib"))).toContainElement(field);
    expect(field.closest("li")?.parentElement?.closest("li")).toBe(itemOf(row("lib")));
  });
});

describe("FileSidebar opening a file", () => {
  const calls = () =>
    [
      ...editorActions.pause.mock.invocationCallOrder.map((order) => ({ order, call: "pause" })),
      ...actions.setActiveFilePath.mock.invocationCallOrder.map((order) => ({
        order,
        call: "setActiveFilePath",
      })),
      ...editorActions.handleWorkspaceEvent.mock.invocationCallOrder.map((order) => ({
        order,
        call: "handleWorkspaceEvent",
      })),
    ]
      .sort((left, right) => left.order - right.order)
      .map(({ call }) => call);

  it("pauses a playing lesson before it switches, then records the switch", () => {
    render(<FileSidebar />);

    fireEvent.click(row("app.ts"));

    expect(calls()).toEqual(["pause", "setActiveFilePath", "handleWorkspaceEvent"]);
    expect(actions.setActiveFilePath).toHaveBeenCalledWith("src/app.ts");
  });

  it("leaves the open file's row alone: no pause and no workspace event", () => {
    render(<FileSidebar />);

    fireEvent.click(row("index.html"));

    expect(calls()).toEqual([]);
  });

  it("opens a right-clicked file before showing its menu", () => {
    render(<FileSidebar />);

    fireEvent.contextMenu(row("app.ts"));

    expect(calls()).toEqual(["pause", "setActiveFilePath", "handleWorkspaceEvent"]);
    expect(screen.getByRole("group", { name: "File actions" })).toBeInTheDocument();
  });
});

// A lesson hands the workspace to the viewer when it pauses, and remembers the project
// it handed over to tell the viewer's own changes from the lesson's. A change that
// reached the store first would be taken for the lesson's and never kept.
describe("FileSidebar changing the project while a lesson plays", () => {
  const callOrder = (named: Record<string, { mock: { invocationCallOrder: number[] } }>) =>
    Object.entries(named)
      .flatMap(([call, fn]) => fn.mock.invocationCallOrder.map((order) => ({ order, call })))
      .sort((left, right) => left.order - right.order)
      .map(({ call }) => call);

  const commitName = (name: string) => {
    const field = screen.getByRole("textbox");
    fireEvent.change(field, { target: { value: name } });
    fireEvent.keyDown(field, { key: "Enter" });
  };

  it("pauses before it creates a file or a folder", () => {
    render(<FileSidebar />);

    fireEvent.click(row("Create file"));
    commitName("notes.md");
    fireEvent.click(row("Create folder"));
    commitName("docs");

    expect(
      callOrder({
        pause: editorActions.pause,
        createFile: actions.createFile,
        createFolder: actions.createFolder,
      }),
    ).toEqual(["pause", "createFile", "pause", "createFolder"]);
  });

  it("pauses before a rename, and not for a name left as it was", () => {
    render(<FileSidebar />);

    fireEvent.keyDown(row("app.ts"), { key: "F2" });
    commitName("app.ts");
    expect(editorActions.pause).not.toHaveBeenCalled();

    fireEvent.keyDown(row("app.ts"), { key: "F2" });
    commitName("main.ts");
    fireEvent.keyDown(row("lib"), { key: "F2" });
    commitName("core");

    expect(
      callOrder({
        pause: editorActions.pause,
        renameFile: actions.renameFile,
        renameFolder: actions.renameFolder,
      }),
    ).toEqual(["pause", "renameFile", "pause", "renameFolder"]);
  });

  it("pauses before a confirmed delete, and not for a cancelled one", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<FileSidebar />);

    fireEvent.keyDown(row("app.ts"), { key: "Delete" });
    expect(editorActions.pause).not.toHaveBeenCalled();
    expect(actions.deleteFile).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    fireEvent.keyDown(row("app.ts"), { key: "Delete" });
    fireEvent.keyDown(row("lib"), { key: "Delete" });

    expect(
      callOrder({
        pause: editorActions.pause,
        deleteFile: actions.deleteFile,
        deleteFolder: actions.deleteFolder,
      }),
    ).toEqual(["pause", "deleteFile", "pause", "deleteFolder"]);
  });
});

describe("FileSidebar scroll position", () => {
  // jsdom has no layout: give the scroll container a 153px scroll range and a
  // scrollTop the browser clamps into it, and run animation frames by hand.
  const MAX_SCROLL_TOP = 153;
  let frames: FrameRequestCallback[] = [];

  const renderScrollableSidebar = () => {
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      frames.push(callback);
      return frames.length;
    });
    render(<FileSidebar />);
    const container = screen.getByRole("list", { name: "Files" }).parentElement!;
    let scrollTop = 0;
    Object.defineProperties(container, {
      scrollHeight: { configurable: true, get: () => 300 + MAX_SCROLL_TOP },
      clientHeight: { configurable: true, get: () => 300 },
      scrollTop: {
        configurable: true,
        get: () => scrollTop,
        set: (value: number) => {
          scrollTop = Math.min(Math.max(0, value), MAX_SCROLL_TOP);
        },
      },
    });
    return container;
  };
  // The browser fires a scroll whenever the position moves, the clamp included.
  const scrollTo = (container: HTMLElement, scrollTop: number) => {
    container.scrollTop = scrollTop;
    fireEvent.scroll(container);
  };
  const runFrame = () =>
    act(() => {
      for (const callback of frames.splice(0)) {
        callback(performance.now());
      }
    });

  beforeEach(() => {
    frames = [];
  });

  it("reveals a replayed file without pausing playback or swallowing a later manual scroll", () => {
    const container = renderScrollableSidebar();
    vi.spyOn(container, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 80, 200, 300));
    const point = { x: 100, y: 420 };
    const cursor = {
      ...point,
      visible: true,
      target: { id: "file-sidebar", ...point, rect: { left: 0, top: 0, width: 200, height: 800 } },
    };
    const shown = fitSidebarPointer(point, cursor);
    expect(shown).toEqual({ x: 100, y: 356 });
    expect(container.scrollTop).toBe(64);
    expect(fitSidebarPointer(point, cursor)).toEqual(shown);
    // A new label target already carries the scroll in its live position.
    cursor.target.id = "label:file:index.html";
    expect(fitSidebarPointer(shown, cursor)).toEqual(shown);
    fireEvent.scroll(container);
    runFrame();
    expect(actions.setSidebarScrollTop).not.toHaveBeenCalled();
    scrollTo(container, 55);
    runFrame();
    expect(actions.setSidebarScrollTop).toHaveBeenLastCalledWith(55);
  });

  it("does not draw a file click over the code when the viewer collapsed the tree", () => {
    workspace.update({ sidebarCollapsed: true });
    render(<FileSidebar />);
    const point = { x: 50, y: 90 };
    for (const id of ["file-sidebar", "label:file:index.html", "file-sidebar-new-file"]) {
      expect(
        fitSidebarPointer(point, {
          ...point,
          visible: true,
          target: { ...point, id, rect: { top: 0, left: 0, width: 200, height: 500 } },
        }),
      ).toBeNull();
    }
  });

  it("leaves the store alone when the browser clamps a replayed position it cannot reach", () => {
    const container = renderScrollableSidebar();

    // The replay stores 201; the layout effect scrolls there and the browser
    // clamps to 153, firing a scroll for it.
    act(() => workspace.update({ sidebarScrollTop: 201 }));
    expect(container.scrollTop).toBe(MAX_SCROLL_TOP);
    fireEvent.scroll(container);
    runFrame();

    expect(actions.setSidebarScrollTop).not.toHaveBeenCalled();
    expect(workspace.store.state.sidebarScrollTop).toBe(201);
  });

  it("still stores a real scroll up from the bottom, and a scroll down to it", () => {
    const container = renderScrollableSidebar();
    act(() => workspace.update({ sidebarScrollTop: 201 }));
    fireEvent.scroll(container);
    runFrame();

    scrollTo(container, 100);
    runFrame();
    expect(actions.setSidebarScrollTop).toHaveBeenLastCalledWith(100);

    scrollTo(container, MAX_SCROLL_TOP);
    runFrame();
    expect(actions.setSidebarScrollTop).toHaveBeenLastCalledWith(MAX_SCROLL_TOP);
    expect(container.scrollTop).toBe(MAX_SCROLL_TOP);
  });

  it("stores nothing stale when a scroll up comes back to the bottom inside one frame", () => {
    const container = renderScrollableSidebar();
    act(() => workspace.update({ sidebarScrollTop: 201 }));
    fireEvent.scroll(container);
    runFrame();

    scrollTo(container, 100);
    scrollTo(container, MAX_SCROLL_TOP);
    runFrame();

    expect(actions.setSidebarScrollTop).not.toHaveBeenCalled();
    expect(container.scrollTop).toBe(MAX_SCROLL_TOP);
  });
});
