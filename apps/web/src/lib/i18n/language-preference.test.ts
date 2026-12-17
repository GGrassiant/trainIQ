import { createServerEntry, getResponseHeaders } from "@tanstack/react-start/server";
import { expect, it } from "vitest";
import { validateLanguagePreference, writeLanguagePreference } from "./locale.server";

function applyPreference(input: unknown) {
  const entry = createServerEntry({
    fetch() {
      writeLanguagePreference(validateLanguagePreference(input));
      return new Response(null, { headers: [...getResponseHeaders()] });
    },
  });

  return entry.fetch(new Request("https://trainiq.test/", {
    method: "POST",
    headers: { Cookie: "trainiq_language=fr; other=value" },
  }));
}

it("sets a persistent cookie for an explicit preference", async () => {
  const response = await applyPreference("es");

  expect(response.status).toBe(200);
  expect(response.headers.getSetCookie()).toEqual([
    expect.stringMatching(/^trainiq_language=es; /),
  ]);
  const cookie = response.headers.get("Set-Cookie");
  expect(cookie).toContain("Max-Age=31536000");
  expect(cookie).toContain("Path=/");
  expect(cookie).toContain("HttpOnly");
  expect(cookie).toContain("Secure");
  expect(cookie).toContain("SameSite=Lax");
});

it("expires the preference cookie when returning to Automatic", async () => {
  const response = await applyPreference("auto");

  expect(response.status).toBe(200);
  expect(response.headers.getSetCookie()).toEqual([
    expect.stringMatching(/^trainiq_language=; .*Max-Age=0/),
  ]);
  expect(response.headers.get("Set-Cookie")).toContain("Path=/");
});

it.each(["de", "fr-CA", ["es"], { language: "en" }, undefined])(
  "rejects invalid preference %j without writing or clearing a cookie",
  async (input) => {
    const response = await applyPreference(input);

    expect(response.status).toBe(400);
    expect(response.headers.getSetCookie()).toEqual([]);
  },
);
