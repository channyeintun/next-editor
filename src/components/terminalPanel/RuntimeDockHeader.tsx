import type { ReactNode } from "react";
import { ChevronDown, ChevronUp, Maximize2, Minimize2 } from "lucide-react";
import type { RuntimeDockLayout } from "../../hooks/useRuntimeDockLayout";
import { STUDIO_DOCK_TOGGLE_TARGET_ID } from "../../studio/targets";
import type { RuntimeDockTab } from "../../types/runtime";
import { dockTabStateClassName } from "./runtimeDockHelpers";
import HoverRing from "../hoverRing/HoverRing";

export interface RuntimeDockTabConfig {
  id: RuntimeDockTab;
  label: string;
  icon: ReactNode;
}

/**
 * The runtime dock's tab strip. It takes the header's spare width and scrolls
 * sideways (scrollbar hidden; touch and trackpad still scroll it) once the tabs
 * outgrow it, so the full-height and collapse controls after it keep their
 * place and their 40px touch target on a narrow phone dock instead of being
 * clipped off the end of the header.
 */
const DOCK_TAB_STRIP_CLASS =
  "flex min-w-0 flex-1 items-center overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

interface RuntimeDockHeaderProps {
  tabs: readonly RuntimeDockTabConfig[];
  /** The tab on screen, which is marked as pressed. */
  activeTab: RuntimeDockTab;
  /** While a replay is on screen, the tabs are read-only. */
  disabled: boolean;
  onSelectTab: (tab: RuntimeDockTab) => void;
  layout: Pick<
    RuntimeDockLayout,
    "displayIsFullHeight" | "displayIsCollapsed" | "toggleFullHeight" | "toggleCollapsed"
  >;
  /** Each dock's own hooks on the collapse toggle: a tour step or a studio target. */
  collapseToggleAttributes?: Record<string, string>;
  /** More tabs, after the dock's own, inside the scrolling strip. */
  children?: ReactNode;
}

/**
 * The header row both runtime docks share: the tab strip, then the full-height
 * and collapse toggles. The product tour finds the collapse toggle of either
 * dock by its data-runtime-dock-toggle attribute.
 *
 * Like the editor header's panel toggles, the two toggles keep one accessible
 * name and carry their state: full height is a toggle (aria-pressed), and the
 * collapse toggle shows and hides the dock's body (aria-expanded). The title
 * keeps the action as a hover hint.
 */
function RuntimeDockHeader({
  tabs,
  activeTab,
  disabled,
  onSelectTab,
  layout: { displayIsFullHeight, displayIsCollapsed, toggleFullHeight, toggleCollapsed },
  collapseToggleAttributes,
  children,
}: RuntimeDockHeaderProps) {
  return (
    <div
      className="@container flex items-center border-b border-[#11151d] bg-[#1e2129] px-2"
      data-cursor-replay-target="runtime-dock-header"
      data-cursor-replay-scale="content"
    >
      {/* The tabs scroll sideways inside their own strip so the height and
          collapse controls after it stay on screen on a narrow phone dock. */}
      <div className={DOCK_TAB_STRIP_CLASS}>
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;

          return (
            <button
              key={tab.id}
              data-cursor-replay-target={`runtime-tab:${tab.id}`}
              data-cursor-replay-scale="content"
              data-tour={tab.id === "agent" ? "agent" : undefined}
              type="button"
              aria-pressed={isActive}
              disabled={disabled}
              title={tab.label}
              onClick={() => {
                onSelectTab(tab.id);
                if (displayIsCollapsed) toggleCollapsed();
              }}
              className={`group inline-flex h-11 shrink-0 items-center justify-center gap-1.5 border-r border-[#11151d] px-2 text-xs font-semibold transition-colors focus-visible:-outline-offset-2 @max-[22rem]:w-10 @min-[26rem]:gap-2.5 @min-[26rem]:px-4 @min-[26rem]:text-[13px] ${dockTabStateClassName(
                isActive,
              )} disabled:cursor-default disabled:hover:bg-transparent disabled:hover:text-slate-300`}
            >
              <span
                aria-hidden="true"
                className={`flex shrink-0 items-center transition-colors ${
                  isActive
                    ? "text-slate-300"
                    : "text-slate-400 group-enabled:group-hover:text-slate-200"
                }`}
              >
                {tab.icon}
              </span>
              <span className="@max-[22rem]:sr-only">{tab.label}</span>
            </button>
          );
        })}

        {children}
      </div>

      <button
        type="button"
        // Like the collapse toggle, a viewer keeps it during playback; their choice stays
        // on screen without reaching the recording (see useRuntimeDockLayout).
        disabled={displayIsCollapsed}
        data-cursor-replay-target="runtime-dock-height"
        onClick={toggleFullHeight}
        // The hover ring traces the whole 40px touch target, so its corner is rounded.
        className="inline-flex shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:text-white size-10 disabled:cursor-default disabled:opacity-40 disabled:hover:text-slate-500"
        aria-label="Full-height runtime dock"
        aria-pressed={displayIsFullHeight}
        title={
          displayIsFullHeight ? "Restore runtime dock height" : "Expand runtime dock to full height"
        }
      >
        {displayIsFullHeight ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        <HoverRing />
      </button>

      <button
        type="button"
        data-runtime-dock-toggle=""
        data-cursor-replay-target={STUDIO_DOCK_TOGGLE_TARGET_ID}
        {...collapseToggleAttributes}
        onClick={toggleCollapsed}
        className="inline-flex shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:text-white size-10"
        aria-label="Runtime dock"
        aria-expanded={!displayIsCollapsed}
        title={displayIsCollapsed ? "Expand runtime dock" : "Collapse runtime dock"}
      >
        {displayIsCollapsed ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        <HoverRing />
      </button>
    </div>
  );
}

export default RuntimeDockHeader;
