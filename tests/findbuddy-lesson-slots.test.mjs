import test from "node:test";
import assert from "node:assert/strict";
import { individualLessonSlots, lessonClock, lessonDirectionKey, lessonSlotDays } from "../app/lib/lessonSlots.ts";

test("lesson choices group by Kazakhstan's day and preserve chronological order across midnight", () => {
  const slots = [
    { id: "later", starts_at: "2026-11-24T00:00:00Z", price: 7000 },
    { id: "midnight", starts_at: "2026-11-23T19:15:00Z", price: 0 },
    { id: "invalid", starts_at: "invalid", price: 5000 },
    { id: "evening", starts_at: "2026-11-23T18:00:00Z", price: 5000 },
  ];
  const groups = lessonSlotDays(slots);
  assert.deepEqual(groups.map((g) => [g.key, g.slots.map((s) => s.id)]), [
    ["2026-11-23", ["evening"]], ["2026-11-24", ["midnight", "later"]],
  ]);
  assert.equal(groups[1].slots[0].price, 0);
  assert.equal(lessonClock(slots[1].starts_at), "00:15");
  assert.equal(lessonClock("invalid"), "Время уточняется");
  assert.deepEqual(slots.map((s) => s.id), ["later", "midnight", "invalid", "evening"]);
});

test("profile schedule excludes closed, full, invalid and group slots while retaining free lessons", () => {
  const slot = { id: "open", starts_at: "2026-12-10T09:00:00Z", price: 0, capacity: 1, reserved: 0 };
  const slots = [slot,
    { ...slot, id: "full", reserved: 1 },
    { ...slot, id: "closed", enrollment_closed: true },
    { ...slot, id: "group", capacity: 4 },
    { ...slot, id: "invalid", starts_at: "no-date" },
  ];
  assert.deepEqual(individualLessonSlots(slots), [slot]);
  assert.equal(slots.length, 5);
  assert.equal(individualLessonSlots(slots)[0].price, 0);
});

test("direction identity preserves an offering across dates and separates legacy subjects and languages", () => {
  const first = { offering_id: "math", subject: "Математика", exam: "SAT", language: "Русский", city: "Онлайн" };
  assert.equal(lessonDirectionKey(first), lessonDirectionKey({ ...first, starts_at: "2026-12-11T09:00:00Z", price: 0 }));
  assert.notEqual(lessonDirectionKey(first), lessonDirectionKey({ ...first, offering_id: "physics" }));
  const legacy = { ...first, offering_id: null };
  assert.notEqual(lessonDirectionKey(legacy), lessonDirectionKey({ ...legacy, language: "English" }));
  assert.notEqual(lessonDirectionKey(legacy), lessonDirectionKey({ ...legacy, subject: "Физика" }));
  assert.notEqual(lessonDirectionKey(legacy), lessonDirectionKey({ ...legacy, city: "Алматы" }));
});
