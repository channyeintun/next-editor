/** Only the workspace behind the lesson blurs. The viewer and player stay sharp. */
export default function LessonBackdrop({
  positioning = "absolute",
  onClose,
}: {
  positioning?: "fixed" | "absolute";
  onClose: () => void;
}) {
  return (
    <div
      aria-hidden="true"
      data-testid="lesson-backdrop"
      className={`${positioning} inset-0 z-90 bg-[#11141c]/55 backdrop-blur-md motion-safe:animate-[fade-in_200ms_ease-out]`}
      onClick={onClose}
    />
  );
}
