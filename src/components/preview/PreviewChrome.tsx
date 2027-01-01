import "./teachingPreview.css";
import {
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useDismissOnOutsideInteraction } from "../../hooks/useDismissOnOutsideInteraction";
import {
  ArrowLeft,
  ArrowRight,
  Maximize2,
  Minimize2,
  EllipsisVertical,
  ExternalLink,
  PanelRight,
  PictureInPicture2,
  RefreshCw,
  SquareTerminal,
  X,
} from "lucide-react";
import type { PreviewActiveMode, PreviewPanelMode, PreviewSize } from "../../types/slides";
import { isCustomPreviewSize } from "./previewSizeUtils";
import type { PreviewTabTarget } from "./runtimePreview";
import HoverRing from "../hoverRing/HoverRing";

const PREVIEW_MENU_ITEM_CLASS =
  "group flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm font-medium text-slate-100 transition-colors hover:bg-slate-700";
const PREVIEW_MENU_ICON_CLASS =
  "flex size-4 shrink-0 items-center justify-center text-slate-400 transition-colors group-hover:text-slate-200 group-focus-visible:text-slate-200";

interface PreviewChromeProps {
  children: ReactNode;
  containerRef: RefObject<HTMLDivElement | null>;
  size: PreviewSize;
  mode: PreviewPanelMode;
  dockWidth: number;
  teaching?: boolean;
  /** Docked-only: whether the panel is at full width (false collapses it to 0). */
  dockExpanded?: boolean;
  /** Docked-only: enables the width transition during an open/close slide. */
  dockAnimating?: boolean;
  onClose: () => void;
  onFloat: () => void;
  onDock: () => void;
  onBack: () => void;
  onForward: () => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  onOpenConsole: () => void;
  onResizeStart: (event: ReactPointerEvent<HTMLElement>) => void;
  onDockResizeStart: (event: ReactPointerEvent<HTMLElement>) => void;
  /** Click/keyboard resize: one step larger (1) or smaller (-1). */
  onResizeStep: (direction: 1 | -1) => void;
  onTransitionStart: () => void;
  onTransitionComplete: () => void;
  previewAddressLabel: string;
  previewAddressTitle: string;
  /** Where a browser tab of its own can load the live preview, or why it cannot. */
  previewTab: PreviewTabTarget;
  activeMode?: PreviewActiveMode;
  showModeToggle?: boolean;
  onModeChange?: (mode: PreviewActiveMode) => void;
}

function getFloatingStyle(size: PreviewSize): CSSProperties {
  if (isCustomPreviewSize(size)) {
    return {
      top: "5rem",
      right: "1.5rem",
      width: `${size.width}px`,
      height: `${size.height}px`,
      left: "auto",
      bottom: "auto",
    };
  }

  if (size === "large") {
    return {
      top: "5rem",
      right: "2rem",
      width: "min(44rem, calc(100vw - 4rem))",
      height: "min(38rem, calc(100vh - 7rem))",
      left: "auto",
      bottom: "auto",
    };
  }

  return {
    top: "5rem",
    right: "1.5rem",
    width: "min(28rem, calc(100vw - 3rem))",
    height: "min(34rem, calc(100vh - 7rem))",
    left: "auto",
    bottom: "auto",
  };
}

interface PreviewToolbarProps {
  mode: PreviewPanelMode;
  previewAddressLabel: string;
  previewAddressTitle: string;
  previewTab: PreviewTabTarget;
  onClose: () => void;
  onFloat: () => void;
  onDock: () => void;
  onResizeStep: (direction: 1 | -1) => void;
  onBack: () => void;
  onForward: () => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  onOpenConsole: () => void;
  activeMode?: PreviewActiveMode;
  showModeToggle?: boolean;
  onModeChange?: (mode: PreviewActiveMode) => void;
}

interface PreviewWindowMenuProps {
  mode: PreviewPanelMode;
  onClose: () => void;
  onFloat: () => void;
  onDock: () => void;
  onResizeStep: (direction: 1 | -1) => void;
}

