import { describe, expect, it } from "vite-plus/test";
import { RAJ_DEFAULT_SERVER_URL, rajServerUrlOf } from "./protocol";

describe("rajServerUrlOf", () => {
  it("accepts loopback origins and normalizes trailing slashes", () => {
    expect(rajServerUrlOf(" http://127.0.0.1:8081/ ")).toEqual({
      ok: true,
      url: RAJ_DEFAULT_SERVER_URL,
    });
    expect(rajServerUrlOf("http://localhost:8091")).toEqual({
      ok: true,
      url: "http://localhost:8091",
    });
    expect(rajServerUrlOf("http://[::1]:8081")).toEqual({
      ok: true,
      url: "http://[::1]:8081",
    });
  });

  it("refuses remote hosts, HTTPS, paths, queries, credentials, and invalid input", () => {
    for (const raw of [
      "http://192.168.1.20:8081",
      "http://example.com:8081",
      "https://127.0.0.1:8081",
      "http://127.0.0.1:8081/v1",
      "http://127.0.0.1:8081/?x=1",
      "http://user:pass@127.0.0.1:8081",
      "8081",
      "",
    ]) {
      const parsed = rajServerUrlOf(raw);
      expect(parsed.ok).toBe(false);
    }
    expect(rajServerUrlOf("http://example.com:8081")).toEqual({
      ok: false,
      error: expect.stringContaining("Raj"),
    });
  });
});
