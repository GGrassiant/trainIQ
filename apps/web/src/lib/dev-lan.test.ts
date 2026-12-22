import { describe, expect, it } from "vitest";
import { allowLanRequest, assertDemoBind } from "../../vite.config";

describe("development LAN access", () => {
  it("rejects demo on LAN and non-loopback binds", () => {
    for (const host of ["0.0.0.0", "192.168.1.1", true, undefined]) {
      expect(() => assertDemoBind(true, false, host)).toThrow(/loopback/);
    }
    expect(() => assertDemoBind(true, true, "127.0.0.1")).toThrow(/loopback/);
    for (const host of ["127.0.0.1", "localhost", "::1"]) {
      expect(() => assertDemoBind(true, false, host)).not.toThrow();
    }
    expect(() => assertDemoBind(false, true, "0.0.0.0")).not.toThrow();
  });
  it("permits the launcher on loopback and the selected local interface", () => {
    expect(allowLanRequest("127.0.0.1", "127.0.0.1", "/__trainiq_dev", "GET")).toBe(true);
    expect(allowLanRequest("192.0.2.1", "192.0.2.1", "/settings", "GET")).toBe(true);
  });

  it("limits network peers to Mobile API routes and methods", () => {
    expect(allowLanRequest("192.0.2.2", "192.0.2.1", "/api/training-philosophy?x=1", "PUT")).toBe(true);
    expect(allowLanRequest("192.0.2.2", "192.0.2.1", "/api/training-overview", "GET")).toBe(true);
    expect(allowLanRequest("192.0.2.2", "192.0.2.1", "/api/training-philosophy", "GET")).toBe(true);
    expect(allowLanRequest("192.0.2.2", "192.0.2.1", "/api/training-overview", "PUT")).toBe(false);
    expect(allowLanRequest("192.0.2.2", "192.0.2.1", "/__trainiq_dev", "GET")).toBe(false);
    expect(allowLanRequest("192.0.2.2", "192.0.2.1", "/settings", "GET")).toBe(false);
    expect(allowLanRequest("192.0.2.2", "192.0.2.1", "/api/training-philosophy", "POST")).toBe(false);
    expect(allowLanRequest("192.0.2.2", "192.0.2.1", "/api/training-philosophy/", "GET")).toBe(false);
    expect(allowLanRequest("192.0.2.2", "192.0.2.1", "/api/training-overview", "DELETE")).toBe(false);
  });
});
