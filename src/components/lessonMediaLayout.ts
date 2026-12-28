// The container's content box excludes the controls above the image. In a
// maximized view the controls float over it and the full workspace is available.
export function lessonMediaLayout(
  dimensions: { width: number; height: number } | null = null,
  maximized = false,
) {
  const { width, height } = dimensions ?? { width: 16, height: 9 };
  return {
    wrapper: `lesson-media pointer-events-none inset-0 z-100 @container-size flex items-center justify-center ${
      maximized ? "" : "pt-10 pb-2"
    }`,
    frame: `pointer-events-auto relative max-h-full bg-slate-900 ${
      maximized ? "group/media max-w-full" : "max-w-[min(96%,80rem)]"
    }`,
    style: {
      aspectRatio: `${width} / ${height}`,
      width: `min(100cqw, calc(100cqh * ${width} / ${height}))`,
    },
    controls: maximized
      ? "absolute top-2 right-2 flex items-center gap-1 rounded-sm bg-[#11141c]/80 opacity-0 group-hover/media:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100 motion-safe:transition-opacity"
      : "absolute right-0 bottom-full flex h-10 items-center gap-1",
  };
}
