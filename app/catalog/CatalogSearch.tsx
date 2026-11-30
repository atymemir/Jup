"use client";

import { useEffect, useId, useRef, useState } from "react";
import { FB_CITIES, FB_EXAMS, FB_LANGUAGES, FB_SUBJECTS, money } from "../lib/findbuddy";
import { initialFilters, type CatalogFilters, type CatalogSearch as SearchState } from "../lib/catalogSearch";
import { Icon } from "../ui/Icon";
import st from "./catalog-search.module.css";

type Criteria = { filters: CatalogFilters; onlyAvailable: boolean };
type Chip = { label: string; clear: () => void };

function FilterFields({ value, change, resetKey = 0 }: { value: Criteria; change: (next: Criteria) => void; resetKey?: number }) {
  const id = useId();
  const { filters, onlyAvailable } = value;
  function field(key: keyof CatalogFilters, next: string | number) {
    change({ ...value, filters: { ...filters, [key]: next } });
  }
  return <div className={st.fields}>
    <label>Предмет<select value={filters.subject} onChange={(e) => field("subject", e.target.value)}><option value="">Все предметы</option>{FB_SUBJECTS.map((subject) => <option key={subject}>{subject}</option>)}</select></label>
    <label>Бюджет за 60 минут<select aria-label="Бюджет за 60 минут" value={filters.maxPrice} onChange={(e) => field("maxPrice", Number(e.target.value))}>
      <option value={100000}>Любой бюджет</option><option value={0}>Бесплатные занятия</option>
      {[3000, 5000, 7000, 10000].map((price) => <option key={price} value={price}>До {money(price)}</option>)}
      {![0, 3000, 5000, 7000, 10000, 100000].includes(filters.maxPrice) && <option value={filters.maxPrice}>До {money(filters.maxPrice)}</option>}
    </select></label>
    <label>До, ₸ за занятие<input key={filters.maxPrice + ":" + resetKey} type="number" name={id + "-budget"} min={0} max={100000} step={1} placeholder="Точная сумма" defaultValue={filters.maxPrice === 100000 ? "" : filters.maxPrice} onInput={(e) => e.currentTarget.setCustomValidity("")} onBlur={(e) => {
      const budget = Number(e.target.value);
      e.currentTarget.setCustomValidity(budget > 0 && budget < 500 ? "Укажите 0 для бесплатных занятий или бюджет от 500 ₸." : "");
      if (!e.currentTarget.validity.valid) { e.currentTarget.reportValidity(); return; }
      field("maxPrice", e.target.value === "" ? 100000 : budget);
    }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }} /></label>
    <label>Язык объяснения<select value={filters.language} onChange={(e) => field("language", e.target.value)}><option value="">Любой язык</option>{FB_LANGUAGES.map((language) => <option key={language}>{language}</option>)}</select></label>
    <label>Формат / город<select value={filters.city} onChange={(e) => field("city", e.target.value)}><option value="">Все города и онлайн</option>{FB_CITIES.map((city) => <option key={city}>{city}</option>)}</select></label>
    <label className={st.available}><input type="checkbox" checked={onlyAvailable} onChange={(e) => change({ ...value, onlyAvailable: e.target.checked })} /><span><strong>Можно записаться сейчас</strong><small>Есть свободный индивидуальный час</small></span></label>
  </div>;
}

