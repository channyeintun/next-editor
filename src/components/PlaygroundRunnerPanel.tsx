import { useEffect, useState } from "react";
import { useSelector } from "@xstate/store-react";
import { LoaderCircle } from "lucide-react";
import AgentMark from "./agent/AgentMark";
import AgentPanel from "./agent/AgentPanel";
import XtermTerminal from "./XtermTerminal";
import HoverRing from "./hoverRing/HoverRing";
import RuntimeDockHeader, { type RuntimeDockTabConfig } from "./terminalPanel/RuntimeDockHeader";
import {
  ANSI,
  COMMAND_BAR_TARGETS,
  colorizeTaggedLine,
  dockContentSizeClassName,
  dockRootSizeClassName,
} from "./terminalPanel/runtimeDockHelpers";
import { useRuntimeDockRecording } from "./terminalPanel/useRuntimeDockRecording";
import type { PlaygroundConsoleTags, PlaygroundRunnerLanguage } from "./playgroundRunnerLanguage";
import RunInputRow from "./playgroundRunner/RunInputRow";
import { usePlaygroundFormatting } from "./playgroundRunner/usePlaygroundFormatting";
import { usePlaygroundRunTerminal } from "./playgroundRunner/usePlaygroundRunTerminal";
import { useRuntimePanelStore } from "../contexts/RuntimePanelStoreContext";
import { useOptionalCollaboration } from "../contexts/CollaborationContext";
import {
  selectConsoleLines,
  selectTerminalScrollLines,
  setTerminalScrollLineIfChanged,
} from "../stores/runtimePanelStore";
import { useNextEditorActions, useNextEditorMetadata } from "../hooks/useNextEditorContext";
import { usePlaygroundRunner } from "../hooks/usePlaygroundRunner";
import { useRuntimeDockLayout } from "../hooks/useRuntimeDockLayout";
import {
  useWorkspaceActions,
  useWorkspaceLoadVersion,
  useWorkspaceProjectId,
} from "../hooks/useWorkspace";
import {
  appendRunnerConsoleLines,
  beginRunnerOperation,
  clearRunnerConsole,
  resetRunnerConsoleForProject,
} from "../runtime/playgroundConsoleStore";
import { STUDIO_DOCK_TOGGLE_TARGET_ID, STUDIO_TARGET_ATTRIBUTE } from "../studio/targets";
import type { PlaygroundRunTerminal } from "../runtime/playgroundLanguage";
import type { RuntimeDockTab, RuntimeTerminalScrollLines } from "../types/runtime";

/**
 * Focused Run console for Playground lessons — deliberately not a Terminal.
 * Code executes on an explicit Run or Format action, remotely through a
 * Playground proxy or in the page, as the language says; there is no shell,
 * preview, or Node.js runtime surface here. Console output lives in the shared
 * runtime panel store's consoleLines, so the existing runtime recording
 * snapshot captures it and playback replays it without any live execution.
 * The Format flow, Monaco's formatting provider included, lives in
 * usePlaygroundFormatting; the panel keeps the dock, the console and Run.
 * A language whose run is interactive runs on the dock as a terminal
 * (usePlaygroundRunTerminal): its output is printed as it arrives, and an
 * input row is shown while the program waits for a line. Those lines are
 * console lines like any other, so a recording replays the session — prompt,
 * typed line, the rest — with no program and no input row.
 * The dock also hosts the Agent tab: the agent runs with file tools only in
 * Playground lessons (no bash or runtime observation — see
 * agent/tools/index.ts).
 *
 * Each language renders this from its own component with its own
 * PlaygroundRunnerLanguage, so switching language remounts the panel and the
 * runner never reuses another language's client.
 */

// Same prefix-coloring idiom as the Node.js runtime dock's console: color the
// [tag], dim the rest, leave raw program output undecorated. Only the tags the
// language's console module emits match, so a program's own bracketed line — a
// printed list, say — is left alone.
function decorateConsoleLine(line: string, tags: PlaygroundConsoleTags): string {
  return colorizeTaggedLine(line, tags.pattern, (prefix) =>
    prefix.includes("error")
      ? ANSI.red
      : tags.warningPrefix && prefix.startsWith(tags.warningPrefix)
        ? ANSI.yellow
        : ANSI.green,
  );
}

