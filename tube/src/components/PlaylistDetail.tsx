import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";
import type { Playlist } from "../types";
import CardAuthor from "./CardAuthor";
import LangText from "@app/components/LangText";
import { useOnScreenThumbnailsSettled, useWarmLessonRoute } from "../hooks/useWarmLessonRoute";
import LessonCard from "./LessonCard";
import { CardProgress } from "../progress/CardProgress";
import { PlaylistProgress } from "../progress/ProgressControls";
import { useCompletion } from "../progress/useCompletion";

export default function PlaylistDetail({ playlist }: { playlist: Playlist }) {
  const result = useCompletion(playlist);
  const count = result.total;
  const owner = playlist.lessons[0];
  // Each card opens the lesson route, which this page does not load up front;
  // fetch it once the cards on screen have their thumbnails.
  const [cards, setCards] = useState<HTMLDivElement | null>(null);
  useWarmLessonRoute(useOnScreenThumbnailsSettled(cards));

  return (
    <div className="py-4">
      <Link
        to="/learn"
        className="inline-flex items-center gap-2 text-[13px] font-medium text-slate-400 transition-colors hover:text-white"
      >
        <ArrowLeft size={15} aria-hidden="true" /> Lessons
      </Link>

      <header className="mb-7 mt-6 flex flex-col gap-6 border-b border-white/10 pb-7 md:mb-9 md:mt-8 md:flex-row md:items-center md:justify-between md:gap-12 md:pb-9">
        <div className="min-w-0 max-w-2xl wrap-anywhere">
          <h1
            className={`text-balance font-semibold tracking-[-0.04em] text-white [&_[lang=my]]:tracking-normal ${
              playlist.title.length > 60
                ? "text-[21px] leading-tight sm:text-3xl"
                : "text-[32px] leading-[1.12] sm:text-[40px]"
            }`}
          >
            <LangText text={playlist.title} />
          </h1>
          {playlist.description && (
            <p className="mt-3 text-pretty text-[15px] leading-relaxed text-slate-300">
              <LangText text={playlist.description} />
            </p>
          )}
          {owner?.author && (
            <p className="mt-3 text-[13px] text-slate-400">
              Playlist by{" "}
              <span className="font-medium text-slate-200">
                <CardAuthor name={owner.author} url={owner.authorUrl} />
              </span>
            </p>
          )}
        </div>
        <PlaylistProgress result={result} slug={playlist.slug} />
      </header>
      {result.dialog}
      {count === 0 ? (
        <div className="flex justify-center py-20 text-slate-300">No lessons yet.</div>
      ) : (
        <div
          ref={setCards}
          className="grid grid-cols-1 gap-x-5 gap-y-8 pb-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          <CardProgress value={result.progress}>
            {playlist.lessons.map((lesson) => (
              <LessonCard key={lesson.slug} lesson={lesson} listSlug={playlist.slug} />
            ))}
          </CardProgress>
        </div>
      )}
    </div>
  );
}
