import { useId } from "react";

/** Three folded planes, shared by the dock, conversation and settings. */
export default function AgentMark({ size = 20 }: { size?: number }) {
  const id = useId();
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 40 40"
      width={size}
      height={size}
      className="shrink-0"
      fill="none"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="0.4">
          <stop stopColor="#75f0ed" />
          <stop offset=".48" stopColor="#77baff" />
          <stop offset="1" stopColor="#b394ff" />
        </linearGradient>
      </defs>
      <path d="m2 25 18 9 18-9v3l-18 9-18-9z" fill="#7a83fc" />
      <path d="m2 17 18 9 18-9v4l-18 9-18-9z" fill={`url(#${id})`} />
      <path d="M2 12 20 3l18 9-18 9z" fill={`url(#${id})`} />
      <path d="M2 12 20 9l18 3-18-9z" fill="white" opacity=".35" />
      <path d="m20 21 18-9-18-3z" fill="#6d57ff" opacity=".38" />
    </svg>
  );
}