/** Float/dock/resize/close window controls — shared by both frames, so it lives
 *  in the panel bar (or, when there is no frame selector, the browser navbar).
 *  Larger/Smaller are the non-drag way to resize the panel. */
function PreviewWindowMenu({
  mode,
  onClose,
  onFloat,
  onDock,
  onResizeStep,
}: PreviewWindowMenuProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useDismissOnOutsideInteraction({
    isOpen: isMenuOpen,
    containerRef: menuRef,
    onDismiss: () => {
      // Escape from inside the menu unmounts the focused item: hand focus back to the
      // button that opened it rather than dropping it on <body>.
      if (menuRef.current?.contains(document.activeElement)) {
        triggerRef.current?.focus();
      }
      setIsMenuOpen(false);
    },
    dismissOnEscape: true,
    listenOn: "window",
  });

  // The menu's own keys: the arrows move between the items (wrapping), Home and End
  // go to the first and last. preventDefault keeps the player's arrow seeks off them.
  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [],
    );
    const last = items.length - 1;
    const current = items.findIndex((item) => item === document.activeElement);
    let target: number;
    switch (event.key) {
      case "ArrowDown":
        target = current >= last ? 0 : current + 1;
        break;
      case "ArrowUp":
        target = current <= 0 ? last : current - 1;
        break;
      case "Home":
        target = 0;
        break;
      case "End":
        target = last;
        break;
      default:
        return;
    }
    event.preventDefault();
    items[target]?.focus();
  };

  const handleDockMode = () => {
    setIsMenuOpen(false);

    if (mode === "floating") {
      onDock();
      return;
    }

    onFloat();
  };

  const handleClose = () => {
    setIsMenuOpen(false);
    onClose();
  };

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          setIsMenuOpen((current) => !current);
        }}
        className="inline-flex items-center justify-center rounded-md text-slate-300 transition-colors hover:bg-slate-700 hover:text-white size-6.5"
        aria-label="Preview options"
        data-cursor-replay-target="preview-options"
        aria-expanded={isMenuOpen}
        aria-haspopup="menu"
        title="Preview options"
      >
        <EllipsisVertical size={16} />
        <HoverRing />
      </button>

      {isMenuOpen ? (
        <div
          role="menu"
          className="absolute right-0 top-full z-80 mt-2 w-44 rounded-lg border border-slate-700 bg-[#30343d] p-1 shadow-[0_18px_40px_rgba(2,6,23,0.45)]"
          onClick={(event) => event.stopPropagation()}
          onKeyDown={handleMenuKeyDown}
        >
          <button
            type="button"
            role="menuitem"
            onClick={handleDockMode}
            className={PREVIEW_MENU_ITEM_CLASS}
          >
            <span className={PREVIEW_MENU_ICON_CLASS} aria-hidden="true">
              {mode === "floating" ? <PanelRight size={16} /> : <PictureInPicture2 size={16} />}
            </span>
            {mode === "floating" ? "Unfloat" : "Float"}
          </button>

          {/* Resize steps keep the menu open so repeated presses keep resizing. */}
          <button
            type="button"
            role="menuitem"
            onClick={() => onResizeStep(1)}
            className={PREVIEW_MENU_ITEM_CLASS}
          >
            <span className={PREVIEW_MENU_ICON_CLASS} aria-hidden="true">
              <Maximize2 size={16} />
            </span>
            Larger
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => onResizeStep(-1)}
            className={PREVIEW_MENU_ITEM_CLASS}
          >
            <span className={PREVIEW_MENU_ICON_CLASS} aria-hidden="true">
              <Minimize2 size={16} />
            </span>
            Smaller
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={handleClose}
            className={PREVIEW_MENU_ITEM_CLASS}
          >
            <span className={PREVIEW_MENU_ICON_CLASS} aria-hidden="true">
              <X size={16} />
            </span>
            Close
          </button>
        </div>
      ) : null}
    </div>
  );
}

