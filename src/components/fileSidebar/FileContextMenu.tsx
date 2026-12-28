import {
  AppWindow,
  Check,
  ClipboardCopy,
  Copy,
  FilePlusCorner,
  FolderPlus,
  Pencil,
  Trash,
  Upload,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useDismissOnOutsideInteraction } from "../../hooks/useDismissOnOutsideInteraction";
import { copyTextToClipboard } from "../../utils/clipboard";
import {
  CONTEXT_MENU_FALLBACK_HEIGHT,
  CONTEXT_MENU_FALLBACK_WIDTH,
  getViewportClampedContextMenuPlacement,
} from "./contextMenuPlacement";
import type { SidebarContextMenuState, SidebarEntryKind } from "./sidebarModel";

const MENU_ITEM_BASE_CLASS =
  "group flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm transition-colors focus-visible:-outline-offset-2";
const MENU_ITEM_CLASS = `${MENU_ITEM_BASE_CLASS} text-slate-200 hover:bg-slate-800`;

const MENU_ICON_CLASS = "text-slate-400 transition-colors group-hover:text-slate-200";

/** An item's icon, in the column every item of the menu lines up on. */
function MenuItemIcon({
  icon: Icon,
  className = MENU_ICON_CLASS,
}: {
  icon: LucideIcon;
  className?: string;
}) {
  return (
    <span
      className={`flex size-4 shrink-0 items-center justify-center ${className}`}
      aria-hidden="true"
    >
      <Icon size={16} />
    </span>
  );
}

interface FileContextMenuProps {
  /** The entry the menu was opened on, and where; null while it is closed. */
  menu: SidebarContextMenuState | null;
  /** The sidebar's scrolling file list bounds the menu vertically. */
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  /** Offer "Open in Preview" (an HTML file, outside React lessons). */
  canOpenInPreview: boolean;
  /** The entry is the file the preview shows. */
  isInPreview: boolean;
  /** Deleting the entry would leave the project without a file. */
  isDeleteRefused: boolean;
  onDismiss: () => void;
  onCreate: (kind: SidebarEntryKind, parentPath: string) => void;
  onUpload: (parentPath: string) => void;
  onOpenInPreview: (path: string) => void;
  onRename: (kind: SidebarEntryKind, path: string) => void;
  onDelete: (kind: SidebarEntryKind, path: string) => void;
}

/**
 * It sits after the whole tree in the DOM, so opening it moves focus to its
 * first item, and tabbing out of it closes it; the sidebar then hands focus
 * back to the row it was opened from when nothing else took it.
 */
