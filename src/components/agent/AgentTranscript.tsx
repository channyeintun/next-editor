import { Terminal } from "lucide-react";
import { useState } from "react";
import { isChatImageDataUrl } from "../../agent/imageAttachments";
import type { ChatItem } from "../../types/chat";
import AgentMark from "./AgentMark";
import AgentReply from "./AgentReply";
import { formatToolResultOutput } from "./toolResultOutput";

function summarizeToolArguments(rawArguments: string): string {
  try {
    const parsed = JSON.parse(rawArguments) as Record<string, unknown>;
    const candidate = parsed.path ?? parsed.command ?? parsed.pattern;
    return typeof candidate === "string" ? candidate : "";
  } catch {
    return "";
  }
}

function ToolCallChip({ item }: { item: Extract<ChatItem, { kind: "tool_call" }> }) {
  const summary = summarizeToolArguments(item.arguments);

  return (
    <div className="flex min-w-0 items-center gap-2 font-mono text-xs text-slate-400 @sm:pl-8">
      <Terminal aria-hidden="true" size={14} className="shrink-0" />
      <span className="sr-only">Tool call: </span>
      <span className="truncate text-indigo-200">{item.name}</span>
      {summary ? (
        <span title={summary} className="truncate">
          {summary}
        </span>
      ) : null}
    </div>
  );
}

function ToolResultRow({ item }: { item: Extract<ChatItem, { kind: "tool_result" }> }) {
  const [expanded, setExpanded] = useState(false);
  const text = formatToolResultOutput(item.output);
  const isLong = text.length > 300;
  const shown = expanded || !isLong ? text : `${text.slice(0, 300)}…`;

  if (!text) {
    return null;
  }

  return (
    <div
      className={`-mt-1 rounded-lg border-l-2 px-3 py-2 font-mono text-xs leading-5 @sm:ml-8 ${
        item.isError
          ? "border-red-900 bg-red-950/40 text-red-300"
          : "border-slate-600 bg-[#10141b] text-slate-300"
      }`}
    >
      <span className="sr-only">{item.isError ? "Tool error: " : "Tool output: "}</span>
      <pre className="whitespace-pre-wrap wrap-anywhere">{shown}</pre>
      {isLong ? (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
          className="mt-1 min-h-6 rounded font-sans text-xs font-medium text-indigo-300 hover:text-indigo-100"
        >
          {expanded ? "Show less" : "Show more"}
        </button>
      ) : null}
    </div>
  );
}

function MessageRow({ item }: { item: Extract<ChatItem, { kind: "message" }> }) {
  // A replayed transcript's images are whatever the recording holds.
  const images = item.images?.filter((image) => isChatImageDataUrl(image.dataUrl)) ?? [];
  if (!item.text && images.length === 0) {
    return null;
  }

  const user = item.role === "user";
  return (
    <div className={`flex gap-2.5 ${user ? "justify-end" : "items-start"}`}>
      {!user ? <AgentMark size={21} /> : null}
      <div
        className={`min-w-0 text-sm leading-[1.6] ${user ? "max-w-[90%] rounded-2xl rounded-br-md bg-[#28334c] px-3.5 py-2 text-slate-100" : "flex-1 text-slate-200"}`}
      >
        <span className="sr-only">{user ? "You said: " : "Agent: "}</span>
        {images.length ? (
          <div className={`grid gap-2 not-last:mb-2 ${images.length > 1 ? "grid-cols-2" : ""}`}>
            {images.map((image) => (
              <img
                key={image.id}
                src={image.dataUrl}
                alt={image.name ?? "Pasted image"}
                className="max-h-56 w-full rounded-lg border border-slate-700 object-contain"
              />
            ))}
          </div>
        ) : null}
        {item.text &&
          (user ? (
            <div className="whitespace-pre-wrap wrap-anywhere">{item.text}</div>
          ) : (
            <AgentReply text={item.text} />
          ))}
      </div>
    </div>
  );
}

function TranscriptItem({ item }: { item: ChatItem }) {
  if (item.kind === "message") {
    return <MessageRow item={item} />;
  }
  if (item.kind === "tool_call") {
    return <ToolCallChip item={item} />;
  }
  return <ToolResultRow item={item} />;
}

export default TranscriptItem;
