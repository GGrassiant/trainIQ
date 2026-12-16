import { afterEach, expect, it, vi } from "vitest";
import server from "./server";

afterEach(() => {
  vi.restoreAllMocks();
});

it("returns a client closed response for a disconnected request", async () => {
  const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
  const disconnect = Object.assign(new Error("aborted"), { code: "ECONNRESET" });
  const request = new Request("http://localhost/api/training-overview", {
    signal: AbortSignal.abort(disconnect),
  });

  const response = await server.fetch(request);

  expect(response.status).toBe(499);
  expect(await response.text()).toBe("");
  expect(errorLog).not.toHaveBeenCalled();
});

it("logs an unrelated error even when the request has been canceled", async () => {
  const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
  const failure = Object.assign(new Error("Upstream connection reset"), { code: "ECONNRESET" });
  const request = new Request("http://localhost/api/training-overview", {
    signal: AbortSignal.abort(),
  });
  vi.spyOn(request, "signal", "get").mockImplementationOnce(() => {
    throw failure;
  });

  const response = await server.fetch(request);

  expect(response.status).toBe(500);
  expect(errorLog).toHaveBeenCalledExactlyOnceWith(failure);
});
