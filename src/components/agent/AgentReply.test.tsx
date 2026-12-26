import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { copyTextToClipboard } from "../../utils/clipboard";
import AgentReply from "./AgentReply";

vi.mock("../../utils/clipboard", () => ({
  copyTextToClipboard: vi.fn<typeof copyTextToClipboard>(async () => true),
}));

describe("AgentReply", () => {
  it("renders code and emphasis without interpreting HTML from a recording", () => {
    const { container } = render(
      <AgentReply
        text={
          '**Example** with `counter`\n<img src="https://example.com/">\n```html\n<img src="test">\n```'
        }
      />,
    );
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("strong")).toHaveTextContent("Example");
    expect(container.querySelector("code")).toHaveTextContent("counter");
    expect(container.querySelector("pre")).toHaveTextContent('<img src="test">');
  });

  it("shows code while streaming and copies only the code, including indentation", async () => {
    const prefix = "Try this\n```ts\n";
    const code = "if (ok) {\n  run();\n}";
    const { container, rerender } = render(<AgentReply text={prefix + code} />);
    expect(container.querySelector("pre")?.textContent).toBe(code);
    rerender(<AgentReply text={prefix + code + "\n```\nDone"} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy code" }));
    expect(await screen.findByText("Copied")).toBeInTheDocument();
    expect(copyTextToClipboard).toHaveBeenCalledWith(code);
    expect(screen.getByText("Done")).toBeInTheDocument();
  });
});
