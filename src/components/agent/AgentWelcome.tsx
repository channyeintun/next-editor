import { Bug, CodeXml, WandSparkles } from "lucide-react";
import { useWorkspaceActiveFilePath } from "../../hooks/useWorkspace";
import AgentMark from "./AgentMark";

export default function AgentWelcome({
  expanded,
  onChoose,
}: {
  expanded: boolean;
  onChoose: (draft: string) => void;
}) {
  const path = useWorkspaceActiveFilePath();
  const file = path.split("/").at(-1);
  const subject = file ? `the file ${JSON.stringify(path)}` : "this workspace";
  const starters = [
    {
      label: file ? `Explain ${file}` : "Explain the project",
      Icon: CodeXml,
      color: "text-sky-300",
      draft: `Walk me through ${subject} step by step. How does it work?`,
    },
    {
      label: "Find bugs",
      Icon: Bug,
      color: "text-orange-300",
      draft: `Review ${subject} for bugs. Explain how to reproduce each one and suggest a fix.`,
    },
    {
      label: "Suggest improvements",
      Icon: WandSparkles,
      color: "text-violet-300",
      draft: `How could I make ${subject} easier to understand and maintain? Show me an example.`,
    },
  ];

  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-3 p-2 text-center">
      <div className={`flex items-center gap-2.5 ${expanded ? "flex-col" : "@max-[18rem]:hidden"}`}>
        <AgentMark size={expanded ? 48 : 30} />
        <h2
          className={`font-brand font-semibold tracking-tight text-slate-50 ${expanded ? "text-2xl" : "text-xl @max-[22rem]:text-base"}`}
        >
          How can I help?
        </h2>
      </div>
      <p className={expanded ? "text-[13px] text-slate-400" : "sr-only"}>
        Ask the agent to build or fix something in this workspace.
      </p>
      <div className="flex w-full flex-wrap justify-center gap-2">
        {starters.map(({ label, Icon, color, draft }) => (
          <button
            key={label}
            type="button"
            onClick={() => onChoose(draft)}
            title={label}
            className="inline-flex h-8 min-w-0 max-w-full items-center gap-2 rounded-lg border border-white/10 bg-[#202531] px-3 text-xs font-medium text-slate-200 shadow-xs transition-colors hover:border-indigo-300/40 hover:bg-[#292f40] hover:text-white active:bg-[#31394c]"
          >
            <Icon aria-hidden="true" size={15} className={`shrink-0 ${color}`} />
            <span className="max-w-48 truncate">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