function MobileFilters({ value, change, close, count, loading }: {
  value: Criteria; change: (next: Criteria) => void; close: () => void;
  count: (next: Criteria) => number; loading: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [draft, setDraft] = useState(value);
  const [resetKey, setResetKey] = useState(0);
  useEffect(() => {
    const element = dialog.current!; element.showModal(); heading.current?.focus();
    return () => element.close();
  }, []);
  return <dialog ref={dialog} className={st.dialog} aria-labelledby="catalog-filter-title" onCancel={close} onClose={(event) => { if (!event.currentTarget.open) close(); }}>
    <form onSubmit={(event) => { event.preventDefault(); change(draft); close(); }}>
      <header><div><p>Ваши условия</p><h2 id="catalog-filter-title" tabIndex={-1} ref={heading}>Настроим поиск</h2></div><button type="button" onClick={close} aria-label="Закрыть фильтры"><Icon name="close" /></button></header>
      <FilterFields value={draft} change={setDraft} resetKey={resetKey} />
      <footer><button type="button" className="secondary" onClick={() => { setResetKey((key) => key + 1); setDraft({ filters: { ...initialFilters, query: draft.filters.query, exam: draft.filters.exam }, onlyAvailable: false }); }}>Сбросить условия</button><button type="submit" className="primary">{loading ? "Применить фильтры" : "Показать анкеты · " + count(draft)}</button></footer>
      <p className={st.draftNote}>Условия применятся после нажатия кнопки.</p>
    </form>
  </dialog>;
}

export function CatalogSearch({ filters, onlyAvailable, active, loading, change, clear, guide, count }: {
  filters: CatalogFilters; onlyAvailable: boolean; active: Chip[]; loading: boolean;
  change: (next: Partial<SearchState>) => void; clear: () => void; guide: () => void;
  count: (next: Criteria) => number;
}) {
  const [open, setOpen] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  function clearAll() { setResetKey((key) => key + 1); clear(); }
  const criteria = { filters, onlyAvailable };
  const filterCount = [filters.subject, filters.language, filters.city, filters.maxPrice < 100000, onlyAvailable].filter(Boolean).length;
  function showResults() {
    const results = document.getElementById("fb-results");
    results?.focus({ preventScroll: true });
    results?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
  }
  return <>
    <header className={st.intro}>
      <div><p className={st.eyebrow}>Учёба начинается с вашего человека</p><h1>Найдите того,<br />{" "}<em>с кем понятно.</em></h1><p className={st.lead}>Под вашу цель, язык и комфортный бюджет.</p></div>
      <aside className={st.guide}><span className={st.guideIcon}><Icon name="teacher" size={24} /></span><div><h2>С кого начать?</h2><p>Три шага — и ваш запрос готов.</p></div><button type="button" onClick={guide}>Помочь с выбором <Icon name="send" size={14} /></button></aside>
    </header>
    <section className={st.queryPanel} id="fb-search-panel" aria-label="Поиск преподавателя">
      <form role="search" className={st.search} onSubmit={(event) => { event.preventDefault(); showResults(); }}>
        <label><Icon name="search" size={22} /><input id="fb-search" type="search" aria-label="Поиск" placeholder="Предмет, тема или имя преподавателя" value={filters.query} maxLength={120} onChange={(e) => change({ filters: { ...filters, query: e.target.value } })} /></label>
        <button type="submit" className="primary">Найти преподавателя <span aria-hidden="true">→</span></button>
      </form>
      <div className={st.quickRow}><div className={st.exams} role="group" aria-label="Выберите экзамен">{["", ...FB_EXAMS].map((exam) => <button type="button" key={exam} aria-pressed={filters.exam === exam} onClick={() => change({ filters: { ...filters, exam } })}>{exam === "Школьная программа" ? "Школа" : exam || "Все цели"}</button>)}</div><button type="button" className={st.mobileToggle} onClick={() => setOpen(true)} aria-haspopup="dialog"><Icon name="filters" size={18} /> Фильтры {filterCount > 0 && <b>{filterCount}</b>}</button></div>
      {active.length > 0 && <div className={st.chips} aria-label="Выбранные условия">{active.map((chip) => <button type="button" key={chip.label} onClick={chip.clear} aria-label={"Убрать фильтр: " + chip.label}>{chip.label}<Icon name="close" size={12} /></button>)}<button type="button" className={st.clear} onClick={clearAll}>Сбросить</button></div>}
    </section>
    <aside className={st.sidebar} aria-label="Фильтры поиска"><div className={st.sidebarHead}><h2><Icon name="filters" size={18} /> Ваши условия</h2>{active.length > 0 && <button type="button" onClick={clearAll}>Сбросить</button>}</div><FilterFields value={criteria} change={change} resetKey={resetKey} /><div className={st.reassurance}><Icon name="check" size={18} /><p>Сначала познакомьтесь<small>Написать преподавателю можно до записи на урок.</small></p></div></aside>
    {open && <MobileFilters value={criteria} change={(next) => { change(next); requestAnimationFrame(showResults); }} close={() => setOpen(false)} count={count} loading={loading} />}
  </>;
}