// What the status region says once Run or Format has finished: the first error
// line, which names the failure ahead of any diagnostics or detail after it,
// or else the last line ("Program exited", "Formatted main.go"), without its tag.
function describeOutcome(lines: readonly string[], tags: PlaygroundConsoleTags): string {
  const summary =
    lines.find((line) => line.match(tags.pattern)?.[0].includes("error")) ?? lines.at(-1) ?? "";
  return summary.replace(tags.pattern, "").trim();
}

interface RuntimeEventState {
  activeTab: RuntimeDockTab;
  isCollapsed: boolean;
  isFullHeight: boolean;
  consoleLines: string[];
  terminalScrollLines: RuntimeTerminalScrollLines;
}

function PlaygroundRunnerPanel<Client, ErrorKind extends string, RunResult>({
  language,
}: {
  language: PlaygroundRunnerLanguage<Client, ErrorKind, RunResult>;
}) {
  const { scrollSurface, dockTargetId, runnerTab, consoleTags, collectFiles, run, format } =
    language;
  const { store: runtimePanelStore } = useRuntimePanelStore();
  const layout = useRuntimeDockLayout();
  const {
    activeTab,
    isCollapsed,
    isFullHeight,
    recordedRuntimeSnapshot,
    isPlaybackSnapshotActive,
    displayActiveTab: rawActiveTab,
    displayIsCollapsed,
    fillsColumn,
  } = layout;
  const consoleLines = useSelector(runtimePanelStore, (s) => selectConsoleLines(s.context));
  const terminalScrollLines = useSelector(runtimePanelStore, (s) =>
    selectTerminalScrollLines(s.context),
  );
  const { handleRuntimeEvent } = useNextEditorActions();
  const { currentRecording, isRecording } = useNextEditorMetadata();
  const { getProject } = useWorkspaceActions();
  const loadVersion = useWorkspaceLoadVersion();
  const projectId = useWorkspaceProjectId();
  const collaboration = useOptionalCollaboration();
  const { activeOperation, request, cancel } = usePlaygroundRunner<
    Client,
    "run" | "format",
    ErrorKind
  >(language.client);
  const isRunning = activeOperation === "run";
  const isFormatting = activeOperation === "format";
  const runTerminal = usePlaygroundRunTerminal(runtimePanelStore);
  // Only a run in flight waits: one that was cancelled never withdrew its ask.
  const isWaitingForLine = isRunning && runTerminal.isWaitingForLine;
  // The finished Run or Format, for the status region; the busy text replaces it.
  const [outcomeText, setOutcomeText] = useState("");

  // The tab state is shared with the Node.js runtime dock's store; anything other
  // than "agent" (including a stale "terminal"/"console" from a previous lesson)
  // renders as the runner tab.
  const displayActiveTab: RuntimeDockTab = rawActiveTab === "agent" ? "agent" : "runner";
  const canFormatWorkspace = !collaboration?.provider || collaboration.canWrite;
  const effectiveConsoleLines = isPlaybackSnapshotActive
    ? (recordedRuntimeSnapshot?.consoleLines ?? [])
    : consoleLines;
  const effectiveScrollLines = isPlaybackSnapshotActive
    ? (recordedRuntimeSnapshot?.terminalScrollLines ?? {})
    : terminalScrollLines;

  useEffect(() => {
    // The runtime panel store is shared by the browser and playground
    // runners. Clear their content-specific console/scroll state at lesson
    // boundaries so output cannot leak into another lesson, and supersede a
    // tool request started against the previous lesson's files. A boundary is
    // a language switch (which remounts this panel), a load (a lesson, or a
    // replayed workspace snapshot), or a project with a new id (a zip import or
    // a starter swap). In a live room every file create, rename or delete,
    // a collaborator's or the learner's own, re-projects the room's project
    // under the same id: that is an edit, not a boundary, so it must not cancel
    // the learner's Run or wipe its output.
    cancel();

    resetRunnerConsoleForProject(runtimePanelStore);
    return () => resetRunnerConsoleForProject(runtimePanelStore);
  }, [cancel, loadVersion, projectId, runtimePanelStore]);

  useEffect(() => {
    if (isPlaybackSnapshotActive) {
      cancel();
    }
  }, [cancel, isPlaybackSnapshotActive]);

  // Prints how a Run or Format ended, refusals included, and says it in the
  // status region — from `statusLines` when the console's lines go on past
  // the ending.
  const appendOutcomeLines = (lines: string[], statusLines: readonly string[] = lines) => {
    appendRunnerConsoleLines(runtimePanelStore, lines);
    setOutcomeText(describeOutcome(statusLines, consoleTags));
  };

  const { handleFormat } = usePlaygroundFormatting(language, {
    request,
    isPlaybackSnapshotActive,
    canFormatWorkspace,
    runtimePanelStore,
    appendOutcomeLines,
    setOutcomeText,
  });

  const updateScrollLine = (scrollLine: number) => {
    if (isPlaybackSnapshotActive) {
      return;
    }

    setTerminalScrollLineIfChanged(runtimePanelStore, scrollSurface, scrollLine);
  };

  const runtimeEventState: RuntimeEventState = {
    activeTab,
    isCollapsed,
    isFullHeight,
    consoleLines,
    terminalScrollLines,
  };

  useRuntimeDockRecording(runtimeEventState, {
    isRecording,
    isPlaybackSnapshotActive,
    currentRecording,
    handleRuntimeEvent,
    runtimePanelStore,
  });

  const handleRun = async () => {
    if (isPlaybackSnapshotActive) {
      return;
    }

    // Read every current source file at click time — never a stale copy.
    const project = getProject();
    const files = collectFiles(project);
    const rejection = run.rejectFiles?.(files);
    if (rejection) {
      appendOutcomeLines([rejection]);
      return;
    }

    // A program that waits for a line is not the request a new Run repeats:
    // the learner wants it over, and the program started again.
    if (isWaitingForLine) {
      cancel();
    }

    // A repeat click on unchanged sources joins the Run in flight rather than
    // replacing it, so it prints no second header and spends no second request.
    let terminal: PlaygroundRunTerminal | null = null;
    const outcome = await request(
      "run",
      (client) =>
        terminal && run.interactive
          ? run.interactive.execute(client, files, terminal)
          : run.execute(client, files),
      {
        files,
        onStart: () => {
          setOutcomeText("");
          beginRunnerOperation(runtimePanelStore, run.startedLines(files));
          terminal = run.interactive ? runTerminal.open() : null;
        },
      },
    );

    // A newer Run, or a repeat that joined this one, owns the console from here on.
    if (outcome.kind === "superseded") {
      return;
    }

    if (outcome.kind === "result") {
      const lines = run.resultLines(outcome.result);
      // The terminal of an interactive run already shows the output these
      // lines begin with, so there they replace it instead of following it.
      if (!runTerminal.finish(lines)) {
        appendRunnerConsoleLines(runtimePanelStore, lines);
      }
      setOutcomeText(describeOutcome(run.statusLines?.(outcome.result) ?? lines, consoleTags));
      return;
    }

    runTerminal.close();
    appendOutcomeLines(run.serviceErrorLines(outcome.errorKind, outcome.message));
  };

  const consoleContent = effectiveConsoleLines
    .map((line) => decorateConsoleLine(line, consoleTags))
    .join("\n");
  const dockContentSizeClass = dockContentSizeClassName(fillsColumn);
  const toolLabel = format && isFormatting ? format.commandLabel : run.commandLabel;
  const RunnerIcon = runnerTab.icon;
  // Playground lessons have no shell or preview, but the agent works on the
  // workspace files, so the dock exposes two tabs: the runner and the agent.
  const dockTabs = [
    {
      id: "runner",
      label: runnerTab.label,
      icon: <RunnerIcon size={16} />,
    },
    {
      id: "agent",
      label: "Agent",
      icon: <AgentMark size={17} />,
    },
  ] as const satisfies readonly RuntimeDockTabConfig[];

  const runButton = (
    <button
      type="button"
      {...{ [STUDIO_TARGET_ATTRIBUTE]: COMMAND_BAR_TARGETS.run }}
      data-cursor-replay-target={COMMAND_BAR_TARGETS.run}
      data-cursor-replay-scale="content"
      onClick={() => {
        void handleRun();
      }}
      disabled={isPlaybackSnapshotActive}
      className="rounded-md bg-[#173925] px-3 py-1.5 text-[13px] font-bold uppercase tracking-[0.04em] text-[#58d88d] transition-colors hover:bg-[#1f4a31] hover:text-[#75efa6] disabled:cursor-not-allowed disabled:bg-[#17241e] disabled:text-[#4f8e68]"
    >
      Run
    </button>
  );

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-t-md bg-[#15191f] ${dockRootSizeClassName(
        fillsColumn,
      )}`}
      data-cursor-replay-target="runtime-dock"
      data-cursor-replay-scale="horizontal-edges"
      {...{ [STUDIO_TARGET_ATTRIBUTE]: dockTargetId }}
    >
      {/* Unlike the Node.js runtime dock's, this collapse toggle carries no
          data-tour="runner": the tour's Runner step describes the terminal and
          dev-server output, which a Playground lesson does not have. */}
      <RuntimeDockHeader
        tabs={dockTabs}
        activeTab={displayActiveTab}
        disabled={isPlaybackSnapshotActive}
        onSelectTab={(tab) => runtimePanelStore.trigger.setActiveTab({ tab })}
        layout={layout}
        collapseToggleAttributes={{ [STUDIO_TARGET_ATTRIBUTE]: STUDIO_DOCK_TOGGLE_TARGET_ID }}
      />

      {!displayIsCollapsed && displayActiveTab === "agent" && (
        <AgentPanel isFullHeight={fillsColumn} />
      )}

      {!displayIsCollapsed && displayActiveTab === "runner" && (
        <div className={`flex ${dockContentSizeClass} flex-col bg-[#15191f]`}>
          <div
            className="flex min-h-15.5 items-center justify-between border-b border-[#11151d] bg-[#191d25] px-4 py-3"
            data-cursor-replay-target={COMMAND_BAR_TARGETS.bar}
            data-cursor-replay-scale="content"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <p
                className="truncate font-mono text-[13px] font-semibold text-slate-300"
                data-cursor-replay-target={COMMAND_BAR_TARGETS.command}
              >
                {toolLabel}
              </p>
              {isRunning || isFormatting ? (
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
                  clearRunnerConsole(runtimePanelStore, scrollSurface);
                }}
                disabled={isPlaybackSnapshotActive || effectiveConsoleLines.length === 0}
                className="rounded-md px-3 py-1.5 text-[13px] font-bold uppercase tracking-[0.04em] text-slate-300 transition-colors hover:bg-[#222831] hover:text-white disabled:cursor-not-allowed disabled:text-slate-600 disabled:hover:bg-transparent disabled:hover:text-slate-600"
                title="Clear the console"
                data-cursor-replay-target={COMMAND_BAR_TARGETS.clear}
                data-cursor-replay-scale="content"
              >
                Clear
                <HoverRing />
              </button>
              {format ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      void handleFormat();
                    }}
                    disabled={isPlaybackSnapshotActive || !canFormatWorkspace}
                    className="rounded-md bg-[#222d3b] px-3 py-1.5 text-[13px] font-bold uppercase tracking-[0.04em] text-[#b5d5ff] transition-colors hover:bg-[#2a3a4d] hover:text-white disabled:cursor-not-allowed disabled:bg-[#1d232c] disabled:text-[#5c6a7c]"
                    title={format.buttonTitle}
                    data-cursor-replay-target="runtime-format"
                    data-cursor-replay-scale="content"
                  >
                    Format
                  </button>
                  {runButton}
                </>
              ) : (
                runButton
              )}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-hidden px-5 py-6 bg-[#15191f]">
            <XtermTerminal
              sessionId={scrollSurface}
              output={consoleContent}
              interactive={false}
              label={`${runnerTab.label} output`}
              scrollLine={
                isPlaybackSnapshotActive ? effectiveScrollLines[scrollSurface] : undefined
              }
              onScroll={updateScrollLine}
            />
          </div>
          {isWaitingForLine && !isPlaybackSnapshotActive ? (
            <RunInputRow onSubmit={runTerminal.submitLine} />
          ) : null}
        </div>
      )}

      {/* Mounted with the dock rather than the runner tab, so a Format started
          from the editor, or a Run that ends after a switch to the Agent tab, is
          still announced, and a tab switch never re-announces an old result. */}
      <span role="status" className="sr-only">
        {format && isFormatting
          ? format.busyLabel
          : isWaitingForLine
            ? "Program is waiting for a line of input"
            : isRunning
              ? "Program is running"
              : outcomeText}
      </span>
    </div>
  );
}

export default PlaygroundRunnerPanel;
