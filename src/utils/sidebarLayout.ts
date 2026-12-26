import { readStoredPreference, writeStoredPreference } from "../stores/preferenceStorage";

export const DEFAULT_FILE_SIDEBAR_WIDTH = 248;
export const MIN_FILE_SIDEBAR_WIDTH = 200;
export const MAX_FILE_SIDEBAR_WIDTH = 520;
export const MIN_MAIN_EDITOR_WIDTH = 360;
export const FILE_SIDEBAR_COLLAPSED_STORAGE_KEY = "next-editor:file-sidebar-collapsed";
export const FILE_SIDEBAR_KEYBOARD_STEP = 16;
export const FILE_SIDEBAR_KEYBOARD_LARGE_STEP = 48;

function clampValue(value: number, min: number, max: number): number {
  if (max < min) {
    return min;
  }

  return Math.min(Math.max(value, min), max);
}

export function getFileSidebarMaxWidth(viewportWidth?: number): number {
  if (typeof viewportWidth !== "number" || !Number.isFinite(viewportWidth)) {
    return MAX_FILE_SIDEBAR_WIDTH;
  }

  const availableWidth = viewportWidth - MIN_MAIN_EDITOR_WIDTH;
  return clampValue(availableWidth, MIN_FILE_SIDEBAR_WIDTH, MAX_FILE_SIDEBAR_WIDTH);
}

export function getClampedFileSidebarWidth(width: number, viewportWidth?: number): number {
  const nextWidth = Number.isFinite(width) ? width : DEFAULT_FILE_SIDEBAR_WIDTH;
  return clampValue(nextWidth, MIN_FILE_SIDEBAR_WIDTH, getFileSidebarMaxWidth(viewportWidth));
}

// The sidebar width is intentionally NOT persisted: every reload starts from
// DEFAULT_FILE_SIDEBAR_WIDTH. During recording, resizes are captured as per-event
// offsets (deltas) rather than absolute widths so playback adapts to the viewer's
// own layout. Only the collapsed/expanded preference below is remembered.
export function readStoredFileSidebarCollapsed(): boolean {
  const stored = readStoredPreference(FILE_SIDEBAR_COLLAPSED_STORAGE_KEY);
  if (stored !== null) return stored === "true";
  // On first visit, leave room for the code and runtime tabs. The user's
  // explicit choice takes precedence on every viewport.
  return (
    typeof window !== "undefined" &&
    window.innerWidth < MIN_MAIN_EDITOR_WIDTH + MIN_FILE_SIDEBAR_WIDTH
  );
}

export function writeStoredFileSidebarCollapsed(collapsed: boolean): void {
  writeStoredPreference(FILE_SIDEBAR_COLLAPSED_STORAGE_KEY, collapsed ? "true" : "false");
}
