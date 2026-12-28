import { type Dispatch, type SetStateAction, useRef } from "react";
import { Check } from "lucide-react";
import type { CaptionTrack } from "../../core/src/types";
import { useCaptionStore, useCaptionStoreTrigger } from "../../hooks/useCaptionStore";
import { captionTrackLabel, selectCaptionTrack } from "../../captions/captionTracks";
import HoverRing from "../hoverRing/HoverRing";
import { ACTIVE_CONTROL } from "./barClasses";

/**
 * Turns the lesson's captions on and off or, when it has several tracks, opens a menu to
 * pick one. Whether the menu is open is the player bar's state (see MediaControls).
 * Named "Captions" either way: as an on/off toggle its state is aria-pressed, which a
 * changing "Show/Hide captions" name would contradict.
 */
const CaptionsMenuButton = ({
  tracks,
  menuOpen,
  setMenuOpen,
  large = false,
}: {
  tracks: readonly CaptionTrack[];
  menuOpen: boolean;
  setMenuOpen: Dispatch<SetStateAction<boolean>>;
  large?: boolean;
}) => {
  const { enabled: captionsEnabled, trackId, language } = useCaptionStore();
  const captionTrigger = useCaptionStoreTrigger();
  const hasMultipleTracks = tracks.length > 1;
  // By id: a studio track and a generated one can share a language.
  const activeTrack = selectCaptionTrack(tracks, { trackId, language });
  const label = activeTrack && captionTrackLabel(activeTrack);
  const triggerRef = useRef<HTMLButtonElement>(null);

  // Choosing an item unmounts the focused item with the menu; focus goes back to the trigger
  // instead of falling to the page's start.
  const closeMenu = () => {
    setMenuOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div className="relative pointer-events-auto">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          if (hasMultipleTracks) {
            setMenuOpen((prev) => !prev);
          } else {
            captionTrigger.toggleEnabled();
          }
        }}
        {...(hasMultipleTracks
          ? { "aria-haspopup": "menu" as const, "aria-expanded": menuOpen }
          : { "aria-pressed": captionsEnabled })}
        aria-label="Captions"
        title={label ?? "Captions"}
        className={`flex items-center justify-center gap-3 rounded-sm font-semibold text-slate-400 transition-colors hover:text-white ${
          large ? "size-[72px] text-3xl" : "h-7 text-xs"
        }`}
      >
        <span
          aria-hidden="true"
          className={`inline-flex items-center justify-center rounded-sm font-bold tracking-wide ${
            large ? "size-full" : "h-6 w-9 @max-[25rem]/player:w-7"
          } ${captionsEnabled ? ACTIVE_CONTROL : "line-through"}`}
        >
          CC
        </span>
        {!large && label && (
          <span className="mr-2 hidden max-w-32 truncate uppercase @xl/player:block">{label}</span>
        )}
        <HoverRing />
      </button>

      {menuOpen && hasMultipleTracks && (
        <div
          role="menu"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              closeMenu();
            }
          }}
          className="absolute bottom-full right-0 z-46 mb-2 min-w-40 rounded-lg border border-slate-700 bg-[#151821] py-1 shadow-[0_18px_40px_rgba(2,6,23,0.45)]"
        >
          <button
            type="button"
            role="menuitemradio"
            aria-checked={!captionsEnabled}
            onClick={() => {
              captionTrigger.setEnabled({ enabled: false });
              closeMenu();
            }}
            className={`flex w-full items-center gap-2.5 px-3 py-1.5 text-sm transition-colors hover:bg-slate-700 ${
              !captionsEnabled ? "font-semibold text-white" : "font-normal text-slate-300"
            }`}
          >
            <span className="flex size-4 shrink-0 items-center justify-center" aria-hidden="true">
              {!captionsEnabled ? <Check size={16} /> : null}
            </span>
            Off
          </button>
          {tracks.map((track) => {
            const isSelected = captionsEnabled && track.id === activeTrack?.id;
            return (
              <button
                key={track.id}
                type="button"
                role="menuitemradio"
                aria-checked={isSelected}
                onClick={() => {
                  captionTrigger.selectTrack({ trackId: track.id, language: track.language });
                  if (!captionsEnabled) captionTrigger.toggleEnabled();
                  closeMenu();
                }}
                className={`flex w-full items-center gap-2.5 px-3 py-1.5 text-sm transition-colors hover:bg-slate-700 ${
                  isSelected ? "font-semibold text-white" : "font-normal text-slate-300"
                }`}
              >
                <span
                  className="flex size-4 shrink-0 items-center justify-center"
                  aria-hidden="true"
                >
                  {isSelected ? <Check size={16} /> : null}
                </span>
                {captionTrackLabel(track)}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default CaptionsMenuButton;
