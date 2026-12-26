import { Check, Copy } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { copyTextToClipboard } from "../../utils/clipboard";

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    if (!feedback) return;
    const timeout = setTimeout(() => setFeedback(""), 2000);
    return () => clearTimeout(timeout);
  }, [feedback, code]);

  return (
    <div className="my-2 overflow-hidden rounded-xl border border-white/10 bg-[#10131b] first:mt-0 last:mb-0">
      <div className="flex items-center justify-between gap-2 bg-white/5 px-3 py-1 text-xs text-slate-300">
        <span className="truncate font-mono">{language || "Code"}</span>
        <button
          type="button"
          className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded px-1.5 hover:bg-white/5 hover:text-white"
          aria-label="Copy code"
          onClick={async () => {
            setFeedback((await copyTextToClipboard(code)) ? "Copied" : "Copy failed");
          }}
        >
          {feedback === "Copied" ? (
            <Check size={13} aria-hidden="true" />
          ) : (
            <Copy size={13} aria-hidden="true" />
          )}
          <span role="status">{feedback || "Copy"}</span>
        </button>
      </div>
      <pre
        className="editor-scrollbar overflow-x-auto p-3 text-[13px] leading-5 text-slate-200"
        tabIndex={0}
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}

function inlineText(text: string) {
  return text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/g).map((part, index) => {
    if (index % 2 === 0) return part;
    return part.startsWith("`") ? (
      <code
        key={index}
        className="rounded bg-indigo-300/10 px-1 py-0.5 text-[0.9em] text-indigo-200"
      >
        {part.slice(1, -1)}
      </code>
    ) : (
      <strong key={index} className="font-semibold text-slate-100">
        {part.slice(2, -2)}
      </strong>
    );
  });
}

/**
 * Keep both live and replayed replies as React text. Only code fences, inline
 * code and emphasis get formatting. A partial fence can still stream its code.
 */
export default function AgentReply({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let language: string | null = null;
  let lines: string[] = [];

  function flush() {
    const content = lines.join("\n");
    if (language !== null) {
      blocks.push(<CodeBlock key={blocks.length} language={language} code={content} />);
    } else if (content) {
      blocks.push(
        <div key={blocks.length} className="whitespace-pre-wrap wrap-anywhere">
          {inlineText(content)}
        </div>,
      );
    }
    lines = [];
  }

  for (const line of text.split(/\r?\n/)) {
    const fence = /^`{3}([^`]*)$/.exec(line);
    if (!fence || (language !== null && fence[1].trim())) {
      lines.push(line);
      continue;
    }
    flush();
    language = language === null ? fence[1].trim() : null;
  }
  flush();
  return blocks;
}
