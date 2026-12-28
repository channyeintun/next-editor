import { Link } from "react-router";
import { ListMusic } from "lucide-react";
import LangText from "@app/components/LangText";
import type { PlaylistSummary } from "@next-editor/infra";
import { playlistHref, resolveThumb } from "../lib/links";
import { useCardProgress } from "../progress/CardProgress";
import CardAuthor from "./CardAuthor";
import ThumbnailTile from "./ThumbnailTile";

// Read-only playlist card for the public pages: the gallery, where it stands
// in for the lessons it holds, the author profile and search.
export default function PlaylistSummaryCard({
  playlist,
  priority = false,
}: {
  playlist: PlaylistSummary;
  /** In the first row on screen: its cover is the page's LCP candidate, so it
   *  loads at once and at high priority instead of lazily. */
  priority?: boolean;
}) {
  const progress = useCardProgress(playlist.slug, playlist.lessonCount);
  const href = playlistHref(playlist.slug);
  const lessons = `${playlist.lessonCount} ${playlist.lessonCount === 1 ? "lesson" : "lessons"}`;

  return (
    <div className="group">
      <Link
        to={href}
        tabIndex={-1}
        aria-hidden="true"
        className="relative block aspect-video overflow-hidden rounded-xl bg-slate-900"
      >
        <ThumbnailTile
          src={playlist.thumbnail ? resolveThumb(playlist.thumbnail) : null}
          alt=""
          fallbackIcon={ListMusic}
          priority={priority}
          hoverScale
        />
      </Link>

      <div className="mt-3">
        <div className="flex items-start gap-2">
          <h3 className="min-w-0 text-sm font-semibold leading-snug">
            <Link
              to={href}
              aria-description={progress?.description}
              className="line-clamp-2 rounded text-white outline-none hover:underline focus-visible:ring-2 focus-visible:ring-pinata-purple focus-visible:ring-offset-2 focus-visible:ring-offset-[#11141c]"
            >
              <LangText text={playlist.title} />
              <span className="sr-only">{`, ${lessons}`}</span>
            </Link>
          </h3>
          {progress?.badge}
        </div>
        {/* An in-progress card already shows the count beside its title. */}
        <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-300">
          <ListMusic className="size-3.5 shrink-0" aria-hidden="true" />
          <span>
            {playlist.author && <CardAuthor name={playlist.author} url={playlist.authorUrl} />}
            <span aria-hidden="true">
              {playlist.author && " · "}
              {progress?.inProgress ? "Playlist" : lessons}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
