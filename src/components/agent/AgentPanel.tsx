import { useContext, useEffect, useId, useRef, useState } from "react";
import { useSelector } from "@xstate/store-react";
import { ArrowUp, ChevronDown, ImagePlus, Square } from "lucide-react";
import { WorkspaceStoreContext } from "../../contexts/WorkspaceContext";
import {
  getAgentStore,
  selectDraft,
  selectDraftImages,
  selectError,
  selectItems,
  selectModel,
  selectReplaySnapshot,
  selectStatus,
} from "../../agent/agentStore";
import { getAgentCredentialStore, selectApiKey } from "../../agent/credentials";
import {
  getAgentSessionStore,
  clearAgentRetry,
  retryAgentRun,
  resolveConfirmation,
  selectCanRetry,
  selectIsRunning,
  selectPending,
  startAgentRun,
  stopAgentRun,
  synchronizeAgentWorkspace,
} from "../../agent/agentSession";
import {
  CHAT_IMAGE_ACCEPT,
  createChatImage,
  getClipboardImageFiles,
  MAX_CHAT_IMAGES,
} from "../../agent/imageAttachments";
import { useNextEditorActions, useNextEditorMetadata } from "../../hooks/useNextEditorContext";
import { useWorkspaceLoadVersion, useWorkspaceProjectId } from "../../hooks/useWorkspace";
import { isImeComposingKey } from "../../utils/keyboardPlatform";
import { createChatCheckpoint } from "../../agent/chatRecording";
import { dockContentSizeClassName } from "../terminalPanel/runtimeDockHelpers";
import HoverRing from "../hoverRing/HoverRing";
import AgentErrorNotice from "./AgentErrorNotice";
import AgentSettingsDialog, { type SettingsTarget } from "./AgentSettingsDialog";
import AgentToolbar from "./AgentToolbar";
import AgentWelcome from "./AgentWelcome";
import TranscriptItem from "./AgentTranscript";
import DraftImageStrip from "./DraftImageStrip";
import ToolConfirmationCard from "./ToolConfirmationCard";
import { useAgentObservers } from "./useAgentObservers";
import { useOpenRouterModelCatalog } from "./useOpenRouterModelCatalog";

// How close to the bottom (px) the transcript must be to keep following new output.
const TRANSCRIPT_PIN_THRESHOLD_PX = 48;

