"use client";

import { useId, useState } from "react";
import { money, type Group } from "../lib/findbuddy";
import { individualLessonSlots, lessonClock, lessonDirectionKey, lessonSlotDays } from "../lib/lessonSlots";
import { Icon } from "../ui/Icon";
import st from "./profile-schedule.module.css";

const weekday = new Intl.DateTimeFormat("ru-KZ", { timeZone: "Asia/Almaty", weekday: "short" });
const dayNumber = new Intl.DateTimeFormat("ru-KZ", { timeZone: "Asia/Almaty", day: "numeric" });
const month = new Intl.DateTimeFormat("ru-KZ", { timeZone: "Asia/Almaty", month: "short" });

export function ProfileSchedule({ slots, example, book }: {
  slots: Group[];
  example: boolean;
  book: (lesson: Group) => void;
}) {
  const groupName = useId();
  const [direction, setDirection] = useState("");
  const [dayKey, setDayKey] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [allDays, setAllDays] = useState(false);
  const available = individualLessonSlots(slots);
  const directions = new Map(available.map((slot) => [lessonDirectionKey(slot), slot]));
  const activeDirection = directions.has(direction) ? direction : "";
  const days = lessonSlotDays(available.filter((slot) => !activeDirection || lessonDirectionKey(slot) === activeDirection));
  const activeDay = days.find((day) => day.key === dayKey) ?? days[0];
  const selected = activeDay?.slots.find((slot) => slot.id === selectedId);
  const visibleDays = allDays ? days : days.slice(0, 5);
  if (!allDays && activeDay && !visibleDays.includes(activeDay)) visibleDays[4] = activeDay;

  if (!activeDay) return <div className={st.empty} role="status"><Icon name="calendar" size={22} /><p>Свободных дат пока нет. Можно написать преподавателю или предложить своё время.</p></div>;

  return (
    <section className={st.schedule} aria-label="Выбор времени урока">
      <div className={st.heading}><h3>Выберите удобное время</h3><span><Icon name="clock" size={14} /> Казахстан · UTC+5</span></div>
      {directions.size > 1 && <label className={st.direction}>Направление
        <select value={activeDirection} onChange={(event) => {
          setDirection(event.target.value); setDayKey(""); setSelectedId(""); setAllDays(false);
        }}>
          <option value="">Все направления</option>
          {[...directions].map(([key, slot]) => <option key={key} value={key}>{slot.subject} · {slot.exam} · {slot.language} · {slot.city}</option>)}
        </select>
      </label>}
      <fieldset className={st.dayChoices}>
        <legend>День занятия</legend>
        <div className={st.days}>
          {visibleDays.map((day) => {
            const date = new Date(day.slots[0].starts_at);
            return <label key={day.key} className={st.day}>
              <input type="radio" name={groupName + "-day"} checked={activeDay.key === day.key} onChange={() => { setDayKey(day.key); setSelectedId(""); }} aria-label={day.label} />
              <span><small>{weekday.format(date)}</small><strong>{dayNumber.format(date)}</strong><small>{month.format(date)}</small></span>
            </label>;
          })}
        </div>
      </fieldset>
      {days.length > 5 && <button type="button" className={st.more} aria-expanded={allDays} onClick={() => setAllDays(!allDays)}>{allDays ? "Свернуть даты" : "Ещё даты · " + (days.length - 5)}</button>}
      <fieldset className={st.timeChoices}>
        <legend>{activeDay.label}</legend>
        <div className={st.times}>
          {activeDay.slots.map((slot) => <label key={slot.id} className={st.time}>
            <input type="radio" name={groupName + "-time"} checked={selected?.id === slot.id} disabled={example} onChange={() => setSelectedId(slot.id)} aria-label={lessonClock(slot.starts_at) + ", " + slot.title + ", " + (slot.price === 0 ? "бесплатно" : money(slot.price))} />
            <span><strong>{lessonClock(slot.starts_at)}</strong>{!activeDirection && directions.size > 1 && <small>{slot.subject}</small>}<small>{slot.price === 0 ? "Бесплатно" : money(slot.price)}</small></span>
          </label>)}
        </div>
      </fieldset>
      <div className={st.selection} aria-live="polite" aria-atomic="true">
        {selected ? <>
          <strong>{selected.title}</strong>
          <p>{selected.language} · {selected.city} · 60 минут</p>
          <div><span>Стоимость урока</span><b>{selected.price === 0 ? "Бесплатно" : money(selected.price)}</b></div>
        </> : <p>{example ? "Это пример расписания. Запись в демоанкете недоступна." : "Выберите время — покажем условия урока."}</p>}
      </div>
      <button className="primary" type="button" disabled={!selected || example} onClick={() => { if (selected) book(selected); }}>
        {selected ? "Продолжить запись · " + lessonClock(selected.starts_at) : "Выберите время урока"}
      </button>
      <p className={st.note}><Icon name="check" size={15} /> {selected?.price === 0 ? "Бесплатный урок. Оплата не требуется." : "Без списания денег. Условия подтвердите на следующем шаге."}</p>
    </section>
  );
}
