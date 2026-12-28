import { useState } from "react";
import { ArrowUpRight, Check, Copy, Link2, Share } from "lucide-react";
import { copyTextToClipboard } from "@app/utils/clipboard";

const networks = [
  {
    name: "LinkedIn",
    href: (url: string) => `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
    mark: "M3 2h18a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1ZM5 9v10h3V9Zm-.25-3a1.75 1.75 0 1 0 3.5 0 1.75 1.75 0 1 0-3.5 0ZM10 9v10h3v-5.3c0-2.9 3.5-3.1 3.5 0V19h3v-6.1c0-4.9-4.6-5.2-6.5-2.6V9Z",
  },
  {
    name: "Facebook",
    href: (url: string) => `https://www.facebook.com/sharer/sharer.php?u=${url}`,
    mark: "M22.5 12a10.5 10.5 0 1 0-12.2 10.36V15H7.6v-3h2.7V9.7c0-2.66 1.6-4.2 4-4.2 1.2 0 2.46.23 2.46.23v2.64h-1.4c-1.35 0-1.77.83-1.77 1.69V12h3l-.48 3h-2.52v7.38A10.5 10.5 0 0 0 22.5 12Z",
  },
  {
    name: "X",
    href: (url: string, text: string) =>
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${url}`,
    mark: "M2 2.5h6l5.15 6.87 6.1-6.87h2.1l-7.21 8.19L22 21.5h-6l-5.63-7.58-6.69 7.58H1.6l7.8-8.89Zm3.16 1.6 11.6 15.8h2.08L7.22 4.1Z",
  },
];
const iconAction =
  "grid size-10 place-items-center rounded-md text-slate-300 transition-colors hover:bg-white/5 hover:text-white";

export default function ShareLinks({ url, title }: { url: string; title: string }) {
  const [message, setMessage] = useState("");
  const copied = message === "Link copied";
  const text = `I completed ${title} on Next Editor!`;
  const encoded = encodeURIComponent(url);
  return (
    <>
      <div className="mt-5 flex items-center gap-2 rounded-[10px] border border-white/15 bg-black/20 p-1 pl-3 focus-within:border-slate-400">
        <Link2 aria-hidden="true" size={16} className="shrink-0 text-slate-400" />
        <input
          readOnly
          aria-label="Public completion link"
          value={url}
          onFocus={(event) => event.target.select()}
          className="min-w-0 flex-1 truncate text-sm text-slate-300 outline-none"
        />
        <button
          type="button"
          autoFocus
          className="inline-flex min-h-9 min-w-25 shrink-0 items-center justify-center gap-2 rounded-md bg-slate-100 px-3 text-[13px] font-semibold text-slate-950 transition-colors hover:bg-white"
          onClick={async () => {
            const success = await copyTextToClipboard(url);
            setMessage(success ? "Link copied" : "Select the link to copy it manually.");
          }}
        >
          {copied ? <Check size={15} /> : <Copy size={15} />}
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      <p role="status" className={copied ? "sr-only" : "text-sm text-rose-300 not-empty:mt-2"}>
        {message}
      </p>
      <div className="-mx-2 mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex items-center gap-0.5" role="group" aria-label="Share on social media">
          {networks.map(({ name, href, mark }) => (
            <a
              key={name}
              aria-label={name}
              title={`Share on ${name}`}
              href={href(encoded, text)}
              target="_blank"
              rel="noopener noreferrer"
              className={iconAction}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path fillRule="evenodd" d={mark} />
              </svg>
            </a>
          ))}
          {typeof navigator.share === "function" && (
            <button
              type="button"
              className={iconAction}
              aria-label="More sharing options"
              title="More sharing options"
              onClick={() => {
                void navigator.share({ title, text, url }).catch((error: unknown) => {
                  if (!(error instanceof Error && error.name === "AbortError")) {
                    setMessage("Sharing failed. Try copying the link.");
                  }
                });
              }}
            >
              <Share size={18} />
            </button>
          )}
        </div>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-2.5 text-[13px] font-medium text-slate-300 hover:text-white"
        >
          <span>
            View<span className="max-[380px]:sr-only"> completion</span>
          </span>{" "}
          <ArrowUpRight aria-hidden="true" size={15} />
        </a>
      </div>
    </>
  );
}
