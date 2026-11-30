"use client";

import { useEffect, useRef, useState } from "react";
import { lessonDate, money, type Tutor, type Group } from "../lib/findbuddy";
import { comparisonCourses, comparisonDetails, comparisonPair } from "../lib/tutorComparison";
import { tutorPortrait } from "./TutorCard";
import { TutorPhoto } from "./TutorProfile";
import { Icon } from "../ui/Icon";
import st from "./comparison.module.css";

export function SavedComparison({ tutors, local, available, now, profile, write, book, remove, close }: {
  tutors: Tutor[];
  local: boolean;
  available: (id: string) => Group[];
  now: number;
  profile: (id: string) => void;
  write: (id: string) => void;
  book: (lesson: Group) => void;
  remove: (id: string) => boolean;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [left, setLeft] = useState(tutors[0]?.id ?? "");
  const [right, setRight] = useState(tutors[1]?.id ?? "");
  const [courses, setCourses] = useState<Record<string, string>>({});
  const [onlyDifferences, setOnlyDifferences] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    heading.current?.focus();
    return () => element.close();
  }, []);
  const pair = comparisonPair(tutors, left, right);
  const columns = pair.map((tutor) => {
    const options = comparisonCourses(tutor);
    const course = options.find((option) => option.id === courses[tutor.id]) ?? options[0];
    return { tutor, options, course, ...comparisonDetails(tutor, course, available(tutor.id), now) };
  });
  const rows = [
    { label: "Предмет и цель", values: columns.map(({ course }) => course ? course.subject + " · " + course.exam : "Направления не опубликованы") },
    { label: "Цена за 60 минут", values: columns.map(({ price }) => price === null ? "Уточните у преподавателя" : price === 0 ? "Есть бесплатный урок" : "от " + money(price)), note: "Точная цена зависит от выбранного урока." },
    { label: "Формат", values: columns.map(({ course }) => course?.city || "Не указан") },
    { label: "Язык занятий", values: columns.map(({ course }) => course?.languages.join(", ") || "Не указан") },
    { label: "Опыт", values: columns.map(({ tutor }) => tutor.experience + " г.") },
    { label: "Отзывы", values: columns.map(({ tutor }) => tutor.review_count && tutor.rating != null ? tutor.rating.toLocaleString("ru-KZ") + " из 5 · оценок " + tutor.review_count : "Пока без отзывов") },
    { label: "Ближайший урок", values: columns.map(({ next }) => next ? lessonDate(next.starts_at) + " · UTC+5\n" + (next.price === 0 ? "Бесплатно" : money(next.price)) + " · " + next.language + " · " + next.city : "Время по договорённости") },
    { label: "Образование", values: columns.map(({ tutor }) => tutor.education_entries?.length ? tutor.education_entries.map((entry) => [entry.institution, entry.degree].filter(Boolean).join(" · ")).join("\n") : tutor.education || "Не указано") },
    { label: "Подход к занятиям", values: columns.map(({ tutor }) => tutor.teaching_approach || tutor.bio || "Пока не описан") },
    { label: "Первый урок", values: columns.map(({ tutor }) => tutor.lesson_plan || "Обсудите с преподавателем") },
  ];
  const visibleRows = rows.filter((row) => !onlyDifferences || row.values[0] !== row.values[1]);

  return <dialog ref={dialog} className={st.dialog} aria-labelledby="comparison-title" onCancel={close} onClose={(event) => {
    if (!event.currentTarget.open) close();
  }}>
    <header className={st.header}>
      <div><p className={st.eyebrow}>Ваш короткий список</p><h2 id="comparison-title" tabIndex={-1} ref={heading}>С кем вам будет понятнее?</h2></div>
      <button type="button" className={st.close} aria-label="Закрыть сравнение" onClick={close}><Icon name="close" /></button>
    </header>
    <p className={st.description}>Сравните условия и подход. Напишите преподавателю или выберите ближайший урок.</p>
    {error && <p className={st.error} role="alert">{error}</p>}
    {pair.length === 2 ? <>
      <div className={st.toolbar}>
        <label><input type="checkbox" checked={onlyDifferences} onChange={(event) => setOnlyDifferences(event.target.checked)} /> Только различия</label>
        <span>В избранном · {tutors.length}</span>
      </div>
      <table className={st.table}>
        <caption className="srOnly">Сравнение двух сохранённых преподавателей по выбранным направлениям</caption>
        <colgroup><col className={st.labelColumn} /><col /><col /></colgroup>
        <thead><tr><th scope="col" className={st.criteria}>Условия</th>{columns.map(({ tutor, options, course }, index) => <th key={index} scope="col">
          <div className={st.person}>
            <TutorPhoto tutor={tutor} source={tutorPortrait(tutor, local)} />
            <strong>{tutor.display_name}</strong>
          </div>
          <select aria-label={index ? "Второй преподаватель" : "Первый преподаватель"} value={tutor.id} onChange={(event) => index ? setRight(event.target.value) : setLeft(event.target.value)}>
            {tutors.map((option) => <option key={option.id} value={option.id} disabled={option.id === pair[1 - index].id}>{option.display_name}</option>)}
          </select>
          {options.length > 1 ? <select aria-label={"Направление: " + tutor.display_name} value={course?.id} onChange={(event) => setCourses({ ...courses, [tutor.id]: event.target.value })}>
            {options.map((option) => <option key={option.id} value={option.id}>{option.title}</option>)}
          </select> : <p className={st.courseTitle}>{course?.title || "Направления не опубликованы"}</p>}
        </th>)}</tr></thead>
        <tbody>{visibleRows.map((row) => <tr key={row.label} data-different={row.values[0] !== row.values[1]}>
          <th scope="row">{row.label}{row.note && <small>{row.note}</small>}</th>
          {row.values.map((value, index) => <td key={index}>{value}</td>)}
        </tr>)}</tbody>
        <tfoot><tr><th scope="row">Следующий шаг</th>{columns.map(({ tutor, next }, index) => <td key={index}><div className={st.actions}>
          <button type="button" className="primary" onClick={() => profile(tutor.id)}>Анкета</button>
          {next && <button type="button" className="secondary" aria-label={"Записаться: " + tutor.display_name} onClick={() => book(next)}>На урок</button>}
          <button type="button" className={st.link} onClick={() => write(tutor.id)}>Написать</button>
          <button type="button" className={st.remove} aria-label={"Убрать из избранного: " + tutor.display_name} onClick={() => {
            setError(remove(tutor.id) ? "" : "Не удалось изменить избранное. Разрешите браузеру сохранять данные сайта.");
          }}>Убрать</button>
        </div></td>)}</tr></tfoot>
      </table>
      {visibleRows.length === 0 && <p className={st.empty} role="status">По этим условиям анкеты совпадают. Выключите «Только различия», чтобы увидеть все сведения.</p>}
      <p className={st.note}>Расписание и стоимость относятся к выбранному направлению. Точная цена указана в выбранном уроке. Оценки появляются после занятий; сведения об образовании указывает преподаватель.</p>
    </> : <div className={st.empty} role="status"><Icon name="bookmark" size={28} /><h3>Для сравнения нужны две анкеты</h3><p>Сохраните ещё одного преподавателя, чтобы сравнить условия.</p><button type="button" className="primary" onClick={close}>Продолжить поиск</button></div>}
  </dialog>;
}
