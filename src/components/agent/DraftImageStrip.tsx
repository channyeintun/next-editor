import { X } from "lucide-react";
import type { ChatImage } from "../../types/chat";
import HoverRing from "../hoverRing/HoverRing";

/** Thumbnails of the images attached to the message box; renders nothing without any. */
export default function DraftImageStrip({
  images,
  onRemove,
}: {
  images: ChatImage[];
  onRemove: (imageId: string) => void;
}) {
  if (images.length === 0) {
    return null;
  }

  return (
    <div className="editor-scrollbar flex gap-3 overflow-x-auto p-2">
      {images.map((image) => (
        <div key={image.id} className="relative size-11 shrink-0">
          <img
            src={image.dataUrl}
            alt={image.name ?? "Pasted image"}
            className="size-full rounded-lg border border-slate-600 object-cover"
          />
          <button
            type="button"
            onClick={() => onRemove(image.id)}
            className="absolute -right-1.5 -top-1.5 inline-flex size-6 items-center justify-center rounded-full bg-slate-900 text-slate-300 shadow hover:bg-red-900 hover:text-red-100"
            aria-label={`Remove ${image.name ?? "pasted image"}`}
            title="Remove image"
          >
            <X size={14} aria-hidden="true" />
            <HoverRing />
          </button>
        </div>
      ))}
    </div>
  );
}
