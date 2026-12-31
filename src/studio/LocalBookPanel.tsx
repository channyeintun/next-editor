import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { PdfState } from "../core/src/pdf";
import { chooseBook, forgetBook } from "./localBook";
import { prepareScriptPdf } from "./pdfRender";
import type { StudioLessonSource } from "./plans";
import { extractScriptNarration } from "./script/markers";

const PdfViewer = lazy(() => import("../components/pdf/PdfViewer"));

async function readingOf(source: StudioLessonSource) {
  const { script } = await source.load();
  const pin = script.lesson.pdf;
  if (
    !pin ||
    !("sha256" in pin) ||
    pin.sha256 !== ("local" in pin ? source.localPdf : source.sharedPdf)
  )
    throw new Error("The lesson's source changed. Reload Studio.");
  const document = await prepareScriptPdf(script);
  if (!document) throw new Error("Missing lesson PDF.");
  const narration = extractScriptNarration(script);
  const stops = script.scenes.flatMap((scene, i) => {
    const text = narration.scenes[i];
    return scene.actions.flatMap((action) => {
      if (action.type !== "pdf.show") return [];
      const { page, x, y, zoom, at } = action;
      const first =
        "mark" in at ? narration.markers.get(at.mark)?.beforeTokenIndex : text.firstTokenIndex;
      const start = first ?? text.firstTokenIndex;
      const end =
        text.markers.find((m) => m.beforeTokenIndex > start)?.beforeTokenIndex ??
        text.firstTokenIndex + text.tokens.length;
      return [
        {
          view: { document, isOpen: true, page, x, y, zoom },
          heading: scene.chapter ?? `PDF · ${(pin.pages?.[0] ?? 1) + page - 1}`,
          text: narration.tokens.slice(start, end).join(" "),
        },
      ];
    });
  });
  if (!stops.length) throw new Error("This lesson has no PDF views.");
  return stops;
}

type Reading = Awaited<ReturnType<typeof readingOf>>;

function BookReader({ stops, close }: { stops: Reading; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const [view, setView] = useState<PdfState>(stops[0].view);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  const move = (next: number) => {
    setIndex(next);
    setView(stops[next].view);
  };
  return createPortal(
    <dialog
      ref={dialog}
      onCancel={close}
      aria-label="Guided reading"
      className="m-auto h-dvh max-h-none w-screen max-w-none bg-slate-950 p-0 text-slate-100"
    >
      <div className="grid h-full grid-rows-[60%_1fr] md:grid-cols-[1fr_34%] md:grid-rows-1">
        <div className="relative min-h-0 min-w-0">
          <Suspense fallback={<p role="status">Opening PDF…</p>}>
            <PdfViewer
              ref={null}
              state={view}
              change={(next) => {
                if (!next.isOpen) return close();
                if (next.page !== view.page) {
                  const match = stops.findIndex((stop) => stop.view.page === next.page);
                  if (match >= 0) setIndex(match);
                }
                setView(next);
              }}
            />
          </Suspense>
        </div>
        <section className="overflow-y-auto p-5 md:p-8">
          <div className="flex items-center justify-between text-sm text-emerald-200">
            <span>PDF · {(view.document.excerpt?.pages[0] ?? 1) + view.page - 1}</span>
            <button type="button" onClick={close}>
              Close
            </button>
          </div>
          <div className="my-5 flex items-center justify-between gap-2 text-sm">
            <button
              type="button"
              className="rounded bg-slate-700 px-3 py-2 disabled:opacity-40"
              onClick={() => move(index - 1)}
              disabled={index === 0}
            >
              ← Previous
            </button>
            <button type="button" title="Focus on the passage" onClick={() => move(index)}>
              {index + 1} / {stops.length}
            </button>
            <button
              type="button"
              className="rounded bg-slate-700 px-3 py-2 disabled:opacity-40"
              onClick={() => move(index + 1)}
              disabled={index === stops.length - 1}
            >
              Next →
            </button>
          </div>
          {view.page === stops[index].view.page && (
            <>
              <h2 className="mb-4 text-lg font-semibold text-amber-200">{stops[index].heading}</h2>
              <p className="text-lg leading-loose">{stops[index].text}</p>
            </>
          )}
        </section>
      </div>
    </dialog>,
    document.body,
  );
}

export default function LocalBookPanel({
  source,
  ready,
  disabled,
}: {
  source: StudioLessonSource;
  ready: boolean;
  disabled: boolean;
}) {
  const [reading, setReading] = useState<Reading>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function run(task: () => Promise<void>) {
    setPending(true);
    setError("");
    try {
      await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="mt-2 rounded-md bg-slate-800 p-3 text-xs leading-relaxed text-slate-200">
      <div className="flex flex-wrap items-center gap-3">
        {ready ? (
          <>
            <button
              type="button"
              disabled={pending || disabled}
              className="font-semibold text-emerald-200"
              onClick={() => void run(async () => setReading(await readingOf(source)))}
            >
              Read with lesson →
            </button>
            {source.localPdf && (
              <button
                type="button"
                disabled={pending || disabled}
                onClick={() => {
                  forgetBook();
                  setError("");
                }}
              >
                Remove PDF
              </button>
            )}
          </>
        ) : (
          <label>
            Original PDF
            <input
              className="ml-2 max-w-full file:mr-2 file:cursor-pointer file:text-sky-300"
              type="file"
              accept="application/pdf,.pdf"
              disabled={pending || disabled}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                const digest = source.localPdf;
                if (file && digest) void run(() => chooseBook(file, digest));
              }}
            />
          </label>
        )}
        {pending && <span role="status">Opening PDF…</span>}
      </div>
      {source.localPdf && (
        <p className="mt-1 text-slate-400">
          Choose once per tab. The book stays local. Recordings and drafts include the pages used.
        </p>
      )}
      {error && (
        <p role="alert" className="text-amber-300">
          {error}
        </p>
      )}
      {reading && <BookReader stops={reading} close={() => setReading(undefined)} />}
    </section>
  );
}
