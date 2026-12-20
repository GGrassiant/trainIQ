import { emptyDraft, parseDraft, previewRestDays, toDraft, type TrainingTargets } from "@trainiq/training-philosophy";
import { expect, expectTypeOf, it } from "vitest";
import { z } from "zod";
import { trainingTargetsSchema } from "./training-philosophy";

const targets = { activeDaysPerWeek: 5, cardioSessionsPerWeek: 3, strengthSessionsPerWeek: 2 };
const draft = { activeDaysPerWeek: "5", cardioSessionsPerWeek: "3", strengthSessionsPerWeek: "2" };

it("keeps the Node payload schema aligned with the shared contract", () => {
  expectTypeOf<z.infer<typeof trainingTargetsSchema>>().toEqualTypeOf<TrainingTargets>();
});

it("converts saved targets to a draft and prepares all fields for saving", () => {
  expect(emptyDraft).toEqual({ activeDaysPerWeek: "", cardioSessionsPerWeek: "", strengthSessionsPerWeek: "" });
  expect(toDraft(targets)).toEqual(draft);
  expect(parseDraft(draft)).toEqual(targets);
  expect(parseDraft({ activeDaysPerWeek: " -0 ", cardioSessionsPerWeek: " -3 ", strengthSessionsPerWeek: " 2 " })).toEqual({
    activeDaysPerWeek: -0, cardioSessionsPerWeek: -3, strengthSessionsPerWeek: 2,
  });
});

it.each(["", "  ", "1.5", "1e2", "+1", "9007199254740992", "-9007199254740992"])(
  "rejects a non-integer or unsafe draft value %j",
  (value) => {
    for (const field of Object.keys(draft) as (keyof typeof draft)[]) {
      expect(parseDraft({ ...draft, [field]: value })).toBeNull();
    }
  },
);

it("accepts safe integer extremes without applying Rails ranges", () => {
  expect(parseDraft({ activeDaysPerWeek: "9007199254740991", cardioSessionsPerWeek: "-9007199254740991", strengthSessionsPerWeek: "0" })).toEqual({
    activeDaysPerWeek: Number.MAX_SAFE_INTEGER, cardioSessionsPerWeek: Number.MIN_SAFE_INTEGER, strengthSessionsPerWeek: 0,
  });
});

it.each([["0", 7], [" 5 ", 2], ["7", 0], ["-0", 7], ["", null], ["1.5", null], ["-1", null], ["8", null], ["9007199254740992", null]] as const)(
  "previews rest days for %j",
  (value, expected) => expect(previewRestDays(value)).toBe(expected),
);
