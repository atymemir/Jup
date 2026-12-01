"use client";
import { useLocale as useJupLocale } from "../i18n/LocaleProvider";
import { useEffect, useRef, useState } from "react";
import { lessonDate, money, type Tutor, type Group } from "../lib/findbuddy";
import {
  comparisonCourses,
  comparisonDetails,
  comparisonPair,
} from "../lib/tutorComparison";
import { tutorPortrait } from "./TutorCard";
import { TutorPhoto } from "./TutorProfile";
import { Icon } from "../ui/Icon";
import st from "./comparison.module.css";
export function SavedComparison({
  tutors,
  local,
  available,
  now,
  profile,
  write,
  book,
  remove,
  close,
}: {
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
  const { t: tr, locale: uiLocale } = useJupLocale();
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
    const course =
      options.find((option) => option.id === courses[tutor.id]) ?? options[0];
    return {
      tutor,
      options,
      course,
      ...comparisonDetails(tutor, course, available(tutor.id), now),
    };
  });
  const rows: {
    label: string;
    values: string[];
    note?: string;
    userContent?: boolean;
  }[] = [
    {
      label: "Предмет и цель",
      values: columns.map(({ course }) =>
        course
          ? course.subject + " · " + course.exam
          : "Направления не опубликованы",
      ),
    },
    {
      label: "Цена за 60 минут",
      values: columns.map(({ price }) =>
        price === null
          ? "Уточните у преподавателя"
          : price === 0
            ? "Есть бесплатный урок"
            : "от " + money(price, uiLocale),
      ),
      note: "Точная цена зависит от выбранного урока.",
    },
    {
      label: "Формат",
      values: columns.map(({ course }) => course?.city || "Не указан"),
    },
    {
      label: "Язык занятий",
      values: columns.map(
        ({ course }) => course?.languages.join(", ") || "Не указан",
      ),
    },
    {
      label: "Опыт",
      values: columns.map(({ tutor }) => tutor.experience + " г."),
    },
    {
      label: "Отзывы",
      values: columns.map(({ tutor }) =>
        tutor.review_count && tutor.rating != null
          ? tutor.rating.toLocaleString(uiLocale === "en" ? "en-GB" : "ru-KZ") +
            " из 5 · оценок " +
            tutor.review_count
          : "Пока без отзывов",
      ),
    },
    {
      label: "Ближайший урок",
      values: columns.map(({ next }) =>
        next
          ? lessonDate(next.starts_at, uiLocale) +
            " · UTC+5\n" +
            (next.price === 0 ? "Бесплатно" : money(next.price, uiLocale)) +
            " · " +
            next.language +
            " · " +
            next.city
          : "Время по договорённости",
      ),
    },
    {
      label: "Образование",
      userContent: true,
      values: columns.map(({ tutor }) =>
        tutor.education_entries?.length
          ? tutor.education_entries
              .map((entry) =>
                [entry.institution, entry.degree].filter(Boolean).join(" · "),
              )
              .join("\n")
          : tutor.education || tr("Не указано"),
      ),
    },
    {
      label: "Подход к занятиям",
      userContent: true,
      values: columns.map(
        ({ tutor }) =>
          tutor.teaching_approach || tutor.bio || tr("Пока не описан"),
      ),
    },
    {
      label: "Первый урок",
      userContent: true,
      values: columns.map(
        ({ tutor }) => tutor.lesson_plan || tr("Обсудите с преподавателем"),
      ),
    },
  ];
  const visibleRows = rows.filter(
    (row) => !onlyDifferences || row.values[0] !== row.values[1],
  );
  return (
    <dialog
      ref={dialog}
      className={st.dialog}
      aria-labelledby="comparison-title"
      onCancel={close}
      onClose={(event) => {
        if (!event.currentTarget.open) close();
      }}
    >
      <header className={st.header}>
        <div>
          <p className={st.eyebrow}>{tr("Ваш короткий список")}</p>
          <h2 id="comparison-title" tabIndex={-1} ref={heading}>
            {tr("С кем вам будет понятнее?")}
          </h2>
        </div>
        <button
          type="button"
          className={st.close}
          aria-label={tr("Закрыть сравнение")}
          onClick={close}
        >
          <Icon name="close" />
        </button>
      </header>
      <p className={st.description}>
        {tr(
          "Сравните условия и подход. Напишите преподавателю или выберите ближайший урок.",
        )}
      </p>
      {error && (
        <p className={st.error} role="alert">
          {tr(error)}
        </p>
      )}
      {pair.length === 2 ? (
        <>
          <div className={st.toolbar}>
            <label>
              <input
                type="checkbox"
                checked={onlyDifferences}
                onChange={(event) => setOnlyDifferences(event.target.checked)}
              />
              {tr(" Только различия")}
            </label>
            <span>
              {tr("В избранном · ")}
              {tr(tutors.length)}
            </span>
          </div>
          <table className={st.table}>
            <caption className="srOnly">
              {tr(
                "Сравнение двух сохранённых преподавателей по выбранным направлениям",
              )}
            </caption>
            <colgroup>
              <col className={st.labelColumn} />
              <col />
              <col />
            </colgroup>
            <thead>
              <tr>
                <th scope="col" className={st.criteria}>
                  {tr("Условия")}
                </th>
                {columns.map(({ tutor, options, course }, index) => (
                  <th key={index} scope="col">
                    <div className={st.person}>
                      <TutorPhoto
                        tutor={tutor}
                        source={tutorPortrait(tutor, local)}
                      />
                      <strong>{tutor.display_name}</strong>
                    </div>
                    <select
                      aria-label={tr(
                        index ? "Второй преподаватель" : "Первый преподаватель",
                      )}
                      value={tutor.id}
                      onChange={(event) =>
                        index
                          ? setRight(event.target.value)
                          : setLeft(event.target.value)
                      }
                    >
                      {tutors.map((option) => (
                        <option
                          key={option.id}
                          value={option.id}
                          disabled={option.id === pair[1 - index].id}
                        >
                          {option.display_name}
                        </option>
                      ))}
                    </select>
                    {options.length > 1 ? (
                      <select
                        aria-label={tr("Направление: " + tutor.display_name)}
                        value={course?.id}
                        onChange={(event) =>
                          setCourses({
                            ...courses,
                            [tutor.id]: event.target.value,
                          })
                        }
                      >
                        {options.map((option) => (
                          <option key={option.id} value={option.id}>
                            {option.title}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <p className={st.courseTitle}>
                        {course?.title || tr("Направления не опубликованы")}
                      </p>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr
                  key={row.label}
                  data-different={row.values[0] !== row.values[1]}
                >
                  <th scope="row">
                    {tr(row.label)}
                    {row.note && <small>{tr(row.note)}</small>}
                  </th>
                  {row.values.map((value, index) => (
                    <td key={index}>
                      {row.userContent
                        ? value
                        : value
                            .split("\n")
                            .map((line) => tr(line))
                            .join("\n")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">{tr("Следующий шаг")}</th>
                {columns.map(({ tutor, next }, index) => (
                  <td key={index}>
                    <div className={st.actions}>
                      <button
                        type="button"
                        className="primary"
                        onClick={() => profile(tutor.id)}
                      >
                        {tr("Анкета")}
                      </button>
                      {next && (
                        <button
                          type="button"
                          className="secondary"
                          aria-label={tr("Записаться: " + tutor.display_name)}
                          onClick={() => book(next)}
                        >
                          {tr("На урок")}
                        </button>
                      )}
                      <button
                        type="button"
                        className={st.link}
                        onClick={() => write(tutor.id)}
                      >
                        {tr("Написать")}
                      </button>
                      <button
                        type="button"
                        className={st.remove}
                        aria-label={tr(
                          "Убрать из избранного: " + tutor.display_name,
                        )}
                        onClick={() => {
                          setError(
                            remove(tutor.id)
                              ? ""
                              : "Не удалось изменить избранное. Разрешите браузеру сохранять данные сайта.",
                          );
                        }}
                      >
                        {tr("Убрать")}
                      </button>
                    </div>
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
          {visibleRows.length === 0 && (
            <p className={st.empty} role="status">
              {tr(
                "По этим условиям анкеты совпадают. Выключите «Только различия», чтобы увидеть все сведения.",
              )}
            </p>
          )}
          <p className={st.note}>
            {tr(
              "Расписание и стоимость относятся к выбранному направлению. Точная цена указана в выбранном уроке. Оценки появляются после занятий; сведения об образовании указывает преподаватель.",
            )}
          </p>
        </>
      ) : (
        <div className={st.empty} role="status">
          <Icon name="bookmark" size={28} />
          <h3>{tr("Для сравнения нужны две анкеты")}</h3>
          <p>
            {tr("Сохраните ещё одного преподавателя, чтобы сравнить условия.")}
          </p>
          <button type="button" className="primary" onClick={close}>
            {tr("Продолжить поиск")}
          </button>
        </div>
      )}
    </dialog>
  );
}
