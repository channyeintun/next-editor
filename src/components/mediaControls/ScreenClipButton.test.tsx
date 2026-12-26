import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import ScreenClipButton from "./ScreenClipButton";

const editor = vi.hoisted(() => ({
  snapshot: {
    status: "active",
    context: { session: {} as { screenClip?: { stopping: boolean } } },
  },
  choose: vi.fn<() => Promise<MediaStream>>(),
  startScreenClip: vi.fn<(stream: MediaStream) => void>(),
  stopScreenClip: vi.fn<() => void>(),
}));

vi.mock("../../contexts/NextEditorActorContext", () => ({
  NextEditorActorContext: {
    useActorRef: () => ({ getSnapshot: () => editor.snapshot }),
    useSelector: (select: (snapshot: typeof editor.snapshot) => unknown) => select(editor.snapshot),
  },
}));
vi.mock("../../hooks/useNextEditorContext", () => ({ useNextEditorActions: () => editor }));
vi.mock("../../utils/displayCapture", () => ({ acquireDisplayStream: editor.choose }));

afterEach(() => {
  vi.resetAllMocks();
  editor.snapshot.context.session = {};
});

const add = () => screen.getByRole("button", { name: "Add screen clip" });

describe("ScreenClipButton", () => {
  it("allows another try after the picker is cancelled, with no audio request", async () => {
    const stream = {} as MediaStream;
    editor.choose
      .mockRejectedValueOnce(new DOMException("Cancelled", "NotAllowedError"))
      .mockResolvedValueOnce(stream);
    render(<ScreenClipButton paused={false} iconSize={16} />);
    await act(async () => {
      fireEvent.click(add());
    });
    expect(screen.queryByRole("status")).toBeNull();
    expect(editor.startScreenClip).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(add());
    });
    expect(editor.choose).toHaveBeenLastCalledWith(false, "lessonClip");
    expect(editor.startScreenClip).toHaveBeenCalledWith(stream);
  });

  it("releases a late selection instead of recording it in the next take", async () => {
    const stop = vi.fn<() => void>();
    editor.choose.mockResolvedValue({ getTracks: () => [{ stop }] } as unknown as MediaStream);
    render(<ScreenClipButton paused={false} iconSize={16} />);
    await act(async () => {
      fireEvent.click(add());
      editor.snapshot.context.session = {};
    });
    expect(stop).toHaveBeenCalledOnce();
    expect(editor.startScreenClip).not.toHaveBeenCalled();
  });

  it("can finish an existing clip while the lesson is paused", () => {
    const { rerender } = render(<ScreenClipButton paused iconSize={16} />);
    expect(add()).toBeDisabled();
    editor.snapshot.context.session.screenClip = { stopping: false };
    rerender(<ScreenClipButton paused iconSize={16} />);
    fireEvent.click(screen.getByRole("button", { name: "Stop screen clip" }));
    expect(editor.stopScreenClip).toHaveBeenCalledOnce();
    expect(editor.choose).not.toHaveBeenCalled();
  });
});
