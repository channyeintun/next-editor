import type { ReactNode } from "react";
import { Link, useParams } from "react-router";
import GalleryShell from "@app/components/GalleryShell";
import LessonCardSkeleton from "@app/components/LessonCardSkeleton";
import { AuthMenu } from "@next-editor/infra";
import { useDocumentTitle } from "@app/hooks/useDocumentTitle";
import { usePlaylist } from "../hooks/usePlaylists";
import PlaylistDetail from "./PlaylistDetail";

// Route component for /learn/playlist/:slug. Unlike LessonDetailRoute (which
// renders the embedded Editor — a lesson IS playable content), a playlist is
// just an ordered shelf of lesson cards, so this gets its own Navbar shell
// like AuthorProfilePage rather than reusing LessonDetail's Editor wrapper.
export default function PlaylistDetailRoute() {
  const { slug } = useParams();
  const { data: playlist, isPending, isError } = usePlaylist(slug);
  const pageName = isPending
    ? "Playlist"
    : playlist
      ? playlist.title
      : isError
        ? "Failed to load playlist"
        : "Playlist not found";
  useDocumentTitle(`${pageName} | Next Editor`);

  return (
    <Shell>
      {isPending ? (
        <PlaylistDetailSkeleton />
      ) : playlist ? (
        <PlaylistDetail playlist={playlist} />
      ) : (
        <div className="flex flex-col items-center gap-4 py-20 text-center text-slate-300">
          <p className="text-sm">{isError ? "Failed to load playlist." : "Playlist not found."}</p>
          <Link
            to="/learn"
            className="rounded-full border border-white/10 bg-white/10 px-5 py-2 text-sm font-semibold text-white transition-all hover:bg-white hover:text-slate-950"
          >
            Back to lessons
          </Link>
        </div>
      )}
    </Shell>
  );
}

// Mirrors PlaylistDetail's header + card grid so the layout doesn't jump when
// the real content loads in.
function PlaylistDetailSkeleton() {
  return (
    <div className="py-4" aria-hidden="true">
      <div className="h-5 w-20 animate-pulse rounded bg-slate-800" />
      <div className="mb-7 mt-6 flex animate-pulse flex-col gap-6 border-b border-white/10 pb-7 md:mb-9 md:mt-8 md:flex-row md:items-center md:justify-between md:gap-12 md:pb-9">
        <div className="flex-1">
          <div className="h-9 w-2/3 max-w-md rounded bg-slate-800 sm:h-11" />
          <div className="mt-3 h-12 w-full max-w-2xl rounded bg-slate-800" />
          <div className="mt-3 h-5 w-36 rounded bg-slate-800" />
        </div>
        <div className="h-[97px] rounded-lg bg-slate-800 md:w-[min(32%,320px)]" />
      </div>
      <div className="grid grid-cols-1 gap-x-5 gap-y-8 pb-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <LessonCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return <GalleryShell actions={<AuthMenu />}>{children}</GalleryShell>;
}
