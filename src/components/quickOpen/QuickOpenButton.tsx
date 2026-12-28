import { useState } from "react";
import { Search } from "lucide-react";
import { isApplePlatform } from "../../utils/keyboardPlatform";
import { goToFileAriaKeyShortcuts, goToFileShortcutLabel } from "./goToFileShortcut";
import { GO_TO_FILE_BUTTON_ID, useIsQuickOpenShowing, useOpenQuickOpen } from "./quickOpenState";
import { SIDEBAR_ICON_BUTTON_CLASS } from "../fileSidebar/sidebarButtonClasses";
import HoverRing from "../hoverRing/HoverRing";

/** Go to File's button in the file explorer's header; the picker is QuickOpen's. */
export default function QuickOpenButton() {
  const [isApple] = useState(isApplePlatform);
  const isShowing = useIsQuickOpenShowing();
  const open = useOpenQuickOpen();

  return (
    <button
      id={GO_TO_FILE_BUTTON_ID}
      data-cursor-replay-target={GO_TO_FILE_BUTTON_ID}
      type="button"
      aria-label="Go to file"
      aria-haspopup="dialog"
      aria-expanded={isShowing}
      aria-keyshortcuts={goToFileAriaKeyShortcuts(isApple)}
      title={`Go to file (${goToFileShortcutLabel(isApple)})`}
      onClick={open}
      className={SIDEBAR_ICON_BUTTON_CLASS}
    >
      <Search size={16} aria-hidden="true" />
      <HoverRing />
    </button>
  );
}
