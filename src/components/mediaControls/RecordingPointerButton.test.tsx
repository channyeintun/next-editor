import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { NextEditorActorContext } from "../../contexts/NextEditorActorContext";
import { freehandPoint } from "../../core/src/utils/teachingPointer";
import RecordingPointerButton from "./RecordingPointerButton";

function mount() {
  const { unmount } = render(
    <NextEditorActorContext.Provider options={{ input: { editorRef: { current: null } } }}>
      <div data-cursor-replay-target="app">
        <div data-cursor-replay-target="editor-surface">
          <span>Example</span>
        </div>
        <RecordingPointerButton iconSize={16} className="w-6" />
      </div>
    </NextEditorActorContext.Provider>,
  );
  const button = screen.getByRole("button", { name: "Teaching pointer" });
  const subject = screen.getByText("Example");
  return { button, subject, unmount };
}

describe("Teaching pointer", () => {
  it("lets the teacher point deliberately, then clears on Escape, typing or a click", () => {
    const { button, subject } = mount();
    expect(freehandPoint(subject, 0)).toBeUndefined();
    for (const release of [
      () => fireEvent.keyDown(window, { key: "Escape" }),
      () => fireEvent.keyDown(window, { key: "a" }),
      () => fireEvent.pointerDown(subject),
    ]) {
      fireEvent.click(button);
      expect(button).toHaveAttribute("aria-pressed", "true");
      expect(freehandPoint(subject, 0)).toBe("ring");
      expect(freehandPoint(button, 0)).toBeUndefined();
      release();
      expect(button).toHaveAttribute("aria-pressed", "false");
      expect(freehandPoint(subject, 0)).toBeUndefined();
    }
  });

  it("does not keep the tool armed between takes", () => {
    const { button, subject, unmount } = mount();
    fireEvent.click(button);
    const surface = subject.parentElement!;
    expect(surface).toHaveClass("teaching-by-hand");
    unmount();
    expect(surface).not.toHaveClass("teaching-by-hand");
    expect(freehandPoint(subject, 0)).toBeUndefined();
  });
});
