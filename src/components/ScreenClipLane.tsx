import type { ScreenClip } from "../core/src/screenClips";
import { formatPlaybackTime } from "../utils/formatPlaybackTime";

/** The parent's seek or selection surface owns pointer input for both rows. */
export default function ScreenClipLane({
  clips,
  duration,
  className,
}: {
  clips?: readonly ScreenClip[];
  duration: number;
  className: string;
}) {
  if (!clips?.length || duration <= 0) return null;
  return (
    <div
      className={`pointer-events-none absolute inset-x-0 overflow-hidden rounded-sm ${className}`}
    >
      {clips.map(({ start, end }) => (
        <span
          key={start}
          className="absolute inset-y-0 min-w-px rounded-sm bg-teal-300"
          style={{
            left: `${(100 * start) / duration}%`,
            width: `${(100 * (end - start)) / duration}%`,
          }}
          title={`Screen clip · ${formatPlaybackTime(start)}–${formatPlaybackTime(end)}`}
        />
      ))}
    </div>
  );
}
