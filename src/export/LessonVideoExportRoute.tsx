import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link, useParams } from "react-router";
import { signInUrl, useAuth, useMyLesson } from "@next-editor/infra";
import Editor from "../components/Editor";
import EditorShellSkeleton from "../components/EditorShellSkeleton";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import LessonVideoExportController from "./LessonVideoExportController";

function CenteredMessage({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[#11141c] px-6 text-center font-telegraf text-slate-300">
      {children}
    </div>
  );
}

/**
 * Authenticated, owner-only video export route (`/export/:lessonId`).
 *
 * Ownership is verified server-side via `GET /api/lessons/mine/:lessonId` before
 * any lesson media is loaded or captured. Works for both draft and published
 * lessons belonging to the signed-in user's My Library; refuses all others.
 */
export default function LessonVideoExportRoute() {
  const { lessonId } = useParams();
  const { user } = useAuth();
  const ownedLessonQuery = useMyLesson(lessonId);
  const { data, isPending, isError, refetch } = ownedLessonQuery;

  const [showPlayerBar, setShowPlayerBar] = useState(false);
  const [exportActive, setExportActive] = useState(false);
  const captureAreaRef = useRef<HTMLDivElement | null>(null);

  const lesson = data?.status === "ok" ? data.lesson : null;
  const libraryHref = user?.username ? `/learn/@${user.username}` : "/learn";

  useDocumentTitle(
    lesson ? `Export Video — ${lesson.title} | Next Editor` : "Export Video | Next Editor",
  );

  if (!lessonId) {
    return (
      <CenteredMessage>
        <p className="text-sm">Lesson not found.</p>
        <Link
          to={libraryHref}
          className="rounded-full border border-white/10 bg-white/10 px-5 py-2 text-sm font-semibold text-white transition-all hover:bg-white hover:text-slate-950"
        >
          Back to My Library
        </Link>
      </CenteredMessage>
    );
  }

  if (isPending) {
    return <EditorShellSkeleton />;
  }

  if (isError) {
    return (
      <CenteredMessage>
        <p role="alert" className="text-sm text-rose-300">
          Failed to verify lesson ownership.
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void refetch()}
            className="rounded-full border border-white/10 bg-white/10 px-5 py-2 text-sm font-semibold text-white transition-all hover:bg-white hover:text-slate-950"
          >
            Try again
          </button>
          <Link
            to={libraryHref}
            className="rounded-full border border-white/10 px-5 py-2 text-sm font-semibold text-slate-300 transition-colors hover:text-white"
          >
            Back to lessons
          </Link>
        </div>
      </CenteredMessage>
    );
  }

  if (data.status === "unauthenticated") {
    return (
      <CenteredMessage>
        <h1 className="text-lg font-semibold text-white">Sign in to export your lesson</h1>
        <p className="max-w-md text-sm text-slate-400">
          Only the signed-in owner of a lesson in My Library can export it as video.
        </p>
        <div className="flex items-center gap-3">
          <a
            href={signInUrl(`/export/${encodeURIComponent(lessonId)}`)}
            className="rounded-full bg-white px-5 py-2 text-sm font-semibold text-slate-950 transition-opacity hover:opacity-90"
          >
            Sign in
          </a>
          <Link
            to="/learn"
            className="rounded-full border border-white/10 px-5 py-2 text-sm font-semibold text-slate-300 transition-colors hover:text-white"
          >
            Back to lessons
          </Link>
        </div>
      </CenteredMessage>
    );
  }

  if (data.status === "not-found") {
    return (
      <CenteredMessage>
        <h1 className="text-lg font-semibold text-white">Cannot export this lesson</h1>
        <p className="max-w-md text-sm text-slate-400">
          This lesson was not found in your library. Video export is only available for your own
          recordings in My Library.
        </p>
        <Link
          to={libraryHref}
          className="rounded-full border border-white/10 bg-white/10 px-5 py-2 text-sm font-semibold text-white transition-all hover:bg-white hover:text-slate-950"
        >
          Back to My Library
        </Link>
      </CenteredMessage>
    );
  }

  const ownedLesson = data.lesson;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#11141c] text-white">
      <Editor
        fill
        readOnly
        recordingUrl={`/${ownedLesson.ne}`}
        recordingDrafts={false}
        persistWorkspace={false}
        hideControls={!showPlayerBar}
        disableAutoplay
        disablePersistedPlaybackSettings
        interactionDisabled={exportActive}
        surfaceRef={captureAreaRef}
        overlay={
          <LessonVideoExportController
            lesson={ownedLesson}
            libraryHref={libraryHref}
            captureAreaRef={captureAreaRef}
            showPlayerBar={showPlayerBar}
            onShowPlayerBarChange={setShowPlayerBar}
            onExportActiveChange={setExportActive}
          />
        }
      />
    </div>
  );
}
