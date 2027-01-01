import "../teachingPointer.css";
import type { PdfHighlight, PdfView } from "../../core/src/pdf";

function Highlighter({ mark }: { mark: PdfHighlight }) {
  return (
    <div
      className="pdf-highlight"
      style={{
        left: `${mark.x * 100}%`,
        top: `${mark.y * 100}%`,
        width: `${mark.width * 100}%`,
        height: `${mark.height * 100}%`,
      }}
    />
  );
}

export function PdfMarks({ view, transient }: { view: PdfView; transient?: PdfHighlight }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
      data-pdf-focus={view.point?.y ?? view.highlights?.length}
    >
      {view.highlights?.map((mark, index) =>
        mark.page === view.page ? <Highlighter key={index} mark={mark} /> : null,
      )}
      {transient && <Highlighter mark={transient} />}
      {view.point && (
        <div
          className="pdf-point"
          style={{ left: `${view.point.x * 100}%`, top: `${view.point.y * 100}%` }}
        />
      )}
    </div>
  );
}
