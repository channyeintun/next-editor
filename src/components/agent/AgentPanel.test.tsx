import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { getAgentStore } from "../../agent/agentStore";
import { getAgentCredentialStore } from "../../agent/credentials";
import {
  getAgentSessionStore,
  resolveConfirmation,
  retryAgentRun,
  startAgentRun,
} from "../../agent/agentSession";
import { MAX_CHAT_IMAGES } from "../../agent/imageAttachments";
import { DEFAULT_AGENT_MODEL } from "../../agent/types";
import { createContentDelta } from "../../core/src/utils/contentDelta";
import type { ChatStatus } from "../../types/chat";
import type { WorkspaceStoreInstance } from "../../stores/workspaceStore";
import { WorkspaceStoreContext } from "../../contexts/WorkspaceContext";
import AgentPanel from "./AgentPanel";
import { selectMetadata, type MetadataSelector } from "../../test/selectMetadata";

const metadata = vi.hoisted(() => ({ isPlaying: false, isRecording: false }));

vi.mock("../../hooks/useNextEditorContext", () => ({
  useNextEditorActions: () => ({ handleChatEvent: () => {} }),
  useNextEditorMetadata: (select?: MetadataSelector) => selectMetadata(metadata, select),
}));
vi.mock("../../hooks/useWorkspace", () => ({
  useWorkspaceLoadVersion: () => 0,
  useWorkspaceActiveFilePath: () => "src/App.tsx",
  useWorkspaceProjectId: () => "test",
}));
vi.mock("../../contexts/PreviewAdapterHandleContext", () => ({
  usePreviewAdapterHandle: () => ({
    livePreviewInspectionGetter: { current: null },
    previewScreenshotCapturer: { current: null },
  }),
}));
vi.mock("../../hooks/useNodeRuntime", () => ({
  useNodeRuntimeSnapshotGetter: () => () => ({}),
}));
vi.mock("../../runtime/node/sharedNodeRuntime", () => ({
  isNodeRuntimeSupported: () => true,
}));
vi.mock("./useOpenRouterModelCatalog", () => ({
  useOpenRouterModelCatalog: () => ({
    modelOptions: [{ id: "test/text", label: "Text model", supportsImages: false }],
    isModelCatalogLoading: false,
    modelCatalogError: null,
  }),
}));
// The real session runs the agent loop over the network. Here a run starts the
// way the real one does (isRunning set before its first await) and only ends
// when a test ends it.
vi.mock("../../agent/agentSession", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../agent/agentSession")>();
  return {
    ...actual,
    synchronizeAgentWorkspace: () => false,
    startAgentRun: vi.fn<typeof actual.startAgentRun>(async () => {
      actual.getAgentSessionStore().trigger.setRunning({ isRunning: true });
    }),
    stopAgentRun: vi.fn<typeof actual.stopAgentRun>(),
    retryAgentRun: vi.fn<typeof actual.retryAgentRun>(async () => {}),
    resolveConfirmation: vi.fn<typeof actual.resolveConfirmation>((id) => {
      actual.getAgentSessionStore().trigger.remove({ id });
    }),
  };
});

const workspace = {} as WorkspaceStoreInstance;

function renderPanel() {
  return render(
    <WorkspaceStoreContext.Provider value={workspace}>
      <AgentPanel />
    </WorkspaceStoreContext.Provider>,
  );
}

const composer = () => screen.getByRole("textbox", { name: "Message the agent" });
const endRun = () => act(() => getAgentSessionStore().trigger.setRunning({ isRunning: false }));

beforeEach(() => {
  const credentialStore = getAgentCredentialStore();
  credentialStore.trigger.setStorage({ storage: "memory" });
  credentialStore.trigger.setApiKey({ apiKey: "sk-or-test" });
});

afterEach(() => {
  cleanup();
  getAgentCredentialStore().trigger.clear();
  getAgentStore().trigger.reset();
  getAgentStore().trigger.applyReplaySnapshot({ snapshot: null });
  getAgentStore().trigger.setModel({ model: DEFAULT_AGENT_MODEL });
  getAgentSessionStore().trigger.setRunning({ isRunning: false });
  getAgentSessionStore().trigger.clear();
  metadata.isPlaying = false;
  vi.clearAllMocks();
});

