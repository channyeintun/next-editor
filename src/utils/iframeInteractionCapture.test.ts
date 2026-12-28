import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
  createIframeInteractionCaptureScript,
  IFRAME_INTERACTION_MESSAGE_TYPE,
  IFRAME_NAVIGATION_COMMAND_MESSAGE_TYPE,
} from "./iframeInteractionCapture";

const SETUP_MARKER = "__TEST_INTERACTION_CAPTURE__";
const CLEANUP_MARKER = `${SETUP_MARKER}:cleanup`;

class FakeElement {
  readonly tagName: string;
  readonly id: string;
  children: FakeElement[] = [];
  className = "";
  parentElement: FakeElement | null = null;
  testId = "";

  constructor(tagName: string, id = "") {
    this.tagName = tagName;
    this.id = id;
  }

  attributes = new Map<string, string>();

  getAttribute(name: string) {
    return name === "data-testid" ? this.testId || null : (this.attributes.get(name) ?? null);
  }

  hasAttribute(name: string) {
    return this.getAttribute(name) !== null;
  }
}

class FakeInputElement extends FakeElement {
  type = "text";
  value = "";
}

class FakeTextAreaElement extends FakeElement {
  value = "";
}

class FakeSelectElement extends FakeElement {
  value = "";
}

type Listener = (event: Record<string, unknown>) => void;

function createListenerTarget() {
  const listeners = new Map<string, Set<Listener>>();

  return {
    addEventListener(type: string, listener: Listener) {
      const listenersForType = listeners.get(type) ?? new Set<Listener>();
      listenersForType.add(listener);
      listeners.set(type, listenersForType);
    },
    emit(type: string, event: Record<string, unknown>) {
      listeners.get(type)?.forEach((listener) => listener(event));
    },
    hasListener(type: string) {
      return Boolean(listeners.get(type)?.size);
    },
    removeEventListener(type: string, listener: Listener) {
      listeners.get(type)?.delete(listener);
    },
  };
}

