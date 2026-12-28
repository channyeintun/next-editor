import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useWorkspaceActions, useWorkspaceSidebarCollapsed } from "../../hooks/useWorkspace";
import HoverRing from "../hoverRing/HoverRing";
import { SIDEBAR_ICON_BUTTON_CLASS } from "./sidebarButtonClasses";

const TOGGLE_ID = "file-explorer-toggle";

/** Only the collapsed explorer needs a control outside the sidebar. */
export default function FileSidebarToggleButton({ inHeader = false }: { inHeader?: boolean }) {
  const isCollapsed = useWorkspaceSidebarCollapsed();
  const { setSidebarCollapsed } = useWorkspaceActions();
  if (isCollapsed !== inHeader) return null;

  return (
    <button
      id={TOGGLE_ID}
      data-cursor-replay-target={TOGGLE_ID}
      type="button"
      aria-label="File explorer"
      aria-pressed={!isCollapsed}
      title={isCollapsed ? "Show file explorer" : "Hide file explorer"}
      onClick={() => {
        setSidebarCollapsed(!isCollapsed);
        // The old button unmounts. Keep keyboard focus on its replacement
        // without scrolling the explorer while it slides into view.
        requestAnimationFrame(() => {
          if (document.activeElement === document.body) {
            document.getElementById(TOGGLE_ID)?.focus({ preventScroll: true });
          }
        });
      }}
      className={SIDEBAR_ICON_BUTTON_CLASS}
    >
      {isCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
      <HoverRing />
    </button>
  );
}