describe("AgentPanel shortcuts", () => {
  it("drafts a question about the active file without sending or replacing existing text", () => {
    renderPanel();
    fireEvent.change(composer(), { target: { value: "I'm new to React." } });
    fireEvent.click(screen.getByRole("button", { name: "Explain App.tsx" }));

    expect(composer()).toHaveFocus();
    const draft = getAgentStore().getSnapshot().context.draft;
    expect(draft).toContain("I'm new to React.");
    expect(draft).toContain("src/App.tsx");
    expect(startAgentRun).not.toHaveBeenCalled();
  });

  it("takes the user straight to the relevant setting and preserves both drafts", () => {
    getAgentCredentialStore().trigger.clear();
    renderPanel();
    const openKey = screen.getByRole("button", { name: "Add OpenRouter key" });
    openKey.focus();
    fireEvent.click(openKey);
    const key = screen.getByLabelText("API key");
    expect(key).toHaveFocus();
    fireEvent.change(key, { target: { value: "test-key" } });
    fireEvent.keyDown(key, { key: "Escape" });
    expect(openKey).toHaveFocus();

    fireEvent.click(screen.getByTitle("Choose agent model"));
    const search = screen.getByLabelText("Search OpenRouter models");
    expect(search).toHaveFocus();
    expect(screen.getByLabelText("API key")).toHaveValue("test-key");
    fireEvent.change(search, { target: { value: "vision" } });
    fireEvent.click(screen.getByRole("button", { name: "Close settings" }));
    fireEvent.click(screen.getByRole("button", { name: "Open agent settings" }));
    expect(screen.getByLabelText("Search OpenRouter models")).toHaveValue("vision");
  });

  it("focuses the message field after setup removes the Add key shortcut", () => {
    getAgentCredentialStore().trigger.clear();
    renderPanel();
    const openKey = screen.getByRole("button", { name: "Add OpenRouter key" });
    openKey.focus();
    fireEvent.click(openKey);
    fireEvent.change(screen.getByLabelText("API key"), { target: { value: "test-key" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    fireEvent.click(screen.getByRole("button", { name: "Close settings" }));
    expect(openKey).not.toBeInTheDocument();
    expect(composer()).toHaveFocus();
  });

  it("keeps the draft until clearing is confirmed and returns focus to the composer", () => {
    renderPanel();
    fireEvent.change(composer(), { target: { value: "Keep this" } });
    const newChat = screen.getByRole("button", { name: "New chat" });
    fireEvent.click(newChat);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(composer()).toHaveValue("Keep this");
    fireEvent.click(newChat);
    fireEvent.click(screen.getByRole("button", { name: "Clear chat" }));
    expect(composer()).toHaveValue("");
    expect(composer()).toHaveFocus();
  });

  it("attaches a selected image to the draft and lets the user remove it", async () => {
    const { container } = renderPanel();
    const input = container.querySelector('input[type="file"]')!;
    const image = new File(["test"], "example.png", { type: "image/png" });
    fireEvent.change(input, { target: { files: [image] } });

    const remove = await screen.findByRole("button", { name: "Remove example.png" });
    expect(screen.getByRole("button", { name: "Send message" })).toBeEnabled();
    fireEvent.click(remove);
    expect(screen.getByRole("button", { name: "Send message" })).toBeDisabled();
    expect(startAgentRun).not.toHaveBeenCalled();
  });

  it("preserves the image draft and explains how to switch a text-only model", async () => {
    getAgentStore().trigger.setModel({ model: "test/text" });
    const { container } = renderPanel();
    const input = container.querySelector('input[type="file"]')!;
    const image = new File(["test"], "example.png", { type: "image/png" });
    fireEvent.change(input, { target: { files: [image] } });
    await screen.findByRole("button", { name: "Remove example.png" });

    const send = screen.getByRole("button", { name: "Send message" });
    expect(send).toBeDisabled();
    expect(send).toHaveAccessibleDescription(/Choose a model that accepts images/);
    fireEvent.keyDown(composer(), { key: "Enter" });
    expect(startAgentRun).not.toHaveBeenCalled();
    act(() => getAgentStore().trigger.setModel({ model: DEFAULT_AGENT_MODEL }));
    expect(send).toBeEnabled();
  });

  it("does not offer live shortcuts or attachments during replay", () => {
    metadata.isPlaying = true;
    renderPanel();
    expect(screen.queryByRole("button", { name: "Explain App.tsx" })).toBeNull();
    expect(screen.getByRole("button", { name: "Attach images" })).toBeDisabled();
  });
});

describe("AgentPanel composer focus", () => {
  it("keeps focus in the composer after Send and makes it read-only while the run is busy", () => {
    renderPanel();
    fireEvent.change(composer(), { target: { value: "Add a footer" } });
    const send = screen.getByRole("button", { name: "Send message" });
    send.focus();

    fireEvent.click(send);

    expect(composer()).toHaveFocus();
    expect(composer()).toHaveAttribute("readonly");
    expect(composer()).toBeEnabled();
    expect(screen.getByRole("button", { name: "Stop agent" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send message" })).not.toBeInTheDocument();
  });

  it("keeps focus in the composer when Enter sends", () => {
    renderPanel();
    fireEvent.change(composer(), { target: { value: "Add a footer" } });
    composer().focus();

    fireEvent.keyDown(composer(), { key: "Enter" });

    expect(composer()).toHaveFocus();
    expect(composer()).toHaveAttribute("readonly");
  });

  it("does not send on the Enter that commits an IME composition", () => {
    renderPanel();
    fireEvent.change(composer(), { target: { value: "Add a footer" } });

    const isDefaultAllowed = fireEvent.keyDown(composer(), { key: "Enter", isComposing: true });
    // Safari's Enter that commits a composition comes after compositionend.
    const isSafariDefaultAllowed = fireEvent.keyDown(composer(), { key: "Enter", keyCode: 229 });

    expect(isDefaultAllowed).toBe(true);
    expect(isSafariDefaultAllowed).toBe(true);
    expect(startAgentRun).not.toHaveBeenCalled();
    expect(composer()).toHaveValue("Add a footer");
    expect(composer()).not.toHaveAttribute("readonly");
  });

  it("moves focus to the composer on Stop", () => {
    renderPanel();
    fireEvent.change(composer(), { target: { value: "Add a footer" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    const stop = screen.getByRole("button", { name: "Stop agent" });
    stop.focus();

    fireEvent.click(stop);
    endRun();

    expect(composer()).toHaveFocus();
    expect(composer()).not.toHaveAttribute("readonly");
  });

  it("brings focus back to the composer when the run ends while Stop is focused", () => {
    renderPanel();
    fireEvent.change(composer(), { target: { value: "Add a footer" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    screen.getByRole("button", { name: "Stop agent" }).focus();

    endRun();

    expect(composer()).toHaveFocus();
  });

  it("leaves focus alone when the run ends while the user is elsewhere", () => {
    renderPanel();
    fireEvent.change(composer(), { target: { value: "Add a footer" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    const settings = screen.getByRole("button", { name: "Open agent settings" });
    settings.focus();

    endRun();

    expect(settings).toHaveFocus();
  });

  it("does not take focus when it mounts", () => {
    renderPanel();

    expect(document.body).toHaveFocus();
  });

  it("ignores pasted images while a run is busy", () => {
    renderPanel();
    fireEvent.change(composer(), { target: { value: "Add a footer" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    const image = new File(["x"], "shot.png", { type: "image/png" });

    // The panel takes over (prevents) a paste only when it attaches the images.
    const isPasteLeftAlone = fireEvent.paste(composer(), {
      clipboardData: { items: [], files: [image] },
    });

    expect(isPasteLeftAlone).toBe(true);
    expect(getAgentStore().getSnapshot().context.draftImages).toHaveLength(0);
  });
});

describe("AgentPanel tool permission", () => {
  function askPermission() {
    renderPanel();
    fireEvent.change(composer(), { target: { value: "Run the tests" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    act(() =>
      getAgentSessionStore().trigger.enqueue({
        item: { id: 7, request: { toolName: "bash", summary: "npm test" } },
      }),
    );
  }

  it("announces the request as an alert", () => {
    askPermission();

    expect(screen.getByRole("alert")).toHaveTextContent("Allow bash to run this command?");
  });

  it.each([
    ["Allow", true],
    ["Deny", false],
  ])("moves focus to the composer after %s", (name, approved) => {
    askPermission();
    const answer = screen.getByRole("button", { name });
    answer.focus();

    fireEvent.click(answer);

    expect(resolveConfirmation).toHaveBeenCalledWith(7, approved);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(composer()).toHaveFocus();
  });
});

describe("AgentPanel status announcements", () => {
  const setStatus = (status: ChatStatus) =>
    act(() => getAgentStore().trigger.applyDelta({ delta: { k: "status", status } }));
  const runStatus = () => screen.getAllByRole("status")[0];

  it("announces run progress in one status region and leaves errors to the error alert", () => {
    renderPanel();
    const region = runStatus();
    expect(region).toBeEmptyDOMElement();

    setStatus("streaming");
    expect(runStatus()).toBe(region);
    expect(region).toHaveTextContent("Agent is working");
    expect(screen.queryByLabelText("Agent is working")).toBeNull();

    setStatus("waiting-confirmation");
    expect(region).toHaveTextContent("The agent needs your permission to run a command");

    setStatus("done");
    expect(region).toHaveTextContent("Agent finished");

    setStatus("error");
    expect(region).toBeEmptyDOMElement();
  });

  it("stays silent while a lesson replays", () => {
    metadata.isPlaying = true;
    act(() =>
      getAgentStore().trigger.applyReplaySnapshot({ snapshot: { items: [], status: "streaming" } }),
    );
    renderPanel();

    expect(screen.getByText("Streaming…")).toBeInTheDocument();
    expect(runStatus()).toBeEmptyDOMElement();
  });

  it("announces attachment errors in a status region that is always there", () => {
    act(() =>
      getAgentStore().trigger.addDraftImages({
        images: Array.from({ length: MAX_CHAT_IMAGES }, (_, index) => ({
          id: `image-${index}`,
          dataUrl: "data:image/png;base64,AA==",
          mimeType: "image/png",
        })),
      }),
    );
    renderPanel();
    const [, attachmentStatus] = screen.getAllByRole("status");
    expect(attachmentStatus).toBeEmptyDOMElement();
    const image = new File(["x"], "shot.png", { type: "image/png" });

    fireEvent.paste(composer(), { clipboardData: { items: [], files: [image] } });

    expect(attachmentStatus).toHaveTextContent(`You can attach up to ${MAX_CHAT_IMAGES} images.`);
  });
});

describe("AgentPanel transcript", () => {
  it("says who wrote each message and marks tool calls and their output", () => {
    metadata.isPlaying = true;
    act(() =>
      getAgentStore().trigger.applyReplaySnapshot({
        snapshot: {
          status: "done",
          items: [
            { kind: "message", id: "m1", role: "user", text: "Run the tests" },
            {
              kind: "tool_call",
              id: "t1",
              callId: "c1",
              name: "bash",
              arguments: '{"command":"npm test"}',
            },
            { kind: "tool_result", id: "r1", callId: "c1", output: "1 passed" },
            { kind: "tool_call", id: "t2", callId: "c2", name: "read", arguments: "{}" },
            { kind: "tool_result", id: "r2", callId: "c2", output: "No such file", isError: true },
            { kind: "message", id: "m2", role: "assistant", text: "All tests pass." },
          ],
        },
      }),
    );
    renderPanel();

    expect(screen.getByText("Run the tests").parentElement).toHaveTextContent(
      "You said: Run the tests",
    );
    expect(screen.getByText("All tests pass.").parentElement).toHaveTextContent(
      "Agent: All tests pass.",
    );
    expect(screen.getByText("npm test").parentElement).toHaveTextContent("Tool call: bashnpm test");
    expect(screen.getByText("1 passed").parentElement).toHaveTextContent("Tool output: 1 passed");
    expect(screen.getByText("No such file").parentElement).toHaveTextContent(
      "Tool error: No such file",
    );
    for (const prefix of ["You said:", "Agent:", "Tool call:", "Tool output:", "Tool error:"]) {
      for (const label of screen.getAllByText(prefix)) {
        expect(label).toHaveClass("sr-only");
      }
    }
  });
});

describe("AgentPanel conversation region", () => {
  it("is a named region the keyboard can focus to scroll the transcript", () => {
    renderPanel();

    const conversation = screen.getByRole("region", { name: "Agent conversation" });
    expect(conversation).toHaveAttribute("tabindex", "0");
    expect(conversation).toHaveTextContent("Ask the agent to build or fix something");
    conversation.focus();
    expect(conversation).toHaveFocus();
  });
});

describe("AgentPanel transcript scrolling", () => {
  // jsdom does no layout: give the region a fixed viewport and a content height
  // the test can grow, and a scrollTop that keeps what is written to it.
  function stubRegionLayout(region: HTMLElement, layout: { scrollHeight: number }) {
    let scrollTop = 0;
    Object.defineProperty(region, "clientHeight", { configurable: true, get: () => 200 });
    Object.defineProperty(region, "scrollHeight", {
      configurable: true,
      get: () => layout.scrollHeight,
    });
    Object.defineProperty(region, "scrollTop", {
      configurable: true,
      get: () => scrollTop,
      set: (value: number) => {
        scrollTop = value;
      },
    });
  }

  const applyDelta = (
    delta: Parameters<ReturnType<typeof getAgentStore>["trigger"]["applyDelta"]>[0]["delta"],
  ) => act(() => getAgentStore().trigger.applyDelta({ delta }));

  function streamAnswer(prev: string, next: string) {
    const delta = createContentDelta(prev, next);
    if (!delta) throw new Error("expected a content delta");
    applyDelta({ k: "content", delta });
  }

  function renderStreamingTranscript() {
    applyDelta({ k: "message_start", id: "a1", role: "assistant" });
    streamAnswer("", "First line");
    renderPanel();
    const region = screen.getByRole("region", { name: "Agent conversation" });
    const layout = { scrollHeight: 1000 };
    stubRegionLayout(region, layout);
    return { region, layout };
  }

  function scrollTo(region: HTMLElement, top: number) {
    region.scrollTop = top;
    fireEvent.scroll(region);
  }

  // Every streamed token makes a new items array; the transcript used to be
  // scrolled to its end on each one, pulling a reader back down mid-run.
  it("leaves the reader where they are when they have scrolled up", () => {
    const { region, layout } = renderStreamingTranscript();
    scrollTo(region, 100);

    layout.scrollHeight = 1100;
    streamAnswer("First line", "First line and more");

    expect(region.scrollTop).toBe(100);
  });

  it("follows new output while the reader is at the bottom", () => {
    const { region, layout } = renderStreamingTranscript();
    scrollTo(region, 800);

    layout.scrollHeight = 1100;
    streamAnswer("First line", "First line and more");

    expect(region.scrollTop).toBe(1100);
  });

  it("goes back to the bottom when the user sends a new message", () => {
    const { region, layout } = renderStreamingTranscript();
    scrollTo(region, 100);

    layout.scrollHeight = 1100;
    applyDelta({ k: "message_start", id: "u2", role: "user" });

    expect(region.scrollTop).toBe(1100);
  });
});

describe("AgentPanel retry", () => {
  // The observers decide whether capture_preview may return a screenshot, from
  // the model they were built for. Retry used to reuse the ones built at Send,
  // so after a model switch the image gate followed the old model.
  it("retries with observers built for the model selected now", async () => {
    act(() => getAgentStore().trigger.setModel({ model: "test/send-model" }));
    renderPanel();
    fireEvent.change(composer(), { target: { value: "Add a footer" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    endRun();
    act(() => {
      getAgentStore().trigger.setModel({ model: "test/retry-model" });
      getAgentStore().trigger.setError({ message: "Provider unavailable" });
      getAgentSessionStore().trigger.setCanRetry({ canRetry: true });
    });

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(retryAgentRun).toHaveBeenCalledTimes(1);
    const observers = vi.mocked(retryAgentRun).mock.calls[0]?.[0].observers;
    await expect(observers?.capturePreviewScreenshot?.()).rejects.toThrow(
      "test/retry-model does not advertise image input support",
    );
  });
});

describe("AgentPanel API key hint", () => {
  it("explains why Send is disabled when there is no API key", () => {
    getAgentCredentialStore().trigger.clear();
    renderPanel();

    const send = screen.getByRole("button", { name: "Send message" });
    expect(send).toBeDisabled();
    expect(send).toHaveAccessibleDescription(
      "Add an OpenRouter API key in agent settings to send messages.",
    );
  });

  it("shows no hint once a key is set", () => {
    renderPanel();

    expect(screen.getByRole("button", { name: "Send message" })).not.toHaveAccessibleDescription(
      /OpenRouter/,
    );
    expect(screen.queryByText(/Add an OpenRouter API key/)).toBeNull();
  });

  it("shows no hint during lesson replay", () => {
    getAgentCredentialStore().trigger.clear();
    metadata.isPlaying = true;
    renderPanel();

    expect(screen.queryByText(/Add an OpenRouter API key/)).toBeNull();
  });
});
