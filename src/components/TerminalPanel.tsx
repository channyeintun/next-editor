import { useEffect, useId, useRef, useState } from "react";
import { useSelector } from "@xstate/store-react";
import { Diamond, LoaderCircle, Plus, Settings, SquareTerminal, X } from "lucide-react";
import AgentMark from "./agent/AgentMark";
import AgentPanel from "./agent/AgentPanel";
import RunnerSettingsDialog from "./terminalPanel/RunnerSettingsDialog";
import RuntimeDockHeader, { type RuntimeDockTabConfig } from "./terminalPanel/RuntimeDockHeader";
import { useRuntimePanelStore } from "../contexts/RuntimePanelStoreContext";
import { isRuntimeBusy } from "../runtime/node/types";
import {
  selectConsoleLines,
  selectIsSettingsOpen,
  selectTerminalScrollLines,
  setTerminalScrollLineIfChanged,
} from "../stores/runtimePanelStore";
import XtermTerminal from "./XtermTerminal";
import HoverRing from "./hoverRing/HoverRing";
import { useNextEditorMetadata } from "../hooks/useNextEditorContext";
import { useRuntimeDockLayout } from "../hooks/useRuntimeDockLayout";
import {
  useNodeRuntimeActions,
  useNodeRuntimeMetadata,
  useNodeRuntimeOutput,
} from "../hooks/useNodeRuntime";
import { useNextEditorActions } from "../hooks/useNextEditorContext";
import type {
  RuntimeDockTab,
  RuntimeRecordingSnapshot,
  RuntimeTerminalScrollLines,
} from "../types/runtime";
import {
  ANSI,
  COMMAND_BAR_TARGETS,
  colorizeTaggedLine,
  describeRunnerOutput,
  dockContentSizeClassName,
  dockRootSizeClassName,
  dockTabStateClassName,
} from "./terminalPanel/runtimeDockHelpers";
import { useRuntimeDockRecording } from "./terminalPanel/useRuntimeDockRecording";
import { formatPreviewConsoleLine } from "../utils/iframeConsoleBridge";

const DEFAULT_CONSOLE_LINES: string[] = [];
const RUNTIME_PANEL_BG = "bg-[#15191f]";
const RUNTIME_COMMAND_BAR_CLASS =
  "flex min-h-15.5 items-center justify-between border-b border-[#11151d] bg-[#191d25] px-4 py-3";
const RUNTIME_COMMAND_TEXT_CLASS = "truncate font-mono text-[13px] font-semibold text-slate-300";

function pickNodeRuntimePrefixColor(prefix: string): string {
  const normalizedPrefix = prefix.toLowerCase();

  if (normalizedPrefix.includes("error")) {
    return ANSI.red;
  }
  if (normalizedPrefix.startsWith("[runtime")) {
    return ANSI.cyan;
  }
  if (normalizedPrefix.startsWith("[preview")) {
    return ANSI.yellow;
  }
  if (normalizedPrefix.startsWith("[command")) {
    return ANSI.green;
  }
  return ANSI.blue;
}

function decorateConsoleLine(line: string): string {
  return colorizeTaggedLine(line, /^\[[^\]]+\]/, pickNodeRuntimePrefixColor);
}

interface RuntimeEventState {
  activeTab: RuntimeDockTab;
  isCollapsed: boolean;
  isFullHeight: boolean;
  isSettingsOpen: boolean;
  status: string;
  previewUrl: string | null;
  previewPort: number | null;
  errorMessage: string | null;
  consoleLines: string[];
  terminalSessions: RuntimeRecordingSnapshot["terminalSessions"];
  activeTerminalSessionId: string | null;
  terminalScrollLines: RuntimeTerminalScrollLines;
  latestPreviewMessage: RuntimeRecordingSnapshot["latestPreviewMessage"];
  latestLifecycleEvent: RuntimeRecordingSnapshot["latestLifecycleEvent"];
}

const DOCK_TABS: RuntimeDockTabConfig[] = [
  {
    id: "runner",
    label: "Runner",
    icon: <Diamond size={16} />,
  },
  {
    id: "console",
    label: "Console",
    icon: <SquareTerminal size={16} />,
  },
  {
    id: "agent",
    label: "Agent",
    icon: <AgentMark size={17} />,
  },
];

