import { Download, FileBox, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useOptionalCollaboration } from "../contexts/CollaborationContext";
import { NEXT_EDITOR_SURFACE_COLOR } from "../monaco/theme";
import {
  isLegacyWorkspaceBinaryFile,
  isWorkspaceAssetFile,
  type WorkspaceFile,
} from "../types/workspace";
import { getWorkspaceFileMimeType, getWorkspaceMediaKind } from "../types/workspaceFiles";
import { approximateBase64ByteLength } from "../shared/base64";
import {
  getWorkspaceAssetBlob,
  subscribeWorkspaceAssetAvailability,
} from "../storage/workspaceAssetStore";

interface BinaryFilePreviewProps {
  file: WorkspaceFile;
}

// Raster image types; SVG is not one, since an SVG document runs scripts.
const RASTER_IMAGE_TYPES: ReadonlySet<string> = new Set([
  "image/png",
  "image/apng",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/avif",
  "image/bmp",
  "image/x-icon",
  "image/vnd.microsoft.icon",
  "image/tiff",
]);
const PLAYABLE_MEDIA_TYPE = /^(?:video|audio)\/[a-z0-9][a-z0-9!#$&^_.+-]*$/;

/**
 * The type an asset's object URL carries. That URL belongs to the app's origin,
 * and a tab opened on it (Open image in new tab, a middle click on Download)
 * renders it as its type. The declared type comes from whoever made the asset:
 * a lesson's .ne, a room peer, an importer or a browser's File.type. So only a
 * raster image, video or audio type is kept, and every other one (SVG, HTML,
 * XML, an empty or unknown type) becomes application/octet-stream, which a tab
 * downloads instead of rendering.
 */
function getAssetObjectUrlType(mimeType: string): string {
  const essence = mimeType.split(";", 1)[0].trim().toLowerCase();
  return RASTER_IMAGE_TYPES.has(essence) || PLAYABLE_MEDIA_TYPE.test(essence)
    ? essence
    : "application/octet-stream";
}

/** What the last Retry press led to; "" until the reader presses Retry. */
type RetryOutcome = "" | "retrying" | "failed" | "loaded";

function formatByteSize(byteLength: number): string {
  if (byteLength < 1024) {
    return `${byteLength} B`;
  }

  const units = ["KB", "MB", "GB"];
  let size = byteLength / 1024;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }

  return `${size.toFixed(size >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

/**
 * Renders an uploaded binary asset in place of Monaco. Descriptor-backed files
 * use a short-lived object URL; base64 is retained only for legacy migration.
 */
const BinaryFilePreview: React.FC<BinaryFilePreviewProps> = ({ file }) => {
  const collaboration = useOptionalCollaboration();
  const descriptor = isWorkspaceAssetFile(file) ? file.content : null;
  const assetId = descriptor?.assetId;
  const descriptorMimeType = descriptor?.mimeType;
  const descriptorSize = descriptor?.size;
  const mimeType = descriptor?.mimeType ?? getWorkspaceFileMimeType(file.path);
  const pathMediaKind = getWorkspaceMediaKind(file.path);
  const objectUrlType = descriptorMimeType ? getAssetObjectUrlType(descriptorMimeType) : null;
  // An asset is shown inline only when its object URL keeps a type of the kind
  // its path names; a legacy base64 file is a data: URL, which has no origin.
  const mediaKind =
    objectUrlType === null || objectUrlType.startsWith(`${pathMediaKind}/`)
      ? pathMediaKind
      : "other";
  const [loadedAsset, setLoadedAsset] = useState<{ assetId: string; url: string } | null>(null);
  const [unavailableAssetId, setUnavailableAssetId] = useState<string | null>(null);
  const [retryVersion, setRetryVersion] = useState(0);
  const [retryOutcome, setRetryOutcome] = useState<RetryOutcome>("");
  const downloadLinkRef = useRef<HTMLAnchorElement>(null);
  const objectUrl = loadedAsset && loadedAsset.assetId === assetId ? loadedAsset.url : null;
  const assetUnavailable = unavailableAssetId === assetId;
  const legacyDataUrl = isLegacyWorkspaceBinaryFile(file)
    ? `data:${mimeType};base64,${file.content}`
    : null;
  const mediaUrl = objectUrl ?? legacyDataUrl;
  const byteSize = formatByteSize(
    descriptor?.size ??
      (isLegacyWorkspaceBinaryFile(file) ? approximateBase64ByteLength(file.content) : 0),
  );
  const isAwaitingSharedAsset = !mediaUrl && Boolean(collaboration?.provider || assetUnavailable);

  useEffect(() => {
    if (!assetId || !descriptorMimeType || descriptorSize === undefined) return;
    const urlType = getAssetObjectUrlType(descriptorMimeType);

    let disposed = false;
    let currentUrl: string | null = null;
    const currentDescriptor = {
      kind: "asset" as const,
      assetId,
      mimeType: descriptorMimeType,
      size: descriptorSize,
    };
    const load = () => {
      void getWorkspaceAssetBlob(currentDescriptor)
        .then((blob) => {
          if (disposed) return;
          if (currentUrl) URL.revokeObjectURL(currentUrl);
          const nextUrl = URL.createObjectURL(
            blob.type === urlType ? blob : blob.slice(0, blob.size, urlType),
          );
          currentUrl = nextUrl;
          setLoadedAsset({ assetId, url: nextUrl });
          setUnavailableAssetId(null);
          // A load that follows a Retry press (even one that first failed) is
          // its outcome; a load nobody asked for stays silent.
          setRetryOutcome((outcome) => (outcome === "" ? outcome : "loaded"));
        })
        .catch(() => {
          if (disposed) return;
          setUnavailableAssetId(assetId);
          setRetryOutcome((outcome) => (outcome === "retrying" ? "failed" : outcome));
        });
    };
    load();
    const unsubscribe = subscribeWorkspaceAssetAvailability((availableAssetId) => {
      if (availableAssetId === assetId) load();
    });
    return () => {
      disposed = true;
      unsubscribe();
      if (currentUrl) URL.revokeObjectURL(currentUrl);
    };
  }, [assetId, descriptorMimeType, descriptorSize, retryVersion]);

  // The Retry button the reader pressed unmounts once the asset loads, which
  // drops focus to the page. Hand it to the Download link that took its place,
  // unless the reader has already moved focus somewhere else.
  useEffect(() => {
    if (retryOutcome !== "loaded") return;
    const link = downloadLinkRef.current;
    const activeElement = link?.ownerDocument.activeElement;
    if (link && (!activeElement || activeElement === link.ownerDocument.body)) link.focus();
  }, [retryOutcome]);

  const retryMessage =
    retryOutcome === "retrying"
      ? "Retrying asset…"
      : retryOutcome === "failed"
        ? "Asset still unavailable"
        : retryOutcome === "loaded"
          ? `${file.name} loaded`
          : "";

  return (
    <div
      className="flex h-full flex-col items-center justify-center-safe gap-5 overflow-auto p-8 text-slate-300"
      style={{ backgroundColor: NEXT_EDITOR_SURFACE_COLOR }}
    >
      <p role="status" className="sr-only">
        {retryMessage}
      </p>
      <div className="flex max-w-full shrink-0 items-center justify-center has-[img,video]:max-h-[60%]">
        {isAwaitingSharedAsset ? (
          <div className="flex size-28 items-center justify-center rounded-2xl border border-amber-700/50 bg-amber-950/20">
            <FileBox size={44} aria-hidden="true" className="text-amber-500" />
          </div>
        ) : mediaKind === "image" && mediaUrl ? (
          <img
            src={mediaUrl}
            alt={file.name}
            className="max-h-full max-w-full rounded-lg object-contain shadow-lg"
          />
        ) : mediaKind === "video" && mediaUrl ? (
          <video src={mediaUrl} controls className="max-h-full max-w-full rounded-lg shadow-lg" />
        ) : mediaKind === "audio" && mediaUrl ? (
          <audio src={mediaUrl} controls className="w-80 max-w-full" />
        ) : (
          <div className="flex size-28 items-center justify-center rounded-2xl border border-slate-700 bg-slate-900">
            <FileBox size={44} aria-hidden="true" className="text-slate-500" />
          </div>
        )}
      </div>

      <div className="flex flex-col items-center gap-1 text-center">
        <p className="text-sm font-medium text-slate-100">{file.name}</p>
        <p className="text-xs text-slate-300">
          {isAwaitingSharedAsset
            ? "Shared asset unavailable or still loading"
            : `${mimeType} · ${byteSize}`}
        </p>
        <p className="max-w-sm text-xs text-slate-300">
          Binary asset stored in this workspace. Reference it from your code with
          <code className="mx-1 rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">
            /{file.path}
          </code>
        </p>
      </div>

      {isAwaitingSharedAsset ? (
        <button
          type="button"
          onClick={() => {
            setRetryOutcome("retrying");
            setRetryVersion((version) => version + 1);
            collaboration?.retryAssets();
          }}
          className="group inline-flex items-center gap-2 rounded-md border border-amber-700/60 px-3 py-1.5 text-xs font-medium text-amber-200 transition-colors hover:bg-amber-950/40"
        >
          <RefreshCw
            size={14}
            aria-hidden="true"
            className="text-amber-300 transition-colors group-hover:text-amber-200"
          />
          Retry asset
        </button>
      ) : mediaUrl ? (
        <a
          ref={downloadLinkRef}
          href={mediaUrl}
          download={file.name}
          className="group inline-flex items-center gap-2 rounded-md border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800"
        >
          <Download
            size={14}
            aria-hidden="true"
            className="text-slate-400 transition-colors group-hover:text-slate-200"
          />
          Download <span className="sr-only">{file.name}</span>
        </a>
      ) : null}
    </div>
  );
};

export default BinaryFilePreview;