function createCaptureHarness() {
  const parentPostMessage = vi.fn<(message: unknown, targetOrigin: string) => void>();
  const documentTarget = createListenerTarget();
  const windowTarget = createListenerTarget();
  const body = new FakeElement("BODY");
  const button = new FakeElement("BUTTON", "target");
  button.testId = "submit";
  body.children.push(button);
  button.parentElement = body;

  const hostWindow = { postMessage: parentPostMessage };
  const frameDocument = {
    ...documentTarget,
    body,
    documentElement: new FakeElement("HTML"),
    scrollingElement: { scrollLeft: 0, scrollTop: 0 },
  };
  const frameWindow = {
    ...windowTarget,
    cancelAnimationFrame: vi.fn<(id: number) => void>(),
    history: {
      back: vi.fn<() => void>(),
      forward: vi.fn<() => void>(),
      pushState: vi.fn<() => void>(),
      replaceState: vi.fn<() => void>(),
    },
    location: {
      hash: "",
      href: "https://preview.test/",
      pathname: "/",
      search: "",
    },
    innerHeight: 600,
    innerWidth: 800,
    parent: hostWindow,
    requestAnimationFrame: vi.fn<(callback: FrameRequestCallback) => number>((callback) => {
      callback(0);
      return 1;
    }),
  } as Record<string, unknown>;

  const install = new Function(
    "window",
    "document",
    "Element",
    "HTMLInputElement",
    "HTMLTextAreaElement",
    "HTMLSelectElement",
    createIframeInteractionCaptureScript(SETUP_MARKER),
  );
  const installWithRouteCapture = new Function(
    "window",
    "document",
    "Element",
    "HTMLInputElement",
    "HTMLTextAreaElement",
    "HTMLSelectElement",
    createIframeInteractionCaptureScript(SETUP_MARKER, { includeRouteChange: true }),
  );
  const installWithMouseMoveCapture = new Function(
    "window",
    "document",
    "Element",
    "HTMLInputElement",
    "HTMLTextAreaElement",
    "HTMLSelectElement",
    createIframeInteractionCaptureScript(SETUP_MARKER, { includeMouseMove: true }),
  );

  const installArgs = [
    frameWindow,
    frameDocument,
    FakeElement,
    FakeInputElement,
    FakeTextAreaElement,
    FakeSelectElement,
  ] as const;

  const createInput = (type: string) => {
    const input = new FakeInputElement("INPUT");
    input.type = type;
    body.children.push(input);
    input.parentElement = body;
    return input;
  };

  const createSelect = () => {
    const select = new FakeSelectElement("SELECT");
    body.children.push(select);
    select.parentElement = body;
    return select;
  };

  return {
    button,
    createInput,
    createSelect,
    documentTarget,
    frameDocument,
    frameWindow,
    hostWindow,
    windowTarget,
    install: () => install(...installArgs),
    installWithRouteCapture: () => installWithRouteCapture(...installArgs),
    installWithMouseMoveCapture: () => installWithMouseMoveCapture(...installArgs),
    parentPostMessage,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

/** Frames run only when the test flushes them, as a browser runs them after its events. */
function deferFrames(frameWindow: Record<string, unknown>) {
  const frames: FrameRequestCallback[] = [];
  frameWindow.requestAnimationFrame = vi.fn<(callback: FrameRequestCallback) => number>(
    (callback) => frames.push(callback),
  );
  return {
    pending: () => frames.length,
    flush: () => frames.splice(0).forEach((callback) => callback(0)),
  };
}

function postedScrolls(
  parentPostMessage: ReturnType<typeof createCaptureHarness>["parentPostMessage"],
) {
  return parentPostMessage.mock.calls
    .map(([message]) => (message as { payload: { type: string; data: object } }).payload)
    .filter((payload) => payload.type === "scroll")
    .map((payload) => payload.data);
}

describe("createIframeInteractionCaptureScript", () => {
  it("removes injected document listeners when the generated cleanup runs", () => {
    const { button, documentTarget, frameWindow, install, parentPostMessage } =
      createCaptureHarness();

    install();
    documentTarget.emit("click", {
      button: 0,
      clientX: 12,
      clientY: 34,
      target: button,
    });

    expect(parentPostMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: expect.objectContaining({
          data: expect.objectContaining({ clientX: 12, clientY: 34 }),
          type: "click",
        }),
        type: IFRAME_INTERACTION_MESSAGE_TYPE,
      }),
      "*",
    );

    const cleanup = frameWindow[CLEANUP_MARKER];
    expect(typeof cleanup).toBe("function");

    (cleanup as () => void)();
    parentPostMessage.mockClear();

    expect(documentTarget.hasListener("click")).toBe(false);
    documentTarget.emit("click", {
      button: 0,
      clientX: 56,
      clientY: 78,
      target: button,
    });

    expect(parentPostMessage).not.toHaveBeenCalled();
    expect(frameWindow[SETUP_MARKER]).toBeUndefined();
    expect(frameWindow[CLEANUP_MARKER]).toBeUndefined();
  });

  it("restores wrapped history methods when the generated cleanup runs", () => {
    const { frameWindow, installWithRouteCapture } = createCaptureHarness();
    const history = frameWindow.history as {
      pushState: () => void;
      replaceState: () => void;
    };
    const originalPushState = history.pushState;
    const originalReplaceState = history.replaceState;

    installWithRouteCapture();

    expect(history.pushState).not.toBe(originalPushState);
    expect(history.replaceState).not.toBe(originalReplaceState);

    const cleanup = frameWindow[CLEANUP_MARKER] as () => void;
    cleanup();

    expect(history.pushState).toBe(originalPushState);
    expect(history.replaceState).toBe(originalReplaceState);
  });

  it("serializes SVG className to a string so postMessage can clone it", () => {
    const { button, documentTarget, install, parentPostMessage } = createCaptureHarness();

    // SVG elements expose className as an SVGAnimatedString rather than a plain
    // string; posting it verbatim throws a DataCloneError.
    (button as unknown as { className: unknown }).className = {
      baseVal: "icon stroke-current",
    };

    install();
    documentTarget.emit("click", {
      button: 0,
      clientX: 5,
      clientY: 6,
      target: button,
    });

    expect(parentPostMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: expect.objectContaining({
          target: expect.objectContaining({
            className: "icon stroke-current",
            testId: "submit",
          }),
          type: "click",
        }),
        type: IFRAME_INTERACTION_MESSAGE_TYPE,
      }),
      "*",
    );
  });

  it("navigates history only when the host asks", () => {
    const { frameWindow, hostWindow, install, windowTarget } = createCaptureHarness();
    const history = frameWindow.history as { back: () => void; forward: () => void };

    install();
    windowTarget.emit("message", {
      data: { payload: { action: "back" }, type: IFRAME_NAVIGATION_COMMAND_MESSAGE_TYPE },
      source: { postMessage: vi.fn<() => void>() },
    });
    expect(history.back).not.toHaveBeenCalled();

    windowTarget.emit("message", {
      data: { payload: { action: "back" }, type: IFRAME_NAVIGATION_COMMAND_MESSAGE_TYPE },
      source: hostWindow,
    });
    expect(history.back).toHaveBeenCalledOnce();
  });

  it("masks password values the way the rrweb recorder does", () => {
    const { createInput, documentTarget, install, parentPostMessage } = createCaptureHarness();
    const password = createInput("password");
    const text = createInput("text");
    // rrweb marks a password field whose type was later switched ("show
    // password") and keeps masking it; the interaction track must agree.
    const revealed = createInput("text");
    revealed.attributes.set("data-rr-is-password", "true");

    install();
    password.value = "s3cret";
    documentTarget.emit("input", { target: password });
    revealed.value = "hunter2";
    documentTarget.emit("input", { target: revealed });
    text.value = "Ada";
    documentTarget.emit("input", { target: text });

    const payloads = parentPostMessage.mock.calls.map(
      ([message]) =>
        (message as { payload: { type: string; data: Record<string, unknown> } }).payload,
    );
    const [passwordInput, revealedInput, textInput] = payloads;

    expect(payloads.map((payload) => payload.type)).toEqual(["input", "input", "input"]);
    expect(passwordInput.data.value).toBe("******");
    expect(revealedInput.data.value).toBe("*******");
    expect(textInput.data.value).toBe("Ada");
    expect(JSON.stringify(payloads)).not.toMatch(/s3cret|hunter2/);
  });

  it("posts a select's chosen value, so studio's preview.input on it is recorded", () => {
    const { createSelect, documentTarget, install, parentPostMessage } = createCaptureHarness();
    const select = createSelect();
    select.testId = "order-dish";

    install();
    select.value = "ရှမ်းခေါက်ဆွဲ";
    documentTarget.emit("input", { target: select });

    const [payload] = parentPostMessage.mock.calls.map(
      ([message]) =>
        (message as { payload: { type: string; data: Record<string, unknown> } }).payload,
    );
    expect(payload.type).toBe("input");
    expect(payload.data.value).toBe("ရှမ်းခေါက်ဆွဲ");
  });

  it("posts no hover, focus or key events, which nothing reads", () => {
    const { button, documentTarget, install, parentPostMessage } = createCaptureHarness();

    install();
    for (const type of ["mouseenter", "mouseleave", "focus", "blur", "keydown", "keyup"]) {
      expect(documentTarget.hasListener(type)).toBe(false);
    }
    documentTarget.emit("keydown", { code: "KeyS", key: "s", target: button });
    documentTarget.emit("focus", { target: button });

    expect(parentPostMessage).not.toHaveBeenCalled();
  });

  it("emits mousemove coordinates with iframe viewport dimensions when enabled", () => {
    const { button, documentTarget, installWithMouseMoveCapture, parentPostMessage } =
      createCaptureHarness();

    installWithMouseMoveCapture();
    documentTarget.emit("mousemove", {
      buttons: 1,
      clientX: 200,
      clientY: 150,
      target: button,
    });

    expect(parentPostMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: expect.objectContaining({
          data: expect.objectContaining({
            buttons: 1,
            clientX: 200,
            clientY: 150,
            windowHeight: 600,
            windowWidth: 800,
          }),
          type: "mousemove",
        }),
        type: IFRAME_INTERACTION_MESSAGE_TYPE,
      }),
      "*",
    );
  });

  it("forwards a cross-origin tap without coalescing its press and release", () => {
    const { button, documentTarget, frameWindow, installWithMouseMoveCapture, parentPostMessage } =
      createCaptureHarness();
    frameWindow.PointerEvent = class {};
    const frames = deferFrames(frameWindow);
    installWithMouseMoveCapture();
    const point = { target: button, clientX: 97, clientY: 135 };
    documentTarget.emit("pointermove", { ...point, type: "pointermove", buttons: 0 });
    documentTarget.emit("pointerdown", { ...point, type: "pointerdown", buttons: 1 });
    documentTarget.emit("pointerup", { ...point, type: "pointerup", buttons: 0 });
    frames.flush();
    const samples = parentPostMessage.mock.calls.map(
      ([message]) => (message as { payload: { data: { buttons: number } } }).payload.data.buttons,
    );
    expect(samples).toEqual([1, 0]);
  });

  it("describes click and pointer-move targets without an element path", () => {
    const { button, documentTarget, installWithMouseMoveCapture, parentPostMessage } =
      createCaptureHarness();

    installWithMouseMoveCapture();
    documentTarget.emit("mousemove", { buttons: 0, clientX: 1, clientY: 2, target: button });
    documentTarget.emit("click", { button: 0, clientX: 1, clientY: 2, target: button });

    const payloads = parentPostMessage.mock.calls.map(
      ([message]) => (message as { payload: { type: string; target: object } }).payload,
    );
    expect(payloads.map((payload) => payload.type)).toEqual(["mousemove", "click"]);
    for (const payload of payloads) {
      expect(payload.target).toEqual({
        className: undefined,
        id: "target",
        tagName: "button",
        testId: "submit",
      });
    }
  });

  it("posts each scroller that moved in a frame, not only the first", () => {
    const { button, documentTarget, frameDocument, frameWindow, install, parentPostMessage } =
      createCaptureHarness();
    const frames = deferFrames(frameWindow);
    install();
    const pane = Object.assign(button, { scrollTop: 120, scrollLeft: 0 });
    frameDocument.scrollingElement.scrollTop = 300;

    // A smooth scrollIntoView moves an inner pane and the page in the same frame.
    documentTarget.emit("scroll", { target: pane });
    documentTarget.emit("scroll", { target: frameDocument });
    expect(frames.pending()).toBe(1);
    frames.flush();

    expect(postedScrolls(parentPostMessage)).toEqual([
      expect.objectContaining({ scrollTop: 120, scrollLeft: 0, isDocument: false }),
      expect.objectContaining({ scrollTop: 300, scrollLeft: 0, isDocument: true }),
    ]);
  });

  it("posts how far each scroller could scroll, so the end can be told from a short scroll", () => {
    const { button, documentTarget, frameDocument, frameWindow, install, parentPostMessage } =
      createCaptureHarness();
    const frames = deferFrames(frameWindow);
    install();
    // An inner pane that scrolls 117 px at most, and a page whose end depends on
    // how tall the preview is (1223 px of content in an 800 px preview).
    const pane = Object.assign(button, {
      scrollTop: 100,
      scrollLeft: 0,
      scrollHeight: 275,
      clientHeight: 158,
      scrollWidth: 400,
      clientWidth: 400,
    });
    Object.assign(frameDocument.scrollingElement, {
      scrollTop: 423,
      scrollHeight: 1223,
      clientHeight: 800,
      scrollWidth: 432,
      clientWidth: 432,
    });

    documentTarget.emit("scroll", { target: pane });
    documentTarget.emit("scroll", { target: frameDocument });
    frames.flush();

    expect(postedScrolls(parentPostMessage)).toEqual([
      expect.objectContaining({
        scrollTop: 100,
        maxScrollTop: 117,
        maxScrollLeft: 0,
        isDocument: false,
      }),
      expect.objectContaining({
        scrollTop: 423,
        maxScrollTop: 423,
        maxScrollLeft: 0,
        isDocument: true,
      }),
    ]);
  });

  it("posts a scroller once per frame, however often and under whichever name it scrolled", () => {
    const { button, documentTarget, frameDocument, frameWindow, install, parentPostMessage } =
      createCaptureHarness();
    const frames = deferFrames(frameWindow);
    install();
    const pane = Object.assign(button, { scrollTop: 40, scrollLeft: 0 });

    documentTarget.emit("scroll", { target: pane });
    documentTarget.emit("scroll", { target: pane });
    // The page scrolls as the document, the window, <body> or <html>.
    documentTarget.emit("scroll", { target: frameDocument });
    documentTarget.emit("scroll", { target: frameWindow });
    documentTarget.emit("scroll", { target: frameDocument.body });
    documentTarget.emit("scroll", { target: frameDocument.documentElement });
    frames.flush();

    expect(postedScrolls(parentPostMessage)).toEqual([
      expect.objectContaining({ scrollTop: 40, isDocument: false }),
      expect.objectContaining({ scrollTop: 0, isDocument: true }),
    ]);

    // The next frame starts empty.
    documentTarget.emit("scroll", { target: pane });
    frames.flush();
    expect(postedScrolls(parentPostMessage)).toHaveLength(3);
  });
});