function AgentPanel({ isFullHeight = false }: { isFullHeight?: boolean }) {
  const workspaceStore = useContext(WorkspaceStoreContext);
  const agentStore = getAgentStore();
  const credentialStore = getAgentCredentialStore();
  const sessionStore = getAgentSessionStore();
  const { handleChatEvent } = useNextEditorActions();
  const { isPlaying, isRecording } = useNextEditorMetadata((m) => ({
    isPlaying: m.isPlaying,
    isRecording: m.isRecording,
  }));
  // With the load version, the workspace boundary the conversation is bound to: a
  // zip import or starter swap changes the project id without a load.
  const workspaceLoadVersion = useWorkspaceLoadVersion();
  const workspaceProjectId = useWorkspaceProjectId();

  const liveItems = useSelector(agentStore, (s) => selectItems(s.context));
  const liveStatus = useSelector(agentStore, (s) => selectStatus(s.context));
  const liveDraft = useSelector(agentStore, (s) => selectDraft(s.context));
  const liveDraftImages = useSelector(agentStore, (s) => selectDraftImages(s.context));
  const replaySnapshot = useSelector(agentStore, (s) => selectReplaySnapshot(s.context));
  const error = useSelector(agentStore, (s) => selectError(s.context));
  const model = useSelector(agentStore, (s) => selectModel(s.context));
  const apiKey = useSelector(credentialStore, (s) => selectApiKey(s.context));
  // Run state lives in the session singleton (not this component), so it survives the
  // dock tab switches / collapses that mount and unmount this panel — see agentSession.ts.
  const isRunning = useSelector(sessionStore, (s) => selectIsRunning(s.context));
  const pending = useSelector(sessionStore, (s) => selectPending(s.context));
  const canRetry = useSelector(sessionStore, (s) => selectCanRetry(s.context));

  // While replaying a recording (and not live-recording over it), render the folded
  // chat track instead of the live agent store. A recording with no agent activity
  // shows an empty panel (fall back to `[]`, not the live conversation).
  const isReplayActive = isPlaying && !isRecording;
  const items = isReplayActive ? (replaySnapshot?.items ?? []) : liveItems;
  const status = isReplayActive ? (replaySnapshot?.status ?? "idle") : liveStatus;
  const promptInput = isReplayActive ? (replaySnapshot?.draft ?? "") : liveDraft;
  const promptImages = isReplayActive ? [] : liveDraftImages;

  const [settingsTarget, setSettingsTarget] = useState<SettingsTarget | null>(null);
  const [keyDraft, setKeyDraft] = useState("");
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [modelQuery, setModelQuery] = useState("");
  const transcriptRef = useRef<HTMLDivElement>(null);
  // Whether the transcript follows new output. Cleared when the reader scrolls
  // up, so a streamed token no longer pulls them back down mid-run.
  const pinnedToBottomRef = useRef(true);
  const messageInputRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const keyHintId = useId();
  const modelHintId = useId();
  const activeConfirmation = isReplayActive ? null : (pending[0] ?? null);
  const wasRecordingRef = useRef(false);

  useEffect(() => {
    if (!workspaceStore || isReplayActive) {
      return;
    }

    if (synchronizeAgentWorkspace(workspaceStore)) {
      handleChatEvent({ k: "reset" });
    }
  }, [handleChatEvent, isReplayActive, workspaceLoadVersion, workspaceProjectId, workspaceStore]);

  // Seed recording with the complete conversation that is already visible.
  // Subsequent changes are captured as deltas.
  useEffect(() => {
    if (isRecording && !wasRecordingRef.current) {
      handleChatEvent({ k: "checkpoint", state: createChatCheckpoint(agentStore) });
    }
    wasRecordingRef.current = isRecording;
  }, [agentStore, handleChatEvent, isRecording]);

  // Every streamed token is a new items array. Scrolls the region itself, not
  // scrollIntoView, so the page and dock around it never move.
  useEffect(() => {
    const transcript = transcriptRef.current;
    if (!transcript) return;
    const last = items.at(-1);
    // A new chat, or the user's own message, brings the reader back to the end.
    if (items.length === 0 || (last?.kind === "message" && last.role === "user")) {
      pinnedToBottomRef.current = true;
    }
    if (activeConfirmation || ((items.length || error) && pinnedToBottomRef.current)) {
      transcript.scrollTop = transcript.scrollHeight;
    }
  }, [items, activeConfirmation, error, isFullHeight]);

  // Called after the effects above so its fetch effect keeps its place in their order.
  const modelCatalog = useOpenRouterModelCatalog(settingsTarget !== null);

  // Reflects the actual live run (for Send/Stop + read-only input); the status label/
  // spinner below tracks the displayed status, which during replay is the recorded one.
  const isBusy = isRunning;

  // When a run settles on its own, Stop is swapped back for Send. If Stop had focus
  // it went to the body with it, so bring the keyboard user back to the composer.
  // Only on the busy → idle edge, never on mount, and only when focus was lost.
  const wasBusyRef = useRef(isBusy);
  useEffect(() => {
    const wasBusy = wasBusyRef.current;
    wasBusyRef.current = isBusy;
    if (wasBusy && !isBusy && document.activeElement === document.body) {
      messageInputRef.current?.focus();
    }
  }, [isBusy]);

  const isKeyHintShown = !apiKey && !isReplayActive;
  const hasDraft = Boolean(promptInput || promptImages.length);
  const showWelcome =
    !isReplayActive &&
    !items.length &&
    !error &&
    !isBusy &&
    !activeConfirmation &&
    (isFullHeight || (!promptImages.length && !attachmentError));
  const selectedModelOption = modelCatalog.modelOptions.find((option) => option.id === model);
  const selectedModelLabel = selectedModelOption?.label ?? model;
  const textOnly = promptImages.length > 0 && selectedModelOption?.supportsImages === false;
  const canSend = Boolean(
    (promptInput.trim() || promptImages.length) &&
    apiKey &&
    workspaceStore &&
    !isBusy &&
    !isReplayActive &&
    !textOnly,
  );
  const observers = useAgentObservers(
    selectedModelLabel,
    selectedModelOption?.supportsImages ?? false,
  );

  const applyDraft = (text: string) => {
    const delta = { k: "draft", text } as const;
    agentStore.trigger.applyDelta({ delta });
    handleChatEvent(delta);
  };

  const handleSubmit = () => {
    if (!canSend || !workspaceStore) return;
    const prompt = promptInput.trim();
    const images = promptImages;
    applyDraft("");
    agentStore.trigger.clearDraftImages();
    setAttachmentError(null);
    void startAgentRun({
      apiKey,
      model,
      workspace: workspaceStore,
      prompt,
      images,
      handleChatEvent,
      observers,
    });
    // Starting the run swaps Send for Stop; keep focus in the (now read-only)
    // composer instead of letting it fall to the body with the unmounted button.
    messageInputRef.current?.focus();
  };

  const handleStop = () => {
    stopAgentRun();
    messageInputRef.current?.focus();
  };

  const handleRetry = () => {
    if (isBusy || !canRetry || !apiKey || !workspaceStore || isReplayActive) {
      return;
    }
    void retryAgentRun({ apiKey, model, workspace: workspaceStore, observers });
  };

  const handleNewChat = () => {
    if (isBusy || isReplayActive) {
      return;
    }
    agentStore.trigger.reset();
    handleChatEvent({ k: "reset" });
    clearAgentRetry();
    setAttachmentError(null);
    messageInputRef.current?.focus();
  };

  const attachImages = async (files: File[]) => {
    if (isBusy || isReplayActive || !files.length) return;
    const availableSlots = MAX_CHAT_IMAGES - agentStore.getSnapshot().context.draftImages.length;
    if (availableSlots <= 0) {
      setAttachmentError(`You can attach up to ${MAX_CHAT_IMAGES} images.`);
      return;
    }
    // Worked out before the try: the React Compiler skips a whole component
    // that has a conditional inside a try block.
    const truncationNotice =
      files.length > availableSlots
        ? `Only the first ${availableSlots} images were attached.`
        : null;

    try {
      const images = await Promise.all(files.slice(0, availableSlots).map(createChatImage));
      const latestSlots = MAX_CHAT_IMAGES - agentStore.getSnapshot().context.draftImages.length;
      agentStore.trigger.addDraftImages({ images: images.slice(0, latestSlots) });
      setAttachmentError(truncationNotice);
    } catch (error) {
      setAttachmentError(error instanceof Error ? error.message : String(error));
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // The Enter that commits an IME candidate (Burmese, CJK) belongs to the
    // composition, not the composer; sending on it would start a run with the
    // half-composed prompt.
    if (isImeComposingKey(event.nativeEvent)) return;
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSubmit();
    }
  };

  return (
    <>
      <div
        className={`@container relative flex ${dockContentSizeClassName(isFullHeight)} min-w-0 flex-col overflow-y-auto bg-[#15191f]`}
        data-cursor-replay-target="agent-panel"
      >
        {showWelcome ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,#6568ed1a,transparent_65%)]"
          >
            <div className="size-full bg-[radial-gradient(#a5b4fc29_0.75px,transparent_1px)] bg-size-[14px_14px] mask-[radial-gradient(ellipse_at_center,black,transparent_68%)]" />
          </div>
        ) : null}
        <AgentToolbar
          status={status}
          replay={isReplayActive}
          keyHintId={isKeyHintShown ? keyHintId : undefined}
          canReset={!isBusy && !isReplayActive && Boolean(items.length || hasDraft || error)}
          onNewChat={handleNewChat}
          onSettings={setSettingsTarget}
        />
        <div
          className={`relative flex min-h-0 flex-1 flex-col ${showWelcome && isFullHeight ? "justify-center pb-[4vh]" : ""}`}
        >
          {/* Scroll only the conversation. Commands requiring approval must also fit
              inside the short dock, with Stop still visible below them. */}
          <div
            ref={transcriptRef}
            tabIndex={0}
            role="region"
            aria-label="Agent conversation"
            onScroll={(event) => {
              const transcript = event.currentTarget;
              pinnedToBottomRef.current =
                transcript.scrollHeight - transcript.scrollTop - transcript.clientHeight <
                TRANSCRIPT_PIN_THRESHOLD_PX;
            }}
            className={`editor-scrollbar relative min-h-0 overflow-y-auto overscroll-contain focus-visible:outline-offset-[-2px] ${showWelcome && isFullHeight ? "mb-5" : "flex-1"}`}
          >
            {showWelcome ? (
              <AgentWelcome
                expanded={isFullHeight}
                onChoose={(draft) => {
                  applyDraft(promptInput ? `${promptInput}\n${draft}` : draft);
                  messageInputRef.current?.focus();
                }}
              />
            ) : (
              <div className="mx-auto flex w-full max-w-4xl flex-col gap-3 px-3 py-2 @lg:px-6">
                {items.map((item) => (
                  <TranscriptItem key={item.id} item={item} />
                ))}
                {error && !isReplayActive ? (
                  <AgentErrorNotice
                    error={error}
                    canRetry={canRetry}
                    isRetryDisabled={isBusy || !apiKey}
                    onRetry={handleRetry}
                  />
                ) : null}
                {activeConfirmation ? (
                  <ToolConfirmationCard
                    request={activeConfirmation.request}
                    onResolve={(approved) => {
                      resolveConfirmation(activeConfirmation.id, approved);
                      messageInputRef.current?.focus();
                    }}
                  />
                ) : null}
              </div>
            )}
          </div>

          <div className="mx-auto w-full max-w-4xl shrink-0 px-2 pt-2 pb-3 @sm:px-4 @lg:px-6 @lg:pb-4">
            <div className="rounded-2xl border border-[#394254] bg-[#1e232e] p-2 shadow-[0_6px_20px_#090c1326] transition-colors focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-400/15">
              <DraftImageStrip
                images={promptImages}
                onRemove={(id) => {
                  agentStore.trigger.removeDraftImage({ id });
                  setAttachmentError(null);
                  messageInputRef.current?.focus();
                }}
              />
              <textarea
                ref={messageInputRef}
                name="agent-message"
                autoComplete="off"
                value={promptInput}
                onChange={(event) => applyDraft(event.target.value)}
                onKeyDown={handleKeyDown}
                onPaste={(event) => {
                  if (isBusy || isReplayActive) return;
                  const files = getClipboardImageFiles(event.clipboardData);
                  if (!files.length) return;
                  event.preventDefault();
                  void attachImages(files);
                }}
                disabled={isReplayActive}
                readOnly={isBusy}
                aria-label="Message the agent"
                placeholder={
                  isReplayActive ? "Lesson replay" : "Ask a question or describe a change…"
                }
                rows={2}
                className={`editor-scrollbar block field-sizing-content w-full resize-none bg-transparent px-1.5 py-1 text-sm leading-5 text-slate-100 outline-none placeholder:text-slate-400 read-only:cursor-wait disabled:cursor-not-allowed disabled:opacity-60 ${isFullHeight ? "min-h-14 max-h-40" : "min-h-10 max-h-16"}`}
              />
              <div role="status">
                {textOnly ? (
                  <p id={modelHintId} className="px-2 py-1 text-xs text-amber-300">
                    Choose a model that accepts images or remove the attachments.
                  </p>
                ) : null}
                {attachmentError ? (
                  <p className="px-2 py-1 text-xs text-amber-300">{attachmentError}</p>
                ) : null}
              </div>
              <div className="mt-1 flex items-center gap-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  hidden
                  multiple
                  accept={CHAT_IMAGE_ACCEPT}
                  onChange={(event) => {
                    void attachImages(Array.from(event.target.files ?? []));
                    event.target.value = "";
                    messageInputRef.current?.focus();
                  }}
                />
                <button
                  type="button"
                  aria-label="Attach images"
                  title="Attach images"
                  disabled={isBusy || isReplayActive}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/5 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ImagePlus size={17} aria-hidden="true" />
                  <HoverRing />
                </button>
                <span className="h-3.5 w-px shrink-0 bg-white/15" />
                <button
                  type="button"
                  onClick={() => setSettingsTarget("model")}
                  disabled={isReplayActive}
                  aria-haspopup="dialog"
                  className="inline-flex h-8 min-w-0 items-center gap-1.5 rounded-lg px-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                  title="Choose agent model"
                >
                  <span className="truncate">{selectedModelLabel}</span>
                  <ChevronDown size={14} aria-hidden="true" className="shrink-0 text-slate-400" />
                  <HoverRing />
                </button>
                <span className="ml-auto" />
                {promptInput && !isReplayActive && !isBusy ? (
                  <span className="mr-2 hidden shrink-0 text-[11px] text-slate-400 @lg:inline">
                    Shift + Enter for a new line
                  </span>
                ) : null}
                {/* Keep distinct keys so Stop is unmounted when the run finishes. */}
                {isBusy && !isReplayActive ? (
                  <button
                    key="stop"
                    type="button"
                    onClick={handleStop}
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-rose-400/15 text-rose-200 transition-colors hover:bg-rose-400/25"
                    aria-label="Stop agent"
                    title="Stop agent"
                  >
                    <Square size={13} fill="currentColor" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    key="send"
                    type="button"
                    onClick={handleSubmit}
                    disabled={!canSend}
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-indigo-300 text-slate-950 transition-colors hover:bg-indigo-200 disabled:cursor-not-allowed disabled:bg-[#343d50] disabled:text-slate-400"
                    aria-label="Send message"
                    aria-describedby={
                      isKeyHintShown ? keyHintId : textOnly ? modelHintId : undefined
                    }
                    title="Send message"
                  >
                    <ArrowUp size={18} strokeWidth={2.5} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {settingsTarget ? (
        <AgentSettingsDialog
          target={settingsTarget}
          modelCatalog={modelCatalog}
          modelQuery={modelQuery}
          onModelQueryChange={setModelQuery}
          keyDraft={keyDraft}
          onKeyDraftChange={setKeyDraft}
          onClose={() => {
            setSettingsTarget(null);
            // Saving removes the Add key button that opened this dialog.
            if (settingsTarget === "key" && apiKey) messageInputRef.current?.focus();
          }}
        />
      ) : null}
    </>
  );
}

export default AgentPanel;
