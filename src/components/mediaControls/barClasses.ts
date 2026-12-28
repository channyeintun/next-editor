// The placeholder reserves the same space as the loaded player.
export const BAR_CLASS = "@container/player w-full shrink-0 bg-[#11141c]";
export const BAR_PADDING = "px-2 py-1";
export const BAR_ROW = "flex w-full items-center min-h-7 gap-1 @max-[25rem]/player:gap-0.5";
export const ACTIVE_CONTROL = "bg-[#29354b] text-sky-300";

export function recordingOptionClass(selected: boolean) {
  return `inline-flex h-7 items-center gap-1.5 rounded-sm px-2 text-xs font-semibold transition-colors ${
    selected ? ACTIVE_CONTROL : "text-slate-400 hover:bg-white/5 hover:text-white"
  }`;
}