const PREVIEW_TAB_LINK_LABEL = "Open preview in a new tab";
/** Why the link leads nowhere, for its tooltip. */
const PREVIEW_TAB_UNAVAILABLE: Record<Extract<PreviewTabTarget, { url: null }>["reason"], string> =
  {
    "no-live-preview": "when the live preview is running",
    "separate-site":
      "not at this address: the browser keeps a preview tab apart from the editor here",
  };
const PREVIEW_TAB_LINK_CLASS =
  "inline-flex size-6.5 shrink-0 items-center justify-center rounded-md text-slate-100 transition-colors";

/**
 * Opens the live preview in a browser tab of its own. A real link, not a
 * `window.open` call: the browser never takes it for a popup, and the link's own
 * gestures work (a middle click, a modified click, "Copy link address").
 *
 * The tab gets no handle on the editor's window. The editor's
 * Cross-Origin-Opener-Policy already cuts it, and `noopener` says so here too:
 * the page a lesson serves must not be able to navigate the editor's tab away.
 * `noreferrer` keeps the editor's address out of the page's `document.referrer`.
 *
 * With nothing to open, the control keeps its place and reads as a disabled
 * link (no `href`, so it takes no focus and no click), and its tooltip says why.
 */
function PreviewTabLink({ target }: { target: PreviewTabTarget }) {
  const { url } = target;
  if (url === null) {
    return (
      <a
        role="link"
        aria-disabled="true"
        aria-label={PREVIEW_TAB_LINK_LABEL}
        data-cursor-replay-target="preview-new-tab"
        title={`${PREVIEW_TAB_LINK_LABEL} (${PREVIEW_TAB_UNAVAILABLE[target.reason]})`}
        className={`${PREVIEW_TAB_LINK_CLASS} cursor-not-allowed opacity-40`}
      >
        <ExternalLink size={16} />
      </a>
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={PREVIEW_TAB_LINK_LABEL}
      data-cursor-replay-target="preview-new-tab"
      title={PREVIEW_TAB_LINK_LABEL}
      className={`${PREVIEW_TAB_LINK_CLASS} hover:bg-slate-700 hover:text-white`}
    >
      <ExternalLink size={16} />
      <HoverRing />
    </a>
  );
}

function PreviewToolbar({
  mode,
  previewAddressLabel,
  previewAddressTitle,
  previewTab,
  onClose,
  onFloat,
  onDock,
  onResizeStep,
  onBack,
  onForward,
  onRefresh,
  isRefreshing,
  onOpenConsole,
  activeMode = "browser",
  showModeToggle = false,
  onModeChange,
}: PreviewToolbarProps) {
  const windowMenu = (
    <PreviewWindowMenu
      mode={mode}
      onClose={onClose}
      onFloat={onFloat}
      onDock={onDock}
      onResizeStep={onResizeStep}
    />
  );
  const hasPanelBar = showModeToggle && Boolean(onModeChange);

  return (
    <div
      className="shrink-0 rounded-t-md border-b border-slate-800 bg-[#242938]"
      data-cursor-replay-target="preview-toolbar"
      data-cursor-replay-scale="content"
    >
      {/* Panel bar — the frame selector and window controls. Frame-agnostic: it
          sits above (never inside) either frame's own chrome. */}
      {hasPanelBar ? (
        <div className="flex h-9 items-center justify-between gap-2 px-3">
          <div
            role="tablist"
            aria-label="Preview frame"
            className="inline-flex shrink-0 rounded-md bg-[#1a1e27] p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeMode === "browser"}
              data-cursor-replay-target="preview-browser-tab"
              onClick={() => onModeChange?.("browser")}
              className={`rounded-[5px] px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                activeMode === "browser"
                  ? "bg-slate-700 text-white shadow-sm"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Preview
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeMode === "api"}
              data-cursor-replay-target="preview-api-tab"
              onClick={() => onModeChange?.("api")}
              className={`rounded-[5px] px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                activeMode === "api"
                  ? "bg-slate-700 text-white shadow-sm"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              API
            </button>
          </div>

          {windowMenu}
        </div>
      ) : null}

      {/* Browser navbar — chrome for the Preview frame only. Absent in the API
          frame, whose request line is its own header. */}
      {activeMode === "browser" ? (
        <div
          className={`flex h-10.5 items-center gap-2 px-3${
            hasPanelBar ? " border-t border-slate-800/60" : ""
          }`}
        >
          {/* 26px boxes, as on the console and options buttons, leave room for the hover
              ring; the tight gap keeps the group narrow, so a small floating preview keeps
              its options trigger. */}
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex size-6.5 shrink-0 items-center justify-center rounded-md text-slate-100 transition-colors hover:bg-slate-700 hover:text-white"
              aria-label="Go back in preview"
              data-cursor-replay-target="preview-back"
              title="Go back in preview"
            >
              <ArrowLeft size={16} />
              <HoverRing />
            </button>

            <button
              type="button"
              onClick={onForward}
              className="inline-flex size-6.5 shrink-0 items-center justify-center rounded-md text-slate-100 transition-colors hover:bg-slate-700 hover:text-white"
              aria-label="Go forward in preview"
              data-cursor-replay-target="preview-forward"
              title="Go forward in preview"
            >
              <ArrowRight size={16} />
              <HoverRing />
            </button>

            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex size-6.5 shrink-0 items-center justify-center rounded-md text-slate-100 transition-colors hover:bg-slate-700 hover:text-white"
              aria-label="Refresh preview"
              data-cursor-replay-target="preview-refresh"
              title="Refresh preview"
            >
              <RefreshCw size={16} className={isRefreshing ? "animate-spin" : undefined} />
              <HoverRing />
            </button>
          </div>

          <div
            className="flex h-6 min-w-0 flex-1 items-center rounded-lg border border-slate-950/70 bg-[#1e2430] px-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]"
            title={previewAddressTitle}
            aria-label="Preview address"
            data-cursor-replay-target="preview-address"
            data-cursor-replay-scale="content"
          >
            <span className="truncate font-mono text-[13px] font-semibold leading-none text-slate-300">
              {previewAddressLabel}
            </span>
          </div>

          <PreviewTabLink target={previewTab} />

          <button
            type="button"
            onClick={onOpenConsole}
            className="inline-flex size-6.5 shrink-0 items-center justify-center rounded-md border border-slate-800 bg-[#263346] text-sky-300 transition-colors hover:border-sky-500/60 hover:bg-[#2b3f58] hover:text-sky-100"
            aria-label="Open preview console"
            data-cursor-replay-target="preview-console"
            title="Open preview console"
          >
            <SquareTerminal size={16} />
            <HoverRing />
          </button>

          {hasPanelBar ? null : windowMenu}
        </div>
      ) : null}
    </div>
  );
}

interface PreviewResizeHandleProps {
  onResizeStart: (event: ReactPointerEvent<HTMLElement>) => void;
}

function PreviewResizeHandle({ onResizeStart }: PreviewResizeHandleProps) {
  return (
    <div
      onPointerDown={onResizeStart}
      onDoubleClick={(event) => event.stopPropagation()}
      className="absolute bottom-0 left-0 z-50 flex items-end justify-start cursor-sw-resize touch-none transition-colors group size-10"
      data-cursor-replay-target="preview-floating-resize"
      title="Resize preview"
    >
      <div className="mb-2 ml-2 flex flex-col items-start gap-0.5">
        <div className="h-[1.5px] w-5 origin-left rotate-45 bg-slate-400 opacity-40 transition-all group-hover:bg-blue-400 group-hover:opacity-100" />
        <div className="h-[1.5px] w-3.5 origin-left rotate-45 bg-slate-400 opacity-40 transition-all group-hover:bg-blue-400 group-hover:opacity-100" />
        <div className="h-[1.5px] w-2 origin-left rotate-45 bg-slate-400 opacity-40 transition-all group-hover:bg-blue-400 group-hover:opacity-100" />
      </div>

      <svg
        className="absolute bottom-0 left-0 -z-10 text-slate-600/30 transition-colors group-hover:text-blue-500/20 size-10"
        viewBox="0 0 40 40"
        aria-hidden="true"
      >
        <path d="M0 40 L40 40 L0 0 Z" fill="currentColor" />
      </svg>
    </div>
  );
}

function DockedPreviewResizeHandle({ onResizeStart }: PreviewResizeHandleProps) {
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize preview"
      data-cursor-replay-target="preview-docked-resize"
      data-cursor-replay-scale="content"
      onPointerDown={onResizeStart}
      className="absolute inset-y-0 left-0 z-50 w-2 cursor-ew-resize touch-none group"
      title="Resize preview"
    >
      <div className="absolute inset-y-0 left-0 w-px bg-slate-900" />
      <div className="absolute inset-y-0 left-0 w-1 bg-sky-400/0 transition-colors group-hover:bg-sky-400/40" />
    </div>
  );
}

export function PreviewChrome({
  children,
  containerRef,
  size,
  mode,
  dockWidth,
  teaching,
  dockExpanded = true,
  dockAnimating = false,
  onClose,
  onFloat,
  onDock,
  onBack,
  onForward,
  onRefresh,
  isRefreshing,
  onOpenConsole,
  onResizeStart,
  onDockResizeStart,
  onResizeStep,
  onTransitionStart,
  onTransitionComplete,
  previewAddressLabel,
  previewAddressTitle,
  previewTab,
  activeMode,
  showModeToggle,
  onModeChange,
}: PreviewChromeProps) {
  const content = (
    <>
      <PreviewToolbar
        mode={mode}
        previewAddressLabel={previewAddressLabel}
        previewAddressTitle={previewAddressTitle}
        previewTab={previewTab}
        onClose={onClose}
        onFloat={onFloat}
        onDock={onDock}
        onResizeStep={onResizeStep}
        onBack={onBack}
        onForward={onForward}
        onRefresh={onRefresh}
        isRefreshing={isRefreshing}
        onOpenConsole={onOpenConsole}
        activeMode={activeMode}
        showModeToggle={showModeToggle}
        onModeChange={onModeChange}
      />

      <div
        className="relative min-h-0 flex-1"
        data-cursor-replay-target="preview-content"
        data-cursor-replay-scale="content"
      >
        {children}
        {mode === "floating" ? <PreviewResizeHandle onResizeStart={onResizeStart} /> : null}
      </div>
    </>
  );

  const isDocked = mode === "docked";
  const rootStyle = isDocked ? { width: dockExpanded ? dockWidth : 0 } : getFloatingStyle(size);
  const rootClassName = isDocked
    ? `relative z-30 flex h-full shrink-0 flex-col overflow-hidden rounded-md bg-clip-padding bg-[#1d1f29]${
        dockAnimating
          ? " transition-[width] duration-200 ease-out motion-reduce:transition-none"
          : ""
      }`
    : "fixed z-60 flex flex-col overflow-hidden rounded-md border border-slate-700 bg-[#1d1f29] shadow-[0_24px_54px_rgba(2,6,23,0.52)] transition-[top,right,width,height,transform,opacity] duration-150 ease-out";

  return (
    <div
      role="complementary"
      aria-label="Preview"
      ref={containerRef}
      className={rootClassName}
      style={rootStyle}
      data-cursor-replay-target="preview"
      data-teaching-preview={isDocked && dockExpanded && teaching ? "" : undefined}
      data-cursor-replay-scale="content"
      onTransitionStart={(event) => {
        if (event.target === event.currentTarget) {
          onTransitionStart();
        }
      }}
      onTransitionEnd={(event) => {
        if (event.target === event.currentTarget) {
          onTransitionComplete();
        }
      }}
      onTransitionCancel={(event) => {
        if (event.target === event.currentTarget) {
          onTransitionComplete();
        }
      }}
    >
      {content}
      {isDocked ? <DockedPreviewResizeHandle onResizeStart={onDockResizeStart} /> : null}
    </div>
  );
}
