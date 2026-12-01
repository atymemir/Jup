import test from "node:test";
import assert from "node:assert/strict";
import {
  initialFilters,
  readCatalogSearch,
  catalogSearchParams,
} from "../app/lib/catalogSearch.ts";
import {
  filterTutors,
  matchCatalogTutors,
  catalogTutorDetails,
  DEMO_CATALOG,
  FB_SUBJECTS,
  FB_EXAMS,
  FB_LANGUAGES,
  FB_CITIES,
} from "../app/lib/findbuddy.ts";
import { catalogRelaxations } from "../app/lib/catalogRelaxations.ts";
const choices = {
  subject: FB_SUBJECTS,
  exam: FB_EXAMS,
  language: FB_LANGUAGES,
  city: FB_CITIES,
};

test("shared catalog searches retain all criteria, view and unrelated URL parameters", () => {
  const next = {
    filters: {
      ...initialFilters,
      query: "SAT Math",
      subject: "Математика",
      exam: "SAT",
      language: "Русский",
      city: "Онлайн",
      maxPrice: 7000,
    },
    view: "saved",
    sortBy: "time",
    onlyAvailable: true,
  };
  const encoded = catalogSearchParams("ref=friend", next);
  assert.deepEqual(readCatalogSearch(encoded, choices), next);
  assert.equal(new URLSearchParams(encoded).get("ref"), "friend");
  const reset = catalogSearchParams(encoded, {
    filters: initialFilters,
    onlyAvailable: false,
    view: "list",
    sortBy: "price",
  });
  assert.equal(reset, "ref=friend");
});

test("malformed shared searches cannot install invalid budgets or filter options", () => {
  for (const budget of ["NaN", "-1", "499", "100001", "2000.5"]) {
    const parsed = readCatalogSearch(
      `budget=${budget}&subject=unknown&view=unknown&sort=unknown`,
      choices,
    );
    assert.deepEqual(parsed.filters, initialFilters);
    assert.equal(parsed.view, "list");
    assert.equal(parsed.sortBy, "price");
  }
});

test("search finds a tutor from words in any order and education, with ё/е equivalence", () => {
  assert.equal(
    filterTutors(DEMO_CATALOG.tutors, {
      ...initialFilters,
      query: "SAT математика",
    })[0]?.id,
    "demo-sat",
  );
  const tutor = {
    ...DEMO_CATALOG.tutors[0],
    education: "Университет",
    bio: "Разберём сложные задания",
  };
  assert.equal(
    filterTutors([tutor], { ...initialFilters, query: "университет разберем" })
      .length,
    1,
  );
  assert.equal(
    filterTutors([tutor], { ...initialFilters, query: "несуществующая тема" })
      .length,
    0,
  );
});

test("multi-direction filters match one actual offer and retain a free-only shared budget", () => {
  const tutor = {
    ...DEMO_CATALOG.tutors[0],
    offerings: [
      {
        id: "paid",
        subject: "География",
        exam: "ЕНТ",
        languages: ["Русский"],
        format: "in_person",
        city: "Алматы",
        price: 5000,
        title: "География ЕНТ",
        description: "Подготовка",
        active: true,
      },
      {
        id: "free",
        subject: "Математика",
        exam: "SAT",
        languages: ["English"],
        format: "online",
        city: "",
        price: 0,
        title: "SAT Math",
        description: "Вводный урок",
        active: true,
      },
    ],
  };
  const filters = {
    ...initialFilters,
    subject: "Математика",
    exam: "SAT",
    language: "English",
    city: "Онлайн",
    maxPrice: 0,
  };
  assert.equal(filterTutors([tutor], filters).length, 1);
  for (const mismatch of [
    { subject: "География" },
    { language: "Русский" },
    { city: "Алматы" },
  ])
    assert.equal(filterTutors([tutor], { ...filters, ...mismatch }).length, 0);
  const encoded = catalogSearchParams("", {
    filters,
    view: "list",
    sortBy: "price",
    onlyAvailable: false,
  });
  assert.equal(readCatalogSearch(encoded, choices).filters.maxPrice, 0);
  assert.equal(
    readCatalogSearch("", choices).filters.maxPrice,
    initialFilters.maxPrice,
  );
});

