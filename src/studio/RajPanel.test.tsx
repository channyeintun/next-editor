import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import RajPanel, { type RajPanelProps } from "./RajPanel";

const ENABLED_KEY = "next-editor:studio:audio-verify-raj";
const SERVER_URL_KEY = "next-editor:studio:raj-server-url";
const RAJ_MODEL_ID = "Raj-0.6B-Q8_0.gguf";

const onChange = vi.fn<RajPanelProps["onChange"]>();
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

function renderPanel(disabled = false) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <RajPanel disabled={disabled} onChange={onChange} />
    </QueryClientProvider>,
  );
}

function lastState() {
  return onChange.mock.calls.at(-1)?.[0];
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

describe("RajPanel", () => {
  it("stays off by default and makes zero requests to port 8081", () => {
    renderPanel();
    const checkbox = screen.getByRole<HTMLInputElement>("checkbox", {
      name: /Verify audio with Raj 0\.6B/,
    });
    expect(checkbox.checked).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("Raj 0.6B server address")).toBeNull();
  });

  it("probes the local Raj 0.6B server when enabled and disables cleanly when unchecked", async () => {
    renderPanel();
    const checkbox = screen.getByRole<HTMLInputElement>("checkbox", {
      name: /Verify audio with Raj 0\.6B/,
    });

    fireEvent.click(checkbox);
    await waitFor(() =>
      expect(lastState()).toEqual({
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

    fireEvent.click(screen.getByRole("checkbox", { name: /Verify audio with Raj 0\.6B/ }));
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
    expect(
      screen.getByRole<HTMLInputElement>("checkbox", { name: /Verify audio with Raj 0\.6B/ })
        .disabled,
    ).toBe(true);
  });
});