function TerminalPanel() {
  const {
    store: runtimePanelStore,
    consoleAppender: consoleAppenderRef,
    consoleOpener: consoleOpenerRef,
  } = useRuntimePanelStore();
  const layout = useRuntimeDockLayout();
  const {
    activeTab,
    isCollapsed,
    isFullHeight,
    recordedRuntimeSnapshot,
    isPlaybackSnapshotActive,
    displayActiveTab,
    displayIsCollapsed,
    fillsColumn,
  } = layout;
  const isSettingsOpen = useSelector(runtimePanelStore, (s) => selectIsSettingsOpen(s.context));
  const consoleLines = useSelector(runtimePanelStore, (s) => selectConsoleLines(s.context));
  const terminalScrollLines = useSelector(runtimePanelStore, (s) =>
    selectTerminalScrollLines(s.context),
  );
  const setActiveTab = (tab: RuntimeDockTab) => runtimePanelStore.trigger.setActiveTab({ tab });
  const setIsCollapsed = (collapsed: boolean) =>
    runtimePanelStore.trigger.setIsCollapsed({ collapsed });
  const setIsSettingsOpen = (open: boolean) =>
    runtimePanelStore.trigger.setIsSettingsOpen({ open });
  const [isCreatingTerminal, setIsCreatingTerminal] = useState(false);
  const terminalExitHintId = useId();
  const { handleRuntimeEvent } = useNextEditorActions();
  const {
    closeTerminalSession,
    createTerminalSession,
    clearRunnerOutput,
    rerunRunner,
    resizeTerminal,
    sendTerminalInput,
    setActiveTerminalSession,
    startTerminalSession,
    updateRunnerConfig,
  } = useNodeRuntimeActions();
  const { activeTerminalSessionId, status, errorMessage, previewPort, previewUrl, runnerConfig } =
    useNodeRuntimeMetadata();
  const { lastOutput, terminalSessions, latestLifecycleEvent, latestPreviewMessage } =
    useNodeRuntimeOutput();
  const { currentRecording, isRecording } = useNextEditorMetadata();
  const displayIsSettingsOpen = isPlaybackSnapshotActive
    ? (recordedRuntimeSnapshot?.isSettingsOpen ?? false)
    : isSettingsOpen;
  const recordableActiveTab = activeTab;
  const runtimeStatus = recordedRuntimeSnapshot?.status ?? status;
  const recordedOutput = recordedRuntimeSnapshot?.lastOutput ?? null;
  const effectiveErrorMessage = isPlaybackSnapshotActive
    ? (recordedRuntimeSnapshot?.errorMessage ?? null)
    : errorMessage;
  const effectiveConsoleLines = !isPlaybackSnapshotActive
    ? consoleLines
    : recordedRuntimeSnapshot?.consoleLines?.length
      ? recordedRuntimeSnapshot.consoleLines
      : DEFAULT_CONSOLE_LINES;
  const effectiveTerminalSessions = isPlaybackSnapshotActive
    ? (recordedRuntimeSnapshot?.terminalSessions ?? [])
    : terminalSessions;
  const effectiveTerminalScrollLines = isPlaybackSnapshotActive
    ? (recordedRuntimeSnapshot?.terminalScrollLines ?? {})
    : terminalScrollLines;
  const effectiveActiveTerminalSessionId =
    (isPlaybackSnapshotActive
      ? recordedRuntimeSnapshot?.activeTerminalSessionId
      : activeTerminalSessionId) ||
    effectiveTerminalSessions[0]?.id ||
    null;
  const effectiveTerminalOutput =
    effectiveTerminalSessions.find((session) => session.id === effectiveActiveTerminalSessionId)
      ?.output ?? null;
  const previousPreviewMessageIdRef = useRef<number | null>(null);

  const appendConsoleLine = (message: string) => {
    const nextMessage = message.trim();

    if (!nextMessage) {
      return;
    }

    const current = runtimePanelStore.getSnapshot().context.consoleLines;
    if (current[current.length - 1] === nextMessage) {
      return;
    }

    runtimePanelStore.trigger.setConsoleLines({
      consoleLines: [...current.slice(-24), nextMessage],
    });
  };

  useEffect(() => {
    consoleAppenderRef.current = (message) => {
      if (isPlaybackSnapshotActive) {
        return;
      }

      appendConsoleLine(message);
    };

    return () => {
      consoleAppenderRef.current = null;
    };
  }, [appendConsoleLine, consoleAppenderRef, isPlaybackSnapshotActive]);

  useEffect(() => {
    consoleOpenerRef.current = () => {
      if (isPlaybackSnapshotActive) {
        return;
      }

      setIsCollapsed(false);
      setActiveTab("console");
    };

    return () => {
      consoleOpenerRef.current = null;
    };
  }, [consoleOpenerRef, isPlaybackSnapshotActive, setActiveTab, setIsCollapsed]);

  const updateTerminalScrollLine = (surfaceId: string | null, scrollLine: number) => {
    if (!surfaceId || isPlaybackSnapshotActive) {
      return;
    }

    setTerminalScrollLineIfChanged(runtimePanelStore, surfaceId, scrollLine);
  };

  useEffect(() => {
    if (isPlaybackSnapshotActive || !latestPreviewMessage) {
      return;
    }

    if (previousPreviewMessageIdRef.current === latestPreviewMessage.id) {
      return;
    }

    previousPreviewMessageIdRef.current = latestPreviewMessage.id;

    appendConsoleLine(
      formatPreviewConsoleLine(
        latestPreviewMessage.kind,
        latestPreviewMessage.pathname,
        latestPreviewMessage.text,
      ),
    );
  }, [appendConsoleLine, isPlaybackSnapshotActive, latestPreviewMessage]);

  const runtimeEventState: RuntimeEventState = {
    activeTab: recordableActiveTab,
    isCollapsed,
    // Part of the recorded snapshot and replayed on playback, so it has to be
    // one of the fields that can trigger a RUNTIME_EVENT on its own — otherwise
    // toggling full height alone never reaches the recorder.
    isFullHeight,
    isSettingsOpen,
    status,
    previewUrl: previewUrl ?? null,
    previewPort: previewPort ?? null,
    errorMessage,
    consoleLines,
    terminalSessions,
    activeTerminalSessionId,
    terminalScrollLines,
    // Recorded too (studio QA's no-errors gates read them), so a lone new message
    // must reach the recorder rather than wait for another field to change.
    latestPreviewMessage,
    latestLifecycleEvent,
  };

  useRuntimeDockRecording(runtimeEventState, {
    isRecording,
    isPlaybackSnapshotActive,
    currentRecording,
    handleRuntimeEvent,
    runtimePanelStore,
  });

  // `startTerminalSession` comes from the runtime provider's actions object. Its
  // identity follows the values its closure captures (the lesson type among
  // them), so it can change while the terminal tab stays open, and an effect
  // keyed on it alone would request a session again on each such change. The
  // ref keys the request on the switch to the terminal tab rather than on
  // function identity.
  const requestedTerminalSessionForTabRef = useRef(false);
  useEffect(() => {
    if (isPlaybackSnapshotActive || activeTab !== "terminal" || isCreatingTerminal) {
      if (activeTab !== "terminal") {
        requestedTerminalSessionForTabRef.current = false;
      }
      return;
    }

    if (requestedTerminalSessionForTabRef.current) {
      return;
    }
    requestedTerminalSessionForTabRef.current = true;

    void startTerminalSession();
  }, [activeTab, isCreatingTerminal, isPlaybackSnapshotActive, startTerminalSession]);

  const isBusy = isRuntimeBusy(runtimeStatus);

  const effectiveRunnerOutput = isPlaybackSnapshotActive ? recordedOutput : lastOutput;
  const consoleContent =
    effectiveConsoleLines.length === 0
      ? ""
      : effectiveConsoleLines.map(decorateConsoleLine).join("\n");

  const runnerCommand = runnerConfig.runCommand.trim() || "Runner disabled";
  const runnerOutput = describeRunnerOutput({
    output: effectiveRunnerOutput,
    errorMessage: effectiveErrorMessage,
    status: runtimeStatus,
  });
  const dockContentSizeClass = dockContentSizeClassName(fillsColumn);
  // Scroll lines are recorded and replayed as indexes into a terminal buffer
  // that holds exactly the (capped) output, so only a dock doing neither lets
  // older output stay in the scrollback.
  const keepScrolledOffOutput = !isRecording && !isPlaybackSnapshotActive;

  return (
    <>
      <div
        className={`flex flex-col overflow-hidden rounded-t-md bg-[#15191f] ${dockRootSizeClassName(
          fillsColumn,
        )}`}
        data-cursor-replay-target="runtime-dock"
        data-cursor-replay-scale="horizontal-edges"
      >
        <RuntimeDockHeader
          tabs={DOCK_TABS}
          activeTab={displayActiveTab}
          disabled={isPlaybackSnapshotActive}
          onSelectTab={setActiveTab}
          layout={layout}
          collapseToggleAttributes={{ "data-tour": "runner" }}
        >
          {effectiveTerminalSessions.map((session) => {
            const isActiveSession =
              displayActiveTab === "terminal" && session.id === effectiveActiveTerminalSessionId;

            return (
              <div
                key={session.id}
                className={`inline-flex items-center border-r border-[#11151d] text-xs font-medium transition-colors ${dockTabStateClassName(
                  isActiveSession,
                )}`}
              >
                <button
                  type="button"
                  aria-pressed={isActiveSession}
                  data-cursor-replay-target={`runtime-session:${session.id}`}
                  data-cursor-replay-scale="content"
                  disabled={isPlaybackSnapshotActive}
                  onClick={() => {
                    setActiveTab("terminal");
                    setActiveTerminalSession(session.id);
                  }}
                  className="px-4 py-3 disabled:cursor-default"
                >
                  {session.title}
                </button>
                <button
                  type="button"
                  disabled={isPlaybackSnapshotActive}
                  onClick={(event) => {
                    event.stopPropagation();
                    closeTerminalSession(session.id);

                    if (activeTab === "terminal" && effectiveTerminalSessions.length === 1) {
                      setActiveTab("runner");
                    }
                  }}
                  // A 24px box (the minimum target size) for the hover ring; the margin keeps
                  // the icon 11px from the tab's edge.
                  className="mr-1.5 inline-flex size-6 items-center justify-center rounded-md text-slate-500 transition-colors hover:text-white disabled:cursor-default disabled:hover:text-slate-500"
                  aria-label={`Close ${session.title}`}
                  data-cursor-replay-target={`runtime-close:${session.id}`}
                  title={`Close ${session.title}`}
                >
                  <X size={14} />
                  <HoverRing />
                </button>
              </div>
            );
          })}

          <button
            type="button"
            disabled={isPlaybackSnapshotActive}
            onClick={() => {
              setIsCreatingTerminal(true);
              setActiveTab("terminal");
              void createTerminalSession().finally(() => {
                setIsCreatingTerminal(false);
              });
            }}
            className="inline-flex shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors hover:text-white size-10 disabled:cursor-default disabled:hover:text-slate-500"
            aria-label="New terminal"
            data-cursor-replay-target="runtime-new-terminal"
            title="New terminal"
          >
            <Plus size={16} />
            <HoverRing />
          </button>
        </RuntimeDockHeader>

        {!displayIsCollapsed && (
          <>
            {displayActiveTab === "runner" && (
              <div className={`flex ${dockContentSizeClass} flex-col ${RUNTIME_PANEL_BG}`}>
                <div
                  className={RUNTIME_COMMAND_BAR_CLASS}
                  data-cursor-replay-target={COMMAND_BAR_TARGETS.bar}
                  data-cursor-replay-scale="content"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <p
                      className={RUNTIME_COMMAND_TEXT_CLASS}
                      data-cursor-replay-target={COMMAND_BAR_TARGETS.command}
                    >
                      {runnerConfig.enabled ? runnerCommand : "Runner disabled"}
                    </p>
                    {isBusy ? (
                      <LoaderCircle
                        size={14}
                        aria-hidden="true"
                        className="shrink-0 animate-spin text-[#d48a37]"
                      />
                    ) : null}
                  </div>
                  <div className="ml-4 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        clearRunnerOutput();
                        updateTerminalScrollLine("runner", 0);
                        // lastOutput is recorded and replayed but is not one of
                        // the runtimeEventState fields below, so clearing it
                        // alone would never reach the recorder — the console
                        // would replay still holding the cleared output.
                        handleRuntimeEvent();
                      }}
                      disabled={
                        isPlaybackSnapshotActive ||
                        (!effectiveRunnerOutput && !effectiveErrorMessage)
                      }
                      className="rounded-md px-3 py-1.5 text-[13px] font-bold uppercase tracking-[0.04em] text-slate-300 transition-colors hover:bg-[#222831] hover:text-white disabled:cursor-not-allowed disabled:text-slate-600 disabled:hover:bg-transparent disabled:hover:text-slate-600"
                      title="Clear the console"
                      data-cursor-replay-target={COMMAND_BAR_TARGETS.clear}
                      data-cursor-replay-scale="content"
                    >
                      Clear
                      <HoverRing />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void rerunRunner();
                      }}
                      disabled={isPlaybackSnapshotActive || !runnerConfig.enabled || isBusy}
                      data-cursor-replay-target={COMMAND_BAR_TARGETS.run}
                      data-cursor-replay-scale="content"
                      className="rounded-md bg-[#173925] px-3 py-1.5 text-[13px] font-bold uppercase tracking-[0.04em] text-[#58d88d] transition-colors hover:bg-[#1f4a31] hover:text-[#75efa6] disabled:cursor-not-allowed disabled:bg-[#17241e] disabled:text-[#4f8e68]"
                    >
                      RUN
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsSettingsOpen(true)}
                      disabled={isPlaybackSnapshotActive}
                      className="inline-flex size-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:text-slate-200 disabled:cursor-default disabled:hover:text-slate-500"
                      aria-label="Open runner settings"
                      data-cursor-replay-target="runtime-runner-settings"
                      title="Open runner settings"
                    >
                      <Settings size={16} />
                      <HoverRing />
                    </button>
                  </div>
                </div>

                <div className={`min-h-0 flex-1 overflow-hidden px-5 py-6 ${RUNTIME_PANEL_BG}`}>
                  <XtermTerminal
                    sessionId="runner"
                    output={runnerOutput}
                    interactive={false}
                    label="Runner output"
                    scrollLine={
                      isPlaybackSnapshotActive ? effectiveTerminalScrollLines.runner : undefined
                    }
                    keepScrolledOffOutput={keepScrolledOffOutput}
                    onScroll={(scrollLine) => updateTerminalScrollLine("runner", scrollLine)}
                  />
                </div>
              </div>
            )}

            {displayActiveTab === "terminal" && (
              <div
                className={`flex ${dockContentSizeClass} flex-col px-5 py-6 ${RUNTIME_PANEL_BG}`}
              >
                <div className="relative min-h-0 flex-1 overflow-hidden">
                  {!effectiveActiveTerminalSessionId && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-6 text-center font-mono text-[13px] text-slate-300">
                      Open the terminal to start a shell session.
                    </div>
                  )}
                  <XtermTerminal
                    sessionId={effectiveActiveTerminalSessionId}
                    output={effectiveTerminalOutput || ""}
                    interactive={!isPlaybackSnapshotActive}
                    label="Terminal"
                    describedBy={terminalExitHintId}
                    shouldFocus={!isPlaybackSnapshotActive && displayActiveTab === "terminal"}
                    scrollLine={
                      isPlaybackSnapshotActive && effectiveActiveTerminalSessionId
                        ? effectiveTerminalScrollLines[effectiveActiveTerminalSessionId]
                        : undefined
                    }
                    keepScrolledOffOutput={keepScrolledOffOutput}
                    onData={(input) => {
                      if (!isPlaybackSnapshotActive) {
                        void sendTerminalInput(input);
                      }
                    }}
                    onResize={(size) => {
                      if (!displayIsCollapsed && !isPlaybackSnapshotActive) {
                        resizeTerminal(size);
                      }
                    }}
                    onScroll={(scrollLine) =>
                      updateTerminalScrollLine(effectiveActiveTerminalSessionId, scrollLine)
                    }
                  />
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <p id={terminalExitHintId} className="font-mono text-[11px] text-slate-300">
                    Press Esc, then Tab, to leave the terminal
                  </p>
                  <button
                    type="button"
                    disabled={isPlaybackSnapshotActive || !effectiveActiveTerminalSessionId}
                    data-cursor-replay-target="runtime-interrupt"
                    onClick={() => {
                      void sendTerminalInput("\u0003");
                    }}
                    className="rounded-md border border-[#303746] px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-300 transition-colors hover:border-slate-500 hover:text-white disabled:cursor-default disabled:opacity-50 disabled:hover:border-[#303746] disabled:hover:text-slate-300"
                  >
                    Ctrl+C
                    <HoverRing />
                  </button>
                </div>
              </div>
            )}

            {displayActiveTab === "console" && (
              <div
                className={`${dockContentSizeClass} overflow-hidden px-5 py-6 ${RUNTIME_PANEL_BG}`}
              >
                <XtermTerminal
                  sessionId="console"
                  output={consoleContent}
                  interactive={false}
                  label="Console"
                  scrollLine={
                    isPlaybackSnapshotActive ? effectiveTerminalScrollLines.console : undefined
                  }
                  keepScrolledOffOutput={keepScrolledOffOutput}
                  onScroll={(scrollLine) => updateTerminalScrollLine("console", scrollLine)}
                />
              </div>
            )}

            {displayActiveTab === "agent" && <AgentPanel isFullHeight={fillsColumn} />}
          </>
        )}

        {/* Mounted with the dock rather than the runner tab, so the runtime's
            start is announced from any tab and a tab switch never repeats it. */}
        <span role="status" className="sr-only">
          {isBusy ? "Runner is starting" : ""}
        </span>
      </div>

      {displayIsSettingsOpen && (
        <RunnerSettingsDialog
          runnerConfig={runnerConfig}
          isReadOnly={isPlaybackSnapshotActive}
          onChange={updateRunnerConfig}
          onClose={() => setIsSettingsOpen(false)}
        />
      )}
    </>
  );
}

export default TerminalPanel;