test("catalogue search accepts English and Kazakh subject, exam and language terms", () => {
  for (const query of ["SAT mathematics", "SAT math", "SAT орысша"])
    assert.equal(
      filterTutors(DEMO_CATALOG.tutors, { ...initialFilters, query })[0]?.id,
      "demo-sat",
    );
  for (const query of ["geography UNT", "география ҰБТ", "geography kazakh"])
    assert.equal(
      filterTutors(DEMO_CATALOG.tutors, { ...initialFilters, query })[0]?.id,
      "demo-geo",
    );
  for (const query of ["English IELTS", "ағылшын IELTS"])
    assert.equal(
      filterTutors(DEMO_CATALOG.tutors, { ...initialFilters, query })[0]?.id,
      "demo-ielts",
    );
});

test("catalog matching includes a discounted lesson and checks all slot criteria", () => {
  const tutor = DEMO_CATALOG.tutors.find((item) => item.id === "demo-sat");
  const slot = {
    ...DEMO_CATALOG.groups[0],
    id: "discount",
    tutor_id: tutor.id,
    capacity: 1,
    subject: "Математика",
    exam: "SAT",
    language: "Русский",
    city: "Онлайн",
    price: 0,
  };
  const available = new Map([[tutor.id, [slot]]]);
  const filters = { ...initialFilters, subject: "Математика", maxPrice: 0 };
  const matches = matchCatalogTutors([tutor], filters, available, true);
  assert.deepEqual(matches.tutors.map((item) => item.id), [tutor.id]);
  assert.equal(matches.slotsByTutor.get(tutor.id)[0].price, 0);
  assert.equal(matchCatalogTutors([tutor], filters, new Map()).tutors.length, 0);
  assert.equal(matchCatalogTutors([tutor], filters, new Map(), true).tutors.length, 0);
  assert.equal(matchCatalogTutors([tutor], { ...filters, language: "English" }, available, true).tutors.length, 0);
  assert.equal(matchCatalogTutors([tutor], initialFilters, new Map()).tutors.length, 1);
});

test("empty search hints count real matches and change only one condition", () => {
  const filters = { ...initialFilters, subject: "Математика", exam: "SAT", maxPrice: 3000 };
  const count = (next, onlyAvailable) => matchCatalogTutors(DEMO_CATALOG.tutors, next, new Map(), onlyAvailable).tutors.length;
  const suggestions = catalogRelaxations(filters, false, count);
  assert.equal(suggestions.length, 1);
  assert.equal(suggestions[0].label, "Без ограничения бюджета");
  assert.equal(suggestions[0].count, 1);
  assert.deepEqual(suggestions[0].filters, { ...filters, maxPrice: 100000 });
  assert.equal(filters.maxPrice, 3000);
  const unavailable = catalogRelaxations(initialFilters, true, count);
  assert.equal(unavailable.length, 1);
  assert.equal(unavailable[0].onlyAvailable, false);
  assert.equal(unavailable[0].count, DEMO_CATALOG.tutors.length);
  assert.deepEqual(catalogRelaxations(filters, false, () => 0), []);
});

test("catalog cards explain only matching conditions and show the actual booked lesson direction", () => {
  const tutor = { ...DEMO_CATALOG.tutors[1], offerings: [
    { id: "math", title: "SAT Math", subject: "Математика", exam: "SAT", languages: ["Русский"], format: "online", city: "", price: 6000, active: true },
    { id: "physics", title: "Физика ЕНТ", subject: "Физика", exam: "ЕНТ", languages: ["Қазақша"], format: "in_person", city: "Алматы", price: 3000, active: true },
  ] };
  const lesson = { ...DEMO_CATALOG.groups[0], id: "free-physics", offering_id: "physics", tutor_id: tutor.id, title: "Разбор задач по физике", capacity: 1, subject: "Физика", exam: "ЕНТ", language: "Қазақша", city: "Алматы", price: 0 };
  const details = catalogTutorDetails(tutor, { ...initialFilters, maxPrice: 0, language: "Қазақша", city: "Алматы" }, lesson);
  assert.equal(details.tutor.subject, "Физика");
  assert.equal(details.tutor.exam, "ЕНТ");
  assert.equal(details.tutor.price, 0);
  assert.equal(details.direction, lesson.title);
  assert.deepEqual(details.matches, ["Бесплатное занятие", "Қазақша", "Алматы"]);
  const mismatches = catalogTutorDetails(tutor, { ...initialFilters, language: "English", city: "Онлайн" }, lesson);
  assert.deepEqual(mismatches.matches, []);
  assert.equal(tutor.subject, "Математика");
  const noSlot = catalogTutorDetails(tutor, { ...initialFilters, subject: "Математика", exam: "SAT", maxPrice: 7000 });
  assert.equal(noSlot.tutor.price, 6000);
  assert.equal(noSlot.direction, "SAT Math");
  assert.ok(noSlot.matches.includes("В вашем бюджете"));
});
