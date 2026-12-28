import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import { Link, useParams } from "react-router";
import GalleryShell from "@app/components/GalleryShell";
import CompletionCard from "./CompletionCard";
import LoadingSpinner from "@app/components/LoadingSpinner";
import { useDocumentTitle } from "@app/hooks/useDocumentTitle";
import {
  completionKey,
  completionTitle,
  type SharedCompletion,
} from "../../../infra/lessons/progress";
import { findCatalogItem } from "../lib/catalogRequest";
import { lessonHref, playlistHref } from "../lib/links";

function Achievement({ completion }: { completion: SharedCompletion }) {
  const { kind, slug } = completion;
  const href = kind === "playlist" ? playlistHref(slug) : lessonHref(slug);
  return (
    <>
      <CompletionCard {...completion} />
      <div className="mt-6 flex justify-end">
        <Link
          to={href}
          className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-sm transition-colors hover:bg-slate-200"
        >
          {kind === "playlist" ? "View playlist" : "Try this lesson"}
          <ArrowUpRight aria-hidden="true" size={16} />
        </Link>
      </div>
    </>
  );
}

export default function CompletionPage() {
  const { id = "" } = useParams();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: completionKey(id),
    queryFn: () => findCatalogItem<SharedCompletion>(`/api/completions/${encodeURIComponent(id)}`),
  });
  const pageName = data
    ? completionTitle(data)
    : isPending
      ? "Completion"
      : isError
        ? "Could not load completion"
        : "Completion not found";
  useDocumentTitle(`${pageName} | Next Editor`);

  return (
    <GalleryShell
      actions={
        <Link to="/learn" className="text-sm font-semibold text-slate-300 hover:text-white">
          Browse lessons
        </Link>
      }
    >
      <div className="mx-auto max-w-[840px] pt-[clamp(2rem,10vh,7rem)] text-center">
        {data ? (
          <Achievement completion={data} />
        ) : isPending ? (
          <LoadingSpinner label="Loading completion" />
        ) : (
          <>
            <h1 className="text-2xl font-semibold">{pageName}</h1>
            {isError && (
              <button
                type="button"
                className="mt-4 text-sm font-semibold text-pinata-cyan hover:underline"
                onClick={() => void refetch()}
              >
                Try again
              </button>
            )}
          </>
        )}
      </div>
    </GalleryShell>
  );
}
