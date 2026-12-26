import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
  FILE_SIDEBAR_COLLAPSED_STORAGE_KEY,
  MIN_FILE_SIDEBAR_WIDTH,
  MIN_MAIN_EDITOR_WIDTH,
  readStoredFileSidebarCollapsed,
  writeStoredFileSidebarCollapsed,
} from "./sidebarLayout";

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.removeItem(FILE_SIDEBAR_COLLAPSED_STORAGE_KEY);
});

describe("initial file explorer layout", () => {
  it("starts collapsed only if the explorer and editor cannot fit side by side", () => {
    const minimum = MIN_FILE_SIDEBAR_WIDTH + MIN_MAIN_EDITOR_WIDTH;
    vi.stubGlobal("innerWidth", minimum - 1);
    expect(readStoredFileSidebarCollapsed()).toBe(true);
    vi.stubGlobal("innerWidth", minimum);
    expect(readStoredFileSidebarCollapsed()).toBe(false);
  });

  it("respects the user's choice at any width", () => {
    vi.stubGlobal("innerWidth", 390);
    writeStoredFileSidebarCollapsed(false);
    expect(readStoredFileSidebarCollapsed()).toBe(false);
    vi.stubGlobal("innerWidth", 1280);
    writeStoredFileSidebarCollapsed(true);
    expect(readStoredFileSidebarCollapsed()).toBe(true);
  });
});
