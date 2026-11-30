import test from "node:test";
import assert from "node:assert/strict";
import { DEMO_CATALOG } from "../app/lib/findbuddy.ts";
import { comparisonCourses, comparisonDetails, comparisonPair } from "../app/lib/tutorComparison.ts";

const now = Date.parse("2026-12-01T07:00:00Z");
const tutor = {
  ...DEMO_CATALOG.tutors[1],
  offerings: [
    { id: "math", title: "SAT Math", subject: "Математика", exam: "SAT", languages: ["Русский"], format: "online", city: "", price: 6000, active: true },
    { id: "physics", title: "Физика ЕНТ", subject: "Физика", exam: "ЕНТ", languages: ["Қазақша"], format: "in_person", city: "Алматы", price: 3000, active: true },
    { id: "inactive", title: "Архив", subject: "Математика", exam: "SAT", languages: ["Русский"], format: "online", city: "", price: 0, active: false },
  ],
};
const slot = {
  ...DEMO_CATALOG.groups[0], id: "nearest", tutor_id: tutor.id, offering_id: "math",
  title: "Математика", subject: "Математика", exam: "SAT", city: "Онлайн", language: "Русский",
  capacity: 1, reserved: 0, price: 6000, starts_at: "2026-12-01T09:00:00Z",
};

test("comparison ties free pricing and the nearest lesson to one actual active direction", () => {
  const courses = comparisonCourses(tutor);
  assert.deepEqual(courses.map((course) => course.id), ["physics", "math"]);
  const math = courses.find((course) => course.id === "math");
  const freeLater = { ...slot, id: "free-later", price: 0, starts_at: "2026-12-02T09:00:00Z" };
  const slots = [freeLater, slot,
    { ...slot, id: "other-direction", offering_id: "physics", price: 0 },
    { ...slot, id: "other-teacher", tutor_id: "someone-else", price: 0 },
  ];
  const result = comparisonDetails(tutor, math, slots, now);
  assert.equal(result.next.id, slot.id);
  assert.equal(result.next.price, 6000);
  assert.equal(result.price, 0);
  assert.deepEqual(slots.map((item) => item.id), ["free-later", "nearest", "other-direction", "other-teacher"]);
  assert.equal(comparisonDetails(tutor, courses[0], slots, now).next, undefined);
  assert.equal(comparisonDetails(tutor, courses[0], slots, now).price, 3000);
});

test("comparison never offers full, closed, expired, mismatched or group lessons", () => {
  const math = comparisonCourses(tutor).find((course) => course.id === "math");
  for (const change of [
    { reserved: 1 }, { enrollment_closed: true }, { capacity: 4 },
    { starts_at: "2026-12-01T07:29:59Z" }, { starts_at: "not-a-date" },
    { language: "English" }, { city: "Алматы" }, { subject: "Физика" }, { exam: "ЕНТ" },
    { offering_id: "unknown-direction" }, { tutor_id: "someone-else" },
  ]) {
    const result = comparisonDetails(tutor, math, [{ ...slot, price: 0, ...change }], now);
    assert.equal(result.next, undefined, JSON.stringify(change));
    assert.equal(result.price, 6000);
  }
  const legacySlot = { ...slot, offering_id: null, starts_at: "2026-12-01T07:30:00Z" };
  assert.equal(comparisonDetails(tutor, math, [legacySlot], now).next.id, slot.id);
});

test("comparison supports legacy profiles and does not invent a price for unpublished directions", () => {
  const legacy = DEMO_CATALOG.tutors[1];
  assert.equal(comparisonCourses(legacy).length, 1);
  assert.equal(comparisonCourses(legacy)[0].price, legacy.price);
  const unpublished = { ...tutor, offerings: tutor.offerings.filter((item) => !item.active) };
  assert.deepEqual(comparisonCourses(unpublished), []);
  assert.deepEqual(comparisonDetails(unpublished, undefined, [slot], now), { next: undefined, price: null });
});

test("removing or replacing saved choices always produces two different available profiles or an empty pair", () => {
  const tutors = DEMO_CATALOG.tutors;
  assert.deepEqual(comparisonPair(tutors, tutors[1].id, tutors[1].id).map((t) => t.id), [tutors[1].id, tutors[0].id]);
  assert.deepEqual(comparisonPair(tutors.slice(1), tutors[0].id, tutors[1].id).map((t) => t.id), [tutors[1].id, tutors[2].id]);
  assert.deepEqual(comparisonPair([tutors[0]], "unknown", "unknown"), []);
  assert.deepEqual(comparisonPair([], "unknown", "unknown"), []);
});
