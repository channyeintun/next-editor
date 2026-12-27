import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import AudioVerificationPanel from "./AudioVerificationPanel";
import {
  initialAudioVerificationState,
  verificationReadiness,
  type AudioVerificationState,
} from "./tts/verification/settings";

const ENABLED_KEY = "next-editor:studio:audio-verify";
const SERVER_URL_KEY = "next-editor:studio:raj-server-url";
const RAJ_MODEL_ID = "Raj-0.6B-Q8_0.gguf";

const onChange = vi.fn<(value: AudioVerificationState) => void>();
const fetchSpy = vi.fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>();

function rajModelsResponse(id = RAJ_MODEL_ID): Response {
  return new Response(
    JSON.stringify({
      object: "list",
      data: [{ id }],
      models: [{ name: id, capabilities: ["completion", "multimodal"] }],
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

function ControlledPanel({ disabled }: { disabled: boolean }) {
  const [state, setState] = useState(initialAudioVerificationState);
  return (
    <AudioVerificationPanel
      disabled={disabled}
      value={state}
      onChange={(next) => {
        setState(next);
        onChange(next);
      }}
    />
  );
}

function selectRaj() {
  fireEvent.change(screen.getByLabelText("Audio verification model"), { target: { value: "raj" } });
}

function renderPanel(disabled = false) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <ControlledPanel disabled={disabled} />
    </QueryClientProvider>,
  );
}

function lastState() {
  const state = onChange.mock.calls.at(-1)?.[0];
  return state?.engine === "raj" ? state : undefined;
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  fetchSpy.mockImplementation(() => Promise.resolve(rajModelsResponse()));
  vi.stubGlobal("fetch", fetchSpy);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AudioVerificationPanel", () => {
  it("stays off by default and makes zero requests to port 8081", () => {
    renderPanel();
    const checkbox = screen.getByRole<HTMLInputElement>("checkbox", {
      name: /Verify audio/,
    });
    expect(checkbox.checked).toBe(false);
    expect(screen.getByLabelText("Audio verification model")).toHaveValue("tinyasr");
    fireEvent.click(checkbox);
    const next = initialAudioVerificationState();
    expect(next).toEqual({ enabled: true, engine: "tinyasr" });
    expect(verificationReadiness(next)).toEqual({
      waitingForRaj: false,
      modelNeeded: null,
      serverNeeded: null,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("Raj 0.6B server address")).toBeNull();
  });

  it("keeps an existing verification opt-in without requiring a Raj server", () => {
    localStorage.setItem("next-editor:studio:audio-verify-raj", "true");
    renderPanel();
    expect(screen.getByRole("checkbox")).toBeChecked();
    expect(screen.getByLabelText("Audio verification model")).toHaveValue("tinyasr");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("probes the local Raj 0.6B server when enabled and disables cleanly when unchecked", async () => {
    renderPanel();
    const checkbox = screen.getByRole<HTMLInputElement>("checkbox", {
      name: /Verify audio/,
    });

    selectRaj();
    expect(fetchSpy).not.toHaveBeenCalled();
    fireEvent.click(checkbox);
    await waitFor(() =>
      expect(lastState()).toEqual({
        engine: "raj",
        enabled: true,
        server: { modelId: RAJ_MODEL_ID, reachable: true, reason: null },
      }),
    );
    expect(String(fetchSpy.mock.calls[0][0])).toBe("http://127.0.0.1:8081/v1/models");
    expect(localStorage.getItem(ENABLED_KEY)).toBe("true");
    expect(screen.getByText(/Raj is running here:/)).toBeTruthy();

    fireEvent.click(checkbox);
    expect(lastState()?.enabled).toBe(false);
    expect(localStorage.getItem(ENABLED_KEY)).toBeNull();
    expect(screen.queryByLabelText("Raj 0.6B server address")).toBeNull();
  });

  it("shows scripts/raj.sh when unreachable, validates custom addresses, and persists loopback URLs", async () => {
    fetchSpy.mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith("http://localhost:8091")) {
        return rajModelsResponse("Raj-0.6B-Custom.gguf");
      }
      throw new TypeError("Failed to fetch");
    });
    renderPanel();

    selectRaj();
    fireEvent.click(screen.getByRole("checkbox", { name: /Verify audio/ }));
    expect(await screen.findByText(/^curl -fsSL .*\/scripts\/raj\.sh \| sh$/)).toBeTruthy();
    await waitFor(() => expect(lastState()?.server.reason).toContain("no server answers"));
    expect(lastState()?.server.reachable).toBe(false);

    const callsBefore = fetchSpy.mock.calls.length;
    fireEvent.change(screen.getByLabelText("Raj 0.6B server address"), {
      target: { value: "http://192.168.1.9:8081" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Check Raj" }));
    expect(screen.getByRole("alert").textContent).toContain("Raj runs on this computer");
    expect(fetchSpy.mock.calls.length).toBe(callsBefore);

    fireEvent.change(screen.getByLabelText("Raj 0.6B server address"), {
      target: { value: "http://localhost:8091/" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Check Raj" }));
    await waitFor(() => expect(lastState()?.server.modelId).toBe("Raj-0.6B-Custom.gguf"));
    expect(localStorage.getItem(SERVER_URL_KEY)).toBe("http://localhost:8091");
  });

  it("disables its checkbox while a render or voice task is running", () => {
    renderPanel(true);
    expect(screen.getByRole<HTMLInputElement>("checkbox", { name: /Verify audio/ }).disabled).toBe(
      true,
    );
  });
});
