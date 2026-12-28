import { useEffect } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import Editor from "@app/components/Editor";
import { playbackSettingsStore } from "@app/stores/playbackSettingsStore";
import type { Lesson } from "../types";
import { usePlaylist } from "../hooks/usePlaylists";
import Breadcrumb from "@app/components/Breadcrumb";
import { useEmbedded } from "@app/utils/embed";
import { lessonHref, playlistHref } from "../lib/links";
import PlaylistLessonsMenu from "./PlaylistLessonsMenu";
import { useCompletion } from "../progress/useCompletion";
import { PlayerProgress } from "../progress/ProgressControls";

interface LessonDetailLocationState {
  /** Set by the "Continue to Next" auto-advance navigation so the next lesson
   *  always starts playing, regardless of the persisted Autoplay setting. */
  autoplay?: boolean;
}

export default function LessonDetail({
  lesson,
  isDraft = false,
}: {
  lesson: Lesson;
  /** True when the signed-in owner is reviewing an unpublished draft from My Library. */
  isDraft?: boolean;
}) {
  const [searchParams] = useSearchParams();
  const listSlug = searchParams.get("list") ?? undefined;
  const { data: playlist } = usePlaylist(listSlug);
  const navigate = useNavigate();
  const location = useLocation();
  const embedded = useEmbedded();

  const currentIndex = playlist?.lessons.findIndex((l) => l.slug === lesson.slug) ?? -1;
  // A stale/foreign `?list=` (lesson isn't actually in the resolved playlist) is
  // treated as no playlist context at all.
  const playlistMode = Boolean(playlist && currentIndex !== -1);
  const nextLesson = playlistMode && playlist ? playlist.lessons[currentIndex + 1] : undefined;
  const tracking = !isDraft && !embedded;
  const result = useCompletion(playlistMode && playlist ? playlist : lesson, tracking);

  const handleEnded = () => {
    if (result.finish(lesson.slug)) return;
    if (!nextLesson || !listSlug) return;
    const { continueToNext } = playbackSettingsStore.getSnapshot().context;
    if (!continueToNext) return;
    navigate(lessonHref(nextLesson.slug, listSlug), {
      state: { autoplay: true } satisfies LessonDetailLocationState,
    });
  };

  // Only an in-app auto-advance navigation sets this. Router state isn't part of
  // the URL (direct deep links never force-play), but React Router persists it in
  // history.state.usr, which browsers restore across reloads and back/forward —
  // the effect below scrubs that persisted copy so the override is truly one-shot.
  const autoplayOverride = (location.state as LessonDetailLocationState | null)?.autoplay ?? false;

  // Scrub the flag from the history entry (bypassing the router: a router-level
  // replace-navigation would swap in a state-less location and flip
  // autoplayOverride back to false before the recording finishes loading, killing
  // the autoplay it exists to trigger). React Router's in-memory location keeps
  // the flag until the next navigation, so the Editor still sees it; only the
  // persisted copy that would survive refresh/back-forward is cleared. `key` and
  // `idx` in history.state are the router's own bookkeeping — preserved by the
  // spread.
  useEffect(() => {
    if (!autoplayOverride) return;
    window.history.replaceState({ ...window.history.state, usr: null }, "");
  }, [autoplayOverride, location.key]);

  return (
    <>
      <Editor
        readOnly
        recordingUrl={`/${lesson.ne}`}
        breadcrumb={
          embedded ? undefined : (
            <>
              <Breadcrumb
                title={lesson.title}
                // Opened from a playlist: the trail leads back to that playlist,
                // and the lesson's own crumb opens the playlist's lessons, in order.
                // An unpublished draft lives only in My Library, so its trail leads
                // back there instead of the public gallery.
                parent={
                  playlistMode && playlist
                    ? { to: playlistHref(playlist.slug), label: playlist.title }
                    : isDraft && lesson.authorUrl
                      ? { to: lesson.authorUrl, label: "My Library" }
                      : undefined
                }
                menu={
                  playlistMode && playlist
                    ? {
                        label: `Lessons in ${playlist.title}`,
                        content: (
                          <PlaylistLessonsMenu
                            playlist={playlist}
                            currentSlug={lesson.slug}
                            result={result}
                          />
                        ),
                      }
                    : undefined
                }
              />
              {tracking && <PlayerProgress result={result} playlist={playlistMode} />}
            </>
          )
        }
        playlistMode={playlistMode}
        onEnded={handleEnded}
        autoplayOverride={autoplayOverride}
      />
      {result.dialog}
    </>
  );
}
