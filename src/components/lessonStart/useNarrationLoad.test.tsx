import { act, render, renderHook, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { createActor, waitFor } from "xstate";
import { NextEditorActorContext } from "../../contexts/NextEditorActorContext";
import { audioPlaybackActor, warmNarration } from "../../core/src/machine/audioActor";
import { createRecording } from "../../core/src/machine/testing/takeFixtures";
import type { EditorActorRef } from "../../core/src/useNextEditor";
import { useNarrationLoad, useNarrationPlayer } from "./useNarrationLoad";

function NarrationFactsView() {
  const facts = useNarrationLoad(useNarrationPlayer());
  return <div>{facts ? `${facts.stage}:${facts.dataArrivals}` : "none"}</div>;
}

afterEach(() => vi.restoreAllMocks());

it("still observes emitted progress from a standalone player", () => {
  vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  const player = createActor(audioPlaybackActor, {
    input: {
      audioUrl: "https://cdn.example.com/standalone.ogg",
      volume: 1,
      playbackRate: 1,
      startPositionMs: 0,
    },
  }).start();
  const view = renderHook(() => useNarrationLoad(player));
  expect(view.result.current).toBeNull();
  act(() => warmNarration(player));
  expect(view.result.current?.stage).toBe("warming");
  view.unmount();
  player.stop();
});

it("reads warm-up progress from before mount and drops it on lesson replacement", async () => {
  const load = vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  let actor!: EditorActorRef;

  function Harness({ show }: { show: boolean }) {
    actor = NextEditorActorContext.useActorRef();
    return show ? <NarrationFactsView /> : null;
  }

  const tree = (show: boolean) => (
    <NextEditorActorContext.Provider options={{ input: { editorRef: { current: null } } }}>
      <Harness show={show} />
    </NextEditorActorContext.Provider>
  );
  const view = render(tree(false));
  const open = async (id: string) => {
    await act(async () => {
      actor.send({
        type: "LOAD_RECORDING",
        recording: { ...createRecording(), id, audioUrl: `https://cdn.example.com/${id}.ogg` },
      });
      await waitFor(actor, (s) => s.matches({ playback: "ready" }));
    });
  };

  await open("first");
  const player = actor.getSnapshot().children.audioPlayer!;
  warmNarration(player);
  const audio = load.mock.contexts[0] as HTMLAudioElement;
  audio.dispatchEvent(new Event("progress"));
  view.rerender(tree(true));
  expect(screen.getByText("warming:1")).toBeInTheDocument();

  act(() => {
    audio.dispatchEvent(new Event("progress"));
  });
  expect(screen.getByText("warming:2")).toBeInTheDocument();

  await open("second");
  act(() => {
    audio.dispatchEvent(new Event("progress"));
  });
  expect(screen.getByText("none")).toBeInTheDocument();
  view.unmount();
});
