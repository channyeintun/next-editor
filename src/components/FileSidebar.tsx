import { type UIEvent, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { FilePlusCorner, FolderPlus, Upload } from "lucide-react";
import {
  getParentWorkspacePath,
  getWorkspaceBaseName,
  joinWorkspacePath,
} from "../types/workspacePaths";
import {
  useWorkspaceActions,
  useWorkspaceSidebarCollapsed,
  useWorkspaceSidebarState,
  useWorkspaceSidebarWidth,
} from "../hooks/useWorkspace";
import { useCollapseTransition } from "../hooks/useCollapseTransition";
import {
  useLeaveFollowOnLocalFileSwitch,
  useOpenWorkspaceFile,
} from "../hooks/useOpenWorkspaceFile";
import { useNextEditorActions } from "../hooks/useNextEditorContext";
import { isImeComposingKey } from "../utils/keyboardPlatform";
import {
  STUDIO_TARGET_AIM_ATTRIBUTE,
  STUDIO_TARGET_ATTRIBUTE,
  studioTargetIdForFile,
} from "../studio/targets";
import FileSidebarToggleButton from "./fileSidebar/FileSidebarToggleButton";
import { SIDEBAR_ICON_BUTTON_CLASS } from "./fileSidebar/sidebarButtonClasses";
import FileContextMenu from "./fileSidebar/FileContextMenu";
import HoverRing from "./hoverRing/HoverRing";
import QuickOpenButton from "./quickOpen/QuickOpenButton";
import SidebarResizeHandle from "./fileSidebar/SidebarResizeHandle";
import { consumeSidebarPointerScroll } from "./fileSidebar/sidebarPointer";
import { useWorkspaceFileImport } from "./fileSidebar/useWorkspaceFileImport";
import { FolderIcon, getFileIcon } from "./fileSidebar/fileIcons";
import {
  buildWorkspaceTree,
  deletesEveryFile,
  getDefaultFileContent,
  getEditableSelectionEnd,
  getInlineNameError,
  getSidebarTreePaddingLeft,
  removeFolderFromCollapsedState,
  type SidebarContextMenuState,
  type SidebarEditState,
  type SidebarEntryKind,
  type WorkspaceTreeNode,
} from "./fileSidebar/sidebarModel";

function FileSidebarPanel() {
  const [draftName, setDraftName] = useState("");
  const [editState, setEditState] = useState<SidebarEditState>(null);
  const [contextMenu, setContextMenu] = useState<SidebarContextMenuState | null>(null);
  // Why the name field refused its name, shown under it until the name changes.
  const [inlineError, setInlineError] = useState<string | null>(null);
  const editInputRef = useRef<HTMLInputElement | null>(null);
  const inlineHintId = useId();
  const inlineErrorId = useId();
  const titleId = useId();
  // The row the context menu was opened from, to take focus back when the menu
  // closes without moving it anywhere else.
  const contextMenuOpenerRef = useRef<HTMLElement | null>(null);
  // Enter and Escape unmount the focused name field. They set where focus goes
  // next: the row for the committed (or kept) path, else whatever opened the
  // field. A blur that closes the field leaves focus where the user put it.
  const inlineEditOpenerRef = useRef<HTMLElement | null>(null);
  const inlineEditFocusReturnRef = useRef<{ path: string | null } | null>(null);
  const sidebarScrollContainerRef = useRef<HTMLDivElement | null>(null);
  const sidebarScrollAnimationFrameRef = useRef<number | null>(null);
  const pendingSidebarScrollTopRef = useRef(0);
  const {
    uploadInputRef,
    handleUploadInputChange,
    openFilePicker,
    isFileDragOver,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  } = useWorkspaceFileImport();
  const {
    createFile,
    createFolder,
    deleteFile,
    deleteFolder,
    getProject,
    getSidebarScrollTop,
    renameFile,
    renameFolder,
    saveProject,
    setCollapsedFolders,
    setSidebarScrollTop,
    setSidebarWidth,
    setPreviewFilePath,
  } = useWorkspaceActions();
  const openFile = useOpenWorkspaceFile();
  const leaveFollow = useLeaveFollowOnLocalFileSwitch();
  const { pause } = useNextEditorActions();
  const {
    activeFilePath,
    collapsedFolders: collapsedFolderPaths,
    files,
    folders,
    lessonType,
    previewFilePath,
    sidebarScrollTop,
    sidebarWidth,
    treeVersion,
  } = useWorkspaceSidebarState();
  const collapsedFolders = new Set(collapsedFolderPaths);
  const tree = useMemo(
    () => buildWorkspaceTree(files, folders, activeFilePath),
    [activeFilePath, files, folders, treeVersion],
  );
  const contextMenuFile =
    contextMenu && contextMenu.kind === "file"
      ? (files.find((file) => file.path === contextMenu.path) ?? null)
      : null;
  const isDeleteRefused = contextMenu !== null && deletesEveryFile(files, contextMenu.path);
  const canOpenContextFileInPreview =
    lessonType !== "react" && contextMenuFile?.language === "html";
  const isContextFileInPreview = contextMenu?.path === previewFilePath;

  useEffect(() => {
    if (!editState || !editInputRef.current) {
      return;
    }

    const input = editInputRef.current;
    input.focus();
    const selectionEnd = getEditableSelectionEnd(input.value, editState.kind);
    input.setSelectionRange(0, selectionEnd);
  }, [editState]);

  // Declared after the effect above on purpose: Rename, New File and New Folder
  // close the menu and open the name field in one commit, so the field has
  // focus by now and keeps it. Every other way out of the menu (Escape, a copy,
  // Open in Preview, a cancelled delete) unmounts the focused item and leaves
  // focus on the body, so it goes back to the row.
  useEffect(() => {
    if (contextMenu) {
      return;
    }

    const opener = contextMenuOpenerRef.current;
    contextMenuOpenerRef.current = null;
    const active = document.activeElement;
    if (opener?.isConnected && (!active || active === document.body)) {
      opener.focus({ preventScroll: true });
    }
  }, [contextMenu]);

  useEffect(() => {
    if (editState) {
      return;
    }

    const focusReturn = inlineEditFocusReturnRef.current;
    const opener = inlineEditOpenerRef.current;
    inlineEditFocusReturnRef.current = null;
    inlineEditOpenerRef.current = null;
    const active = document.activeElement;
    // Never take focus from something that has it, such as Monaco mounting.
    if (!focusReturn || (active && active !== document.body)) {
      return;
    }

    // Looked up afresh: a rename or create re-creates the row.
    const rows =
      sidebarScrollContainerRef.current?.querySelectorAll<HTMLElement>("[data-sidebar-path]");
    const row = focusReturn.path
      ? Array.from(rows ?? []).find(
          (candidate) => candidate.dataset.sidebarPath === focusReturn.path,
        )
      : undefined;
    const target = row ?? (opener?.isConnected ? opener : null);
    target?.focus({ preventScroll: true });
  }, [editState]);

  useLayoutEffect(() => {
    const container = sidebarScrollContainerRef.current;
    if (!container) {
      return;
    }

    pendingSidebarScrollTopRef.current = sidebarScrollTop;

    if (Math.abs(container.scrollTop - sidebarScrollTop) > 1) {
      container.scrollTop = sidebarScrollTop;
    }
  }, [sidebarScrollTop]);

  useEffect(() => {
    return () => {
      if (sidebarScrollAnimationFrameRef.current !== null) {
        window.cancelAnimationFrame(sidebarScrollAnimationFrameRef.current);
      }
    };
  }, []);

  const commitCollapsedFolders = (next: Set<string>) => {
    const nextPaths = Array.from(next).sort((left, right) => left.localeCompare(right));

    if (
      nextPaths.length === collapsedFolderPaths.length &&
      nextPaths.every((path, index) => path === collapsedFolderPaths[index])
    ) {
      return;
    }

    setCollapsedFolders(nextPaths);
  };

  const clearInlineEdit = () => {
    setEditState(null);
    setDraftName("");
    setInlineError(null);
  };

  // Prefers the row a menu was opened from over the menu item about to unmount.
  const rememberInlineEditOpener = () => {
    const active = document.activeElement;
    inlineEditOpenerRef.current =
      contextMenuOpenerRef.current ??
      (active instanceof HTMLElement && active !== document.body ? active : null);
  };

  const openCreateInput = (kind: SidebarEntryKind, parentPath: string) => {
    rememberInlineEditOpener();
    setContextMenu(null);
    commitCollapsedFolders(removeFolderFromCollapsedState(collapsedFolders, parentPath));
    setEditState({
      mode: "create",
      kind,
      parentPath,
    });
    setDraftName("");
    setInlineError(null);
  };

  const handleCreateFile = () => {
    openCreateInput("file", "");
  };

  const handleCreateFolder = () => {
    openCreateInput("folder", "");
  };

  const openUploadDialog = (parentPath: string) => {
    setContextMenu(null);
    openFilePicker(parentPath);
  };

  const startRenameEntry = (kind: SidebarEntryKind, path: string) => {
    rememberInlineEditOpener();
    setContextMenu(null);
    setEditState({
      mode: "rename",
      kind,
      path,
      parentPath: getParentWorkspacePath(path),
    });
    setDraftName(getWorkspaceBaseName(path));
    setInlineError(null);
  };

  /**
   * Creates or renames the entry the name field is for and closes the field.
   * Returns the path whose row should take focus afterwards: the new path, or
   * the unchanged one when an empty name cancels a rename; null otherwise. A
   * name the workspace would refuse keeps the field open and says why.
   */
  const commitInlineEdit = (): string | null => {
    if (!editState) {
      return null;
    }

    const normalizedName = draftName.trim();
    if (!normalizedName) {
      clearInlineEdit();
      return editState.mode === "rename" ? editState.path : null;
    }

    const nextPath = joinWorkspacePath(editState.parentPath, normalizedName);
    const nameError = getInlineNameError(getProject(), nextPath, {
      kind: editState.kind,
      currentPath: editState.mode === "rename" ? editState.path : undefined,
    });

    if (nameError) {
      setInlineError(nameError);
      return null;
    }

    // Each change to the project pauses a playing lesson first, as useOpenWorkspaceFile
    // does: the pause remembers the project it hands the viewer, so the change differs
    // from it and is kept as the viewer's own.
    if (editState.mode === "create") {
      pause();
      if (editState.kind === "file") {
        // The new file opens, so a followed member's next update must not switch away from it.
        leaveFollow();
        createFile(nextPath, getDefaultFileContent(nextPath));
      } else {
        createFolder(nextPath);
      }

      clearInlineEdit();
      return nextPath;
    }

    if (nextPath !== editState.path) {
      pause();
      if (editState.kind === "file") {
        renameFile(editState.path, nextPath);
      } else {
        renameFolder(editState.path, nextPath);
      }
    }

    clearInlineEdit();
    return nextPath;
  };

  const handleDeleteEntry = (kind: SidebarEntryKind, path: string) => {
    setContextMenu(null);

    const confirmed = window.confirm(
      kind === "folder" ? `Delete folder ${path} and its contents?` : `Delete ${path}?`,
    );

    if (!confirmed) {
      return;
    }

    // Before the change, as in commitInlineEdit, so the lesson keeps it as the viewer's.
    pause();
    if (kind === "folder") {
      deleteFolder(path);
      return;
    }

    deleteFile(path);
  };

  const handleOpenFileInPreview = (path: string) => {
    setPreviewFilePath(path);
    void saveProject();
    setContextMenu(null);
  };

  const handleDraftKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    // The Enter or Escape that picks or drops a candidate belongs to an input method.
    if (isImeComposingKey(event.nativeEvent)) {
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      inlineEditFocusReturnRef.current = { path: commitInlineEdit() };
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      inlineEditFocusReturnRef.current = {
        path: editState?.mode === "rename" ? editState.path : null,
      };
      clearInlineEdit();
    }
  };

  const handleSidebarScroll = (event: UIEvent<HTMLDivElement>) => {
    const { currentTarget } = event;
    if (consumeSidebarPointerScroll(currentTarget, currentTarget.scrollTop)) return;
    pendingSidebarScrollTopRef.current = currentTarget.scrollTop;

    if (sidebarScrollAnimationFrameRef.current !== null) {
      return;
    }

    sidebarScrollAnimationFrameRef.current = window.requestAnimationFrame(() => {
      sidebarScrollAnimationFrameRef.current = null;
      const scrollTop = pendingSidebarScrollTopRef.current;
      const container = sidebarScrollContainerRef.current;
      // A replay can store a position this sidebar is too short to reach: the
      // browser clamps it and fires a scroll. Writing the clamped value back
      // is a workspace change after the replay's own, which pauses the lesson,
      // so sitting at the bottom while the store holds a deeper position
      // writes nothing. Checked per frame, not per event, so a scroll up and
      // back down inside one frame cannot leave a stale position behind.
      if (container) {
        const maxScrollTop = container.scrollHeight - container.clientHeight;
        if (getSidebarScrollTop() > maxScrollTop + 1 && scrollTop >= maxScrollTop - 1) {
          return;
        }
      }
      setSidebarScrollTop(scrollTop);
    });
  };

  const handleRowContextMenu = (
    event: React.MouseEvent<HTMLElement>,
    kind: SidebarEntryKind,
    path: string,
  ) => {
    event.preventDefault();

    if (kind === "file") {
      openFile(path);
    }

    contextMenuOpenerRef.current = event.currentTarget;
    setContextMenu({
      x: event.clientX,
      y: event.clientY,
      kind,
      path,
      parentPath: getParentWorkspacePath(path),
    });
  };

  /**
   * The row's keyboard route to everything its context menu offers, since
   * macOS keyboards have no Menu key and Chrome and Safari there never turn
   * Shift+F10 into a contextmenu event. Shift+F10 or the Menu key opens the
   * menu under the row, F2 renames, and Delete (Cmd+Backspace on a Mac
   * keyboard, as in Finder) deletes after the same confirm as the menu. Unlike
   * a right-click, no key here opens a file: the focused row is the target.
   */
  const handleRowKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    kind: SidebarEntryKind,
    path: string,
  ) => {
    if (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey)) {
      event.preventDefault();
      const rect = event.currentTarget.getBoundingClientRect();
      contextMenuOpenerRef.current = event.currentTarget;
      setContextMenu({
        x: rect.left + 16,
        y: rect.bottom,
        kind,
        path,
        parentPath: getParentWorkspacePath(path),
      });
      return;
    }

    if (event.key === "F2") {
      event.preventDefault();
      startRenameEntry(kind, path);
      return;
    }

    if (event.key === "Delete" || (event.key === "Backspace" && event.metaKey)) {
      // The menu disables this delete; the key does nothing either.
      if (deletesEveryFile(files, path)) {
        return;
      }

      event.preventDefault();
      handleDeleteEntry(kind, path);
    }
  };

  const toggleFolder = (path: string) => {
    const next = new Set(collapsedFolders);

    if (next.has(path)) {
      next.delete(path);
    } else {
      next.add(path);
    }

    commitCollapsedFolders(next);
  };

  const renderInlineInput = (kind: "file" | "folder", depth: number) => {
    const icon =
      kind === "folder" ? (
        <FolderPlus size={14} className="text-slate-400" />
      ) : (
        <FilePlusCorner size={14} className="text-slate-400" />
      );
    // The placeholder is the only visible label, and a rename never shows it, so
    // the field is named for its action and, when renaming, for its item.
    const kindLabel = kind === "folder" ? "Folder" : "File";
    const inputLabel =
      editState?.mode === "rename"
        ? `${kindLabel} name for ${getWorkspaceBaseName(editState.path)}`
        : `New ${kindLabel.toLowerCase()} name`;

    return (
      <div className="px-1.5">
        <div
          className={`flex items-center gap-2 rounded-md border bg-slate-900 px-2 py-1.5 transition-colors ${
            inlineError ? "border-rose-400" : "border-slate-700 focus-within:border-slate-500"
          }`}
          style={{ paddingLeft: getSidebarTreePaddingLeft(depth) }}
        >
          <span className="flex size-4 shrink-0 items-center justify-center" aria-hidden="true">
            {icon}
          </span>
          <input
            ref={editInputRef}
            value={draftName}
            onChange={(event) => {
              setDraftName(event.target.value);
              setInlineError(null);
            }}
            onKeyDown={handleDraftKeyDown}
            onBlur={() => {
              // A refused name keeps the field open, and its alert says why.
              // Also drops a focus return left by an Enter the field refused.
              inlineEditFocusReturnRef.current = null;
              commitInlineEdit();
            }}
            placeholder={kind === "folder" ? "Folder name" : "File name"}
            aria-label={inputLabel}
            aria-invalid={inlineError ? true : undefined}
            aria-describedby={inlineError ? `${inlineErrorId} ${inlineHintId}` : inlineHintId}
            className="min-w-0 flex-1 bg-transparent text-[13px] leading-5 text-slate-100 outline-none placeholder:text-slate-400"
          />
        </div>
        {inlineError ? (
          <p
            id={inlineErrorId}
            role="alert"
            className="px-2 pt-1 text-xs wrap-break-word text-rose-300"
            style={{ paddingLeft: getSidebarTreePaddingLeft(depth) }}
          >
            {inlineError}
          </p>
        ) : null}
        <span id={inlineHintId} className="sr-only">
          Press Enter to save or Escape to cancel
        </span>
      </div>
    );
  };

  const renderNode = (node: WorkspaceTreeNode, depth: number): React.ReactNode => {
    // A row stretches to the sidebar width. Its name only changes width when
    // truncated, so aim at the name itself when the pointer is over its text.
    const targetId =
      node.kind === "folder" ? `folder:${node.path}` : studioTargetIdForFile(node.path);
    const name = (
      <span
        className="truncate font-medium"
        data-cursor-replay-target={`label:${targetId}`}
        data-cursor-replay-scale="content"
        {...{ [STUDIO_TARGET_AIM_ATTRIBUTE]: node.kind === "file" ? "" : undefined }}
      >
        {node.name}
      </span>
    );
    if (node.kind === "folder") {
      const isEditing = editState?.mode === "rename" && editState.path === node.path;
      const isCollapsed = collapsedFolders.has(node.path);
      const isExpanded = !isCollapsed;
      const isCreatingInside = editState?.mode === "create" && editState.parentPath === node.path;
      const showsChildren = isExpanded && node.children.length > 0;

      // Each folder is a list item holding a nested list of what it contains,
      // so membership and depth are exposed, not only shown by indentation.
      return (
        <li key={node.path} className="space-y-0.5">
          {isEditing ? (
            renderInlineInput("folder", depth)
          ) : (
            <div className="px-1.5">
              <button
                type="button"
                onClick={() => toggleFolder(node.path)}
                onContextMenu={(event) => handleRowContextMenu(event, "folder", node.path)}
                onKeyDown={(event) => handleRowKeyDown(event, "folder", node.path)}
                data-sidebar-path={node.path}
                data-cursor-replay-target={targetId}
                data-cursor-replay-scale="content"
                aria-keyshortcuts="Shift+F10 F2 Delete"
                className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] leading-5 transition-colors hover:bg-slate-900 ${
                  node.hasActiveFile ? "text-slate-200" : "text-slate-300"
                }`}
                style={{ paddingLeft: getSidebarTreePaddingLeft(depth) }}
                aria-expanded={isExpanded}
              >
                <span className="flex size-4 shrink-0 items-center justify-center">
                  <FolderIcon open={isExpanded || node.hasActiveFile} />
                </span>
                {name}
              </button>
            </div>
          )}

          {showsChildren || isCreatingInside ? (
            <ul role="list" className="space-y-0.5">
              {isCreatingInside ? <li>{renderInlineInput(editState.kind, depth + 1)}</li> : null}
              {showsChildren ? node.children.map((child) => renderNode(child, depth + 1)) : null}
            </ul>
          ) : null}
        </li>
      );
    }

    const isEditing = editState?.mode === "rename" && editState.path === node.path;
    const isActive = activeFilePath === node.path;

    if (isEditing) {
      return <li key={node.path}>{renderInlineInput("file", depth)}</li>;
    }

    return (
      <li key={node.path} className="px-1.5">
        <button
          type="button"
          {...{ [STUDIO_TARGET_ATTRIBUTE]: targetId }}
          data-cursor-replay-target={targetId}
          data-cursor-replay-scale="content"
          onClick={() => openFile(node.path)}
          onContextMenu={(event) => handleRowContextMenu(event, "file", node.path)}
          onKeyDown={(event) => handleRowKeyDown(event, "file", node.path)}
          data-sidebar-path={node.path}
          aria-keyshortcuts="Shift+F10 F2 Delete"
          // The file open in the editor: announced as current, and marked by a
          // sky-400 bar, since its background alone is 1.26:1 against the panel.
          aria-current={isActive ? "true" : undefined}
          className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] leading-5 transition-colors ${
            isActive
              ? "bg-slate-800 text-white shadow-[inset_2px_0_0_#00bcff]"
              : "text-slate-300 hover:bg-slate-900 hover:text-white"
          }`}
          style={{ paddingLeft: getSidebarTreePaddingLeft(depth) }}
        >
          <span className="flex size-4 shrink-0 items-center justify-center">
            {getFileIcon(node.file)}
          </span>
          {name}
        </button>
      </li>
    );
  };

  return (
    <aside
      aria-labelledby={titleId}
      className="relative flex h-full shrink-0 flex-col bg-[#11141c] text-slate-100"
      style={{ width: sidebarWidth }}
      data-cursor-replay-target="file-sidebar"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="@container border-b border-slate-800 px-3 py-2">
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1.5">
            <h2
              id={titleId}
              className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-300 @max-[13rem]:sr-only"
            >
              Files
            </h2>
            <QuickOpenButton />
          </div>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={handleCreateFile}
              className={SIDEBAR_ICON_BUTTON_CLASS}
              aria-label="Create file"
              data-cursor-replay-target="file-sidebar-new-file"
              title="Create file"
            >
              <FilePlusCorner size={16} aria-hidden="true" />
              <HoverRing />
            </button>
            <button
              type="button"
              onClick={handleCreateFolder}
              className={SIDEBAR_ICON_BUTTON_CLASS}
              aria-label="Create folder"
              data-cursor-replay-target="file-sidebar-new-folder"
              title="Create folder"
            >
              <FolderPlus size={16} aria-hidden="true" />
              <HoverRing />
            </button>
            <button
              type="button"
              onClick={() => openUploadDialog("")}
              className={SIDEBAR_ICON_BUTTON_CLASS}
              aria-label="Upload files"
              data-cursor-replay-target="file-sidebar-upload"
              title="Upload local files (images, video, assets)"
            >
              <Upload size={16} aria-hidden="true" />
              <HoverRing />
            </button>
            <FileSidebarToggleButton />
          </div>
        </div>
      </div>
      <input
        ref={uploadInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={handleUploadInputChange}
      />
      {isFileDragOver ? (
        // z-110 keeps this above the app-wide drag overlay (z-105) so the
        // sidebar shows the correct "add as asset" hint while dragging.
        <div className="pointer-events-none absolute inset-0 z-110 flex items-center justify-center bg-[#11141c]/80 px-4">
          <div className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-sky-400/70 bg-[#11141c] px-6 py-5 text-center">
            <Upload size={22} aria-hidden="true" className="text-sky-300" />
            <p className="text-xs font-medium text-slate-200">Drop files to add to the workspace</p>
          </div>
        </div>
      ) : null}

      <div
        ref={sidebarScrollContainerRef}
        data-sidebar-scroll-top={sidebarScrollTop}
        onScroll={handleSidebarScroll}
        className="relative min-h-0 flex-1 overflow-y-auto px-1.5 py-2"
      >
        {/* role="list" stays: Safari drops list semantics under list-style: none. */}
        <ul role="list" aria-label="Files" className="space-y-0.5">
          {editState?.mode === "create" && editState.parentPath === "" ? (
            <li>{renderInlineInput(editState.kind, 0)}</li>
          ) : null}
          {tree.map((node) => renderNode(node, 0))}
        </ul>

        <FileContextMenu
          menu={contextMenu}
          scrollContainerRef={sidebarScrollContainerRef}
          canOpenInPreview={canOpenContextFileInPreview}
          isInPreview={isContextFileInPreview}
          isDeleteRefused={isDeleteRefused}
          onDismiss={() => setContextMenu(null)}
          onCreate={openCreateInput}
          onUpload={openUploadDialog}
          onOpenInPreview={handleOpenFileInPreview}
          onRename={startRenameEntry}
          onDelete={handleDeleteEntry}
        />
      </div>
      <SidebarResizeHandle width={sidebarWidth} onWidthChange={setSidebarWidth} />
    </aside>
  );
}

function FileSidebar() {
  const isCollapsed = useWorkspaceSidebarCollapsed();
  const sidebarWidth = useWorkspaceSidebarWidth();
  const { isMounted, isExpanded, isAnimating } = useCollapseTransition(isCollapsed);

  // Clip only while sliding (or fully collapsed); when idle-open the wrapper must
  // not clip the resize handle, which sits just past the panel's right edge.
  const shouldClip = isAnimating || isCollapsed;

  return (
    <div
      className={`shrink-0 ${shouldClip ? "overflow-hidden" : ""} ${
        isAnimating ? "transition-[width] duration-200 ease-out motion-reduce:transition-none" : ""
      }`}
      style={{ width: isExpanded ? sidebarWidth : 0 }}
      inert={isCollapsed}
    >
      {/* Mount on the opening click so the toggle can receive focus before
          the first animation frame. Keep the panel mounted through closing. */}
      {!isCollapsed || isMounted ? <FileSidebarPanel /> : null}
    </div>
  );
}

export default FileSidebar;
