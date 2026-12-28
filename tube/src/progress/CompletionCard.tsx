import { useId } from "react";
import LangText from "@app/components/LangText";
import { completedLessons, completionDate } from "../../../infra/lessons/progress";
import "./completionCard.css";

// Guilloché around the Next Editor monogram. Each turn moves the centre of
// the ellipse around six lobes. Generate the geometry just once, at any DPI.
const turns = Array.from({ length: 240 }, (_, i) => {
  const t = (i / 240) * 2 * Math.PI;
  const r = 105 + 8 * Math.cos(6 * t + 0.4);
  return {
    rx: 73 * (1 - 0.14 * Math.sin(6 * t)),
    transform: `rotate(${i * 1.5}) translate(${r} 0) rotate(62.5)`,
    opacity: 0.65 + 0.31 * Math.cos(3 * t - 0.6),
  };
});

function CompletionMark() {
  const id = useId();
  const foil = `url(#${id})`;
  return (
    <svg viewBox="-185 -185 370 370" className="completion-mark" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0%" x2="100%" y1="0%" y2="95%">
          <stop stopColor="#91a5c5" />
          <stop offset=".24" stopColor="#ffdc96" />
          <stop offset=".49" stopColor="#d7faeb" />
          <stop offset=".62" stopColor="#74d9d1" />
          <stop offset=".84" stopColor="#c2a8ff" />
          <stop offset="1" stopColor="#8996ad" />
        </linearGradient>
      </defs>
      <g fill="none" stroke={foil} strokeWidth="1.1">
        {turns.map((turn) => (
          <ellipse key={turn.transform} {...turn} ry={29} />
        ))}
        <circle r="51" opacity=".6" />
        <circle r="46" opacity=".24" />
      </g>
      <path fill={foil} d="M-21 20v-40h12L9 3v-23h12v40H9L-9-3v23z" />
    </svg>
  );
}

interface CompletionCardProps {
  title: string;
  username?: string;
  lessonCount: number;
  completedAt?: number;
  preview?: boolean;
}

export default function CompletionCard({
  title,
  username,
  lessonCount,
  completedAt,
  preview,
}: CompletionCardProps) {
  const Heading = preview ? "h3" : "h1";
  return (
    <article className="completion-print font-brand">
      <div className="completion-print-face">
        <CompletionMark />
        <div className="completion-print-signature">next-editor</div>
        <div className="completion-print-main">
          <p>
            <bdi>{username ? `@${username}` : "You"}</bdi> completed
          </p>
          <Heading className="completion-print-title" data-long={title.length > 42}>
            <LangText text={title} />
          </Heading>
        </div>
        <div className="completion-print-foot">
          <span>{completedLessons(lessonCount)}</span>
          {completedAt !== undefined && (
            <time dateTime={new Date(completedAt).toISOString()}>
              {completionDate(completedAt)}
            </time>
          )}
        </div>
      </div>
    </article>
  );
}
