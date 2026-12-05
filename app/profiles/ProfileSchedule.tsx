"use client";
import { useLocale as useJupLocale } from "../i18n/LocaleProvider";
import Link from "next/link";
import { useId, useState } from "react";
import { money, type Group } from "../lib/findbuddy";
import {
  individualLessonSlots,
  lessonClock,
  lessonDirectionKey,
  lessonSlotDays,
} from "../lib/lessonSlots";
import { dateFormatter } from "../lib/localeFormat.mjs";
import { Icon } from "../ui/Icon";
import st from "./profile-schedule.module.css";
export function ProfileSchedule({
  slots,
  example,
  book,
}: {
  slots: Group[];
  example: boolean;
  book: (lesson: Group) => void;
}) {
  const { t: tr, locale: uiLocale } = useJupLocale();
  const weekday = dateFormatter(uiLocale, {
    timeZone: "Asia/Almaty",
    weekday: "short",
  });
  const dayNumber = dateFormatter(uiLocale, {
    timeZone: "Asia/Almaty",
    day: "numeric",
  });
  const month = dateFormatter(uiLocale, {
    timeZone: "Asia/Almaty",
    month: "short",
  });
  const groupName = useId();
  const [direction, setDirection] = useState("");
  const [dayKey, setDayKey] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [allDays, setAllDays] = useState(false);
  const available = individualLessonSlots(slots);
  const directions = new Map(
    available.map((slot) => [lessonDirectionKey(slot), slot]),
  );
  const activeDirection = directions.has(direction) ? direction : "";
  const days = lessonSlotDays(
    available.filter(
      (slot) =>
        !activeDirection || lessonDirectionKey(slot) === activeDirection,
    ),
    uiLocale,
  );
  const activeDay = days.find((day) => day.key === dayKey) ?? days[0];
  const selected = activeDay?.slots.find((slot) => slot.id === selectedId);
  const visibleDays = allDays ? days : days.slice(0, 5);
  if (!allDays && activeDay && !visibleDays.includes(activeDay))
    visibleDays[4] = activeDay;
  if (!activeDay)
    return (
      <div className={st.empty} role="status">
        <Icon name="calendar" size={22} />
        <p>
          {tr(
            "Свободных дат пока нет. Можно написать преподавателю или предложить своё время.",
          )}
        </p>
      </div>
    );
  return (
    <section className={st.schedule} aria-label={tr("Выбор времени урока")}>
      <div className={st.heading}>
        <h3>{tr("Выберите удобное время")}</h3>
        <span>
          <Icon name="clock" size={14} />
          {tr(" Казахстан · UTC+5")}
        </span>
      </div>
      {directions.size > 1 && (
        <label className={st.direction}>
          {tr("Направление")}
          <select
            value={activeDirection}
            onChange={(event) => {
              setDirection(event.target.value);
              setDayKey("");
              setSelectedId("");
              setAllDays(false);
            }}
          >
            <option value="">{tr("Все направления")}</option>
            {[...directions].map(([key, slot]) => (
              <option key={key} value={key}>
                {tr(slot.subject)}
                {tr(" · ")}
                {tr(slot.exam)}
                {tr(" · ")}
                {tr(slot.language)}
                {tr(" · ")}
                {tr(slot.city)}
              </option>
            ))}
          </select>
        </label>
      )}
      <fieldset className={st.dayChoices}>
        <legend>{tr("День занятия")}</legend>
        <div className={st.days}>
          {visibleDays.map((day) => {
            const date = new Date(day.slots[0].starts_at);
            return (
              <label key={day.key} className={st.day}>
                <input
                  type="radio"
                  name={groupName + "-day"}
                  checked={activeDay.key === day.key}
                  onChange={() => {
                    setDayKey(day.key);
                    setSelectedId("");
                  }}
                  aria-label={tr(day.label)}
                />
                <span>
                  <small>{tr(weekday.format(date))}</small>
                  <strong>{tr(dayNumber.format(date))}</strong>
                  <small>{tr(month.format(date))}</small>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      {days.length > 5 && (
        <button
          type="button"
          className={st.more}
          aria-expanded={allDays}
          onClick={() => setAllDays(!allDays)}
        >
          {tr(allDays ? "Свернуть даты" : "Ещё даты · " + (days.length - 5))}
        </button>
      )}
      <fieldset className={st.timeChoices}>
        <legend>{tr(activeDay.label)}</legend>
        <div className={st.times}>
          {activeDay.slots.map((slot) => (
            <label key={slot.id} className={st.time}>
              <input
                type="radio"
                name={groupName + "-time"}
                checked={selected?.id === slot.id}
                disabled={example}
                onChange={() => setSelectedId(slot.id)}
                aria-label={tr(
                  lessonClock(slot.starts_at, uiLocale) +
                    ", " +
                    slot.title +
                    ", " +
                    (slot.price === 0
                      ? "бесплатно"
                      : money(slot.price, uiLocale)),
                )}
              />
              <span>
                <strong>{tr(lessonClock(slot.starts_at, uiLocale))}</strong>
                {!activeDirection && directions.size > 1 && (
                  <small>{tr(slot.subject)}</small>
                )}
                <small>
                  {tr(
                    slot.price === 0
                      ? "Бесплатно"
                      : money(slot.price, uiLocale),
                  )}
                </small>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className={st.selection} aria-live="polite" aria-atomic="true">
        {selected ? (
          <>
            <strong>{example ? selected.title : <Link href={"/lessons/" + selected.id}>{selected.title} ↗</Link>}</strong>
            <p>
              {tr(selected.language)}
              {tr(" · ")}
              {tr(selected.city)}
              {tr(" · 60 минут")}
            </p>
            <div>
              <span>{tr("Стоимость урока")}</span>
              <b>
                {tr(
                  selected.price === 0
                    ? "Бесплатно"
                    : money(selected.price, uiLocale),
                )}
              </b>
            </div>
          </>
        ) : (
          <p>
            {tr(
              example
                ? "Это пример расписания. Запись в демоанкете недоступна."
                : "Выберите время — покажем условия урока.",
            )}
          </p>
        )}
      </div>
      <button
        className="primary"
        type="button"
        disabled={!selected || example}
        onClick={() => {
          if (selected) book(selected);
        }}
      >
        {tr(
          selected
            ? "Продолжить запись · " + lessonClock(selected.starts_at, uiLocale)
            : "Выберите время урока",
        )}
      </button>
      <p className={st.note}>
        <Icon name="check" size={15} />{" "}
        {tr(
          selected?.price === 0
            ? "Бесплатный урок. Оплата не требуется."
            : "Без списания денег. Условия подтвердите на следующем шаге.",
        )}
      </p>
    </section>
  );
}