export default function FileContextMenu({
  menu,
  scrollContainerRef,
  canOpenInPreview,
  isInPreview,
  isDeleteRefused,
  onDismiss,
  onCreate,
  onUpload,
  onOpenInPreview,
  onRename,
  onDelete,
}: FileContextMenuProps) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const firstItemRef = useRef<HTMLButtonElement | null>(null);
  const [placement, setPlacement] = useState<ReturnType<
    typeof getViewportClampedContextMenuPlacement
  > | null>(null);

  useLayoutEffect(() => {
    const element = menuRef.current;
    if (!menu || !element) {
      return;
    }

    const scrollContainer = scrollContainerRef.current;
    const updatePlacement = () => {
      const bounds = scrollContainer?.getBoundingClientRect();
      // Include content below the fold and the menu's outer border in the fit.
      const height = element.scrollHeight + element.offsetHeight - element.clientHeight;
      setPlacement(
        getViewportClampedContextMenuPlacement({
          anchorX: menu.x,
          anchorY: menu.y,
          menuWidth: element.getBoundingClientRect().width || CONTEXT_MENU_FALLBACK_WIDTH,
          menuHeight: height || CONTEXT_MENU_FALLBACK_HEIGHT,
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight,
          verticalBounds: bounds,
        }),
      );
    };
    updatePlacement();

    // The recording controls can resize the sidebar without a window resize.
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updatePlacement);
    if (scrollContainer) observer?.observe(scrollContainer);
    window.addEventListener("resize", updatePlacement);

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updatePlacement);
    };
  }, [menu, canOpenInPreview, isDeleteRefused, scrollContainerRef]);

  useEffect(() => {
    if (menu) {
      if (menuRef.current) menuRef.current.scrollTop = 0;
      firstItemRef.current?.focus({ preventScroll: true });
    }
  }, [menu]);

  useDismissOnOutsideInteraction({
    isOpen: menu !== null,
    containerRef: menuRef,
    onDismiss,
    dismissOnEscape: true,
    listenOn: "window",
  });

  if (!menu) {
    return null;
  }

  // A folder's new entries go inside it; a file's go next to it.
  const createParentPath = menu.kind === "folder" ? menu.path : menu.parentPath;

  return (
    <div
      ref={menuRef}
      role="group"
      aria-label={menu.kind === "folder" ? "Folder actions" : "File actions"}
      onBlur={(event) => {
        // A null relatedTarget is ignored: Safari does not focus a button on
        // mousedown, so a click on an item blurs to nothing before it fires.
        // Pointer-downs outside the menu are dismissed by the hook above.
        const next = event.relatedTarget as Node | null;
        if (next && !event.currentTarget.contains(next)) {
          onDismiss();
        }
      }}
      // Windows sends the Menu key's contextmenu on keyup, after this menu has
      // taken focus; without this the browser's own menu opens over it.
      onContextMenu={(event) => event.preventDefault()}
      className="fixed z-60 w-56 max-w-[calc(100%-1rem)] overflow-y-auto overscroll-contain rounded-xl border border-slate-700 bg-[#1b2029] py-2 shadow-[0_20px_40px_rgba(2,6,23,0.55)]"
      style={placement ?? undefined}
    >
      <button
        ref={firstItemRef}
        type="button"
        onClick={() => onCreate("file", createParentPath)}
        className={MENU_ITEM_CLASS}
      >
        <MenuItemIcon icon={FilePlusCorner} />
        New File
      </button>
      <button
        type="button"
        onClick={() => onCreate("folder", createParentPath)}
        className={MENU_ITEM_CLASS}
      >
        <MenuItemIcon icon={FolderPlus} />
        New Folder
      </button>
      <button type="button" onClick={() => onUpload(createParentPath)} className={MENU_ITEM_CLASS}>
        <MenuItemIcon icon={Upload} />
        Upload Files Here
      </button>
      {canOpenInPreview ? (
        // The file already in the preview is marked by a check and aria-current,
        // not by its colour alone.
        <button
          type="button"
          aria-current={isInPreview ? "true" : undefined}
          onClick={() => onOpenInPreview(menu.path)}
          className={`${MENU_ITEM_BASE_CLASS} hover:bg-slate-800 ${
            isInPreview ? "text-sky-200" : "text-slate-200"
          }`}
        >
          <MenuItemIcon
            icon={AppWindow}
            className={
              isInPreview ? "text-sky-300 transition-colors group-hover:text-sky-200" : undefined
            }
          />
          Open in Preview
          {isInPreview ? <Check size={16} className="ml-auto text-sky-200" /> : null}
        </button>
      ) : null}
      <div className="my-2 border-t border-slate-700" />
      <button
        type="button"
        onClick={() => {
          void copyTextToClipboard(`/${menu.path}`);
          onDismiss();
        }}
        className={MENU_ITEM_CLASS}
      >
        <MenuItemIcon icon={Copy} />
        Copy Path
      </button>
      <button
        type="button"
        onClick={() => {
          void copyTextToClipboard(menu.path);
          onDismiss();
        }}
        className={MENU_ITEM_CLASS}
      >
        <MenuItemIcon icon={ClipboardCopy} />
        Copy Relative Path
      </button>
      <div className="my-2 border-t border-slate-700" />
      <button
        type="button"
        onClick={() => onRename(menu.kind, menu.path)}
        className={MENU_ITEM_CLASS}
      >
        <MenuItemIcon icon={Pencil} />
        Rename
      </button>
      <button
        type="button"
        disabled={isDeleteRefused}
        title={isDeleteRefused ? "A project needs at least one file" : undefined}
        onClick={() => onDelete(menu.kind, menu.path)}
        className={`${MENU_ITEM_BASE_CLASS} text-rose-200 hover:bg-rose-500/10 disabled:cursor-not-allowed disabled:text-slate-500 disabled:hover:bg-transparent`}
      >
        <MenuItemIcon
          icon={Trash}
          className="text-rose-300 transition-colors group-hover:text-rose-200 group-disabled:text-slate-500"
        />
        {menu.kind === "folder" ? "Delete Folder" : "Delete File"}
      </button>
      {isDeleteRefused ? (
        <p className="px-4 pb-1 text-xs text-slate-300">A project needs at least one file</p>
      ) : null}
    </div>
  );
}
