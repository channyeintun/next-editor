import { CircleCheck } from "lucide-react";

export function CompletionCheck() {
  return (
    <CircleCheck
      aria-hidden="true"
      className="size-4 shrink-0 fill-[#83e1c3] text-[#11141c]"
      strokeWidth={2.5}
    />
  );
}

export default function ProgressRing({ count, total }: { count: number; total: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="size-4 -rotate-90"
      fill="none"
      strokeWidth="2"
    >
      <circle cx="8" cy="8" r="6" stroke="white" opacity=".2" />
      <circle
        cx="8"
        cy="8"
        r="6"
        stroke="#83e1c3"
        pathLength={total}
        strokeDasharray={`${count} ${total}`}
      />
    </svg>
  );
}
