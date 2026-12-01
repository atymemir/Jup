import type { CatalogFilters } from "./catalogSearch";

export function catalogRelaxations(
  filters: CatalogFilters,
  onlyAvailable: boolean,
  count: (filters: CatalogFilters, onlyAvailable: boolean) => number,
) {
  const candidates: { label: string; filters: CatalogFilters; onlyAvailable: boolean }[] = [];
  if (onlyAvailable)
    candidates.push({ label: "Включить время по договорённости", filters, onlyAvailable: false });
  for (const [key, label, value] of [
    ["maxPrice", "Без ограничения бюджета", 100000],
    ["city", "Любой город и онлайн", ""],
    ["language", "Любой язык", ""],
    ["query", "Без поискового текста", ""],
    ["exam", "Любая учебная цель", ""],
    ["subject", "Все предметы", ""],
  ] as const) {
    if (filters[key] !== value)
      candidates.push({ label, filters: { ...filters, [key]: value }, onlyAvailable });
  }
  return candidates
    .map((candidate) => ({ ...candidate, count: count(candidate.filters, candidate.onlyAvailable) }))
    .filter((candidate) => candidate.count > 0)
    .slice(0, 3);
}
