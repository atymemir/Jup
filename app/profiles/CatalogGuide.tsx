"use client";

import { useEffect, useRef, useState } from "react";
import { FB_CITIES, FB_EXAMS, FB_LANGUAGES, FB_SUBJECTS, money } from "../lib/findbuddy";
import type { CatalogFilters } from "../lib/catalogSearch";
import { Icon } from "../ui/Icon";
import st from "./catalog-guide.module.css";

const steps = ["Цель", "Формат", "Бюджет"];

export function CatalogGuide({ initial, apply, close }: {
  initial: CatalogFilters;
  apply: (filters: CatalogFilters) => void;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState(() => ({ ...initial, query: "" }));
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  useEffect(() => { heading.current?.focus(); }, [step]);

  return (
    <dialog ref={dialog} className={st.dialog} aria-labelledby="guide-title" onCancel={close} onClose={(event) => {
      // Strict Mode reopens the dialog after effect cleanup; ignore its queued close event.
      if (!event.currentTarget.open) close();
    }}>
      <form onSubmit={(event) => {
        event.preventDefault();
        if (step < 2) setStep(step + 1);
        else apply(answers);
      }}>
        <div className={st.top}>
          <span><Icon name="search" size={17} /> Быстрый подбор</span>
          <button type="button" onClick={close} aria-label="Закрыть подбор"><Icon name="close" /></button>
        </div>
        <ol className={st.steps} aria-label="Шаги подбора">
          {steps.map((label, index) => (
            <li key={label} aria-current={step === index ? "step" : undefined} data-complete={index < step}>
              <span>{index < step ? <Icon name="check" size={14} /> : index + 1}</span>{label}
            </li>
          ))}
        </ol>
        <h2 id="guide-title" ref={heading} tabIndex={-1}>
          {["С чем нужна помощь?", "Как вам удобно учиться?", "Какой бюджет комфортен?"][step]}
        </h2>
        <p className={st.description}>
          {["Выберите цель и предмет. Если пока не решили, оставьте любой вариант.", "Выберите язык объяснения и место занятий.", "Стоимость одного занятия длительностью 60 минут."][step]}
        </p>
        <div className={st.body}>
          {step === 0 && <>
            <fieldset className={st.choices}>
              <legend>Учебная цель</legend>
              {["", ...FB_EXAMS].map((exam) => (
                <label key={exam}>
                  <input type="radio" name="guide-exam" checked={answers.exam === exam} onChange={() => setAnswers({ ...answers, exam })} />
                  <span>{exam || "Пока выбираю"}</span>
                </label>
              ))}
            </fieldset>
            <label className={st.field}>Предмет
              <select value={answers.subject} onChange={(e) => setAnswers({ ...answers, subject: e.target.value })}>
                <option value="">Любой предмет</option>
                {FB_SUBJECTS.map((subject) => <option key={subject}>{subject}</option>)}
              </select>
            </label>
          </>}
          {step === 1 && <>
            <fieldset className={st.choices}>
              <legend>Язык объяснения</legend>
              {["", ...FB_LANGUAGES].map((language) => (
                <label key={language}>
                  <input type="radio" name="guide-language" checked={answers.language === language} onChange={() => setAnswers({ ...answers, language })} />
                  <span>{language || "Любой язык"}</span>
                </label>
              ))}
            </fieldset>
            <label className={st.field}>Где будем заниматься?
              <select value={answers.city} onChange={(e) => setAnswers({ ...answers, city: e.target.value })}>
                <option value="">Любой город и онлайн</option>
                {FB_CITIES.map((city) => <option key={city}>{city}</option>)}
              </select>
            </label>
          </>}
          {step === 2 && <>
            <fieldset className={st.choices + " " + st.budgets}>
              <legend>Максимум за урок</legend>
              {[100000, 0, 3000, 5000, 7000, 10000, ...(![100000, 0, 3000, 5000, 7000, 10000].includes(answers.maxPrice) ? [answers.maxPrice] : [])].map((budget) => (
                <label key={budget}>
                  <input type="radio" name="guide-budget" checked={answers.maxPrice === budget} onChange={() => setAnswers({ ...answers, maxPrice: budget })} />
                  <span>{budget === 100000 ? "Любой бюджет" : budget === 0 ? "Бесплатно" : "До " + money(budget)}</span>
                </label>
              ))}
            </fieldset>
            <div className={st.summary}>
              <Icon name="check" size={18} />
              <p><strong>Ваши условия</strong><span>{[answers.exam, answers.subject, answers.language, answers.city].filter(Boolean).join(" · ") || "Все цели, предметы и форматы"}</span></p>
            </div>
          </>}
        </div>
        <div className={st.actions} data-final={step === 2}>
          {step > 0 ? <button type="button" className="secondary" onClick={() => setStep(step - 1)}>Назад</button> : <span>Шаг 1 из 3</span>}
          <button type="submit" className="primary">{step === 2 ? "Показать преподавателей" : "Продолжить"}</button>
        </div>
        <p className={st.note}>Без регистрации. Условия можно изменить в каталоге.</p>
      </form>
    </dialog>
  );
}
