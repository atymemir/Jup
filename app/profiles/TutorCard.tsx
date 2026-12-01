"use client";
import { useLocale as useJupLocale } from "../i18n/LocaleProvider";
import { useState } from "react";
import { lessonDate, money, type Group, type Tutor } from "../lib/findbuddy";
import { Icon } from "../ui/Icon";
import st from "./tutor-card.module.css";
const samplePhotos: Record<string, string> = {
  "demo-geo": "geography",
  "demo-sat": "sat",
  "demo-ielts": "ielts",
  "22222222-2222-4222-8222-222222222222": "geography",
  "33333333-3333-4333-8333-333333333333": "sat",
  "44444444-4444-4444-8444-444444444444": "ielts",
};
export function tutorPortrait(tutor: Tutor, local: boolean) {
  if (tutor.photo_version)
    return "/findbuddy/api/photo/" + tutor.id + "/" + tutor.photo_version;
  const sample = local && samplePhotos[tutor.id];
  return sample ? "/findbuddy/demo-tutors/" + sample + ".webp" : undefined;
}
export function TutorCard({
  tutor,
  next,
  local,
  saved,
  save,
  open,
  book,
  contact,
  direction,
  matches = [],
}: {
  tutor: Tutor;
  next?: Group;
  local: boolean;
  saved: boolean;
  save?: () => void;
  open: () => void;
  book?: () => void;
  contact?: () => void;
  direction?: string;
  matches?: string[];
}) {
  const { t: tr, locale: uiLocale } = useJupLocale();
  const [failed, setFailed] = useState("");
  const source = tutorPortrait(tutor, local);
  return (
    <article className={st.card} aria-label={tutor.display_name}>
      <div className={st.details}>
        <div className={st.identity}>
          <button
            type="button"
            className={st.portrait}
            onClick={open}
            aria-label={tr("Анкета преподавателя " + tutor.display_name)}
          >
            {source && failed !== source ? (
              // Uploaded portraits are normalized on the server.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={source}
                alt={tr("")}
                width={400}
                height={400}
                decoding="async"
                loading="lazy"
                onError={() => setFailed(source)}
              />
            ) : (
              <span className={st.initial}>
                {tutor.display_name.slice(0, 1)}
              </span>
            )}
          </button>
          <div className={st.person}>
            <p className={st.subject}>
              {tr(tutor.subject)}{" "}
              <span>
                {tr("· ")}
                {tr(tutor.exam)}
              </span>
            </p>
            <h3>
              <button type="button" onClick={open}>
                {tutor.display_name}
              </button>
            </h3>
            <p className={st.verification}>
              <Icon
                name={
                  local || tutor.verification !== "verified"
                    ? "teacher"
                    : "check"
                }
                size={14}
              />
              {tr(
                local
                  ? "Демоанкета"
                  : tutor.verification === "verified"
                    ? "Личность подтверждена"
                    : "Анкета на проверке",
              )}
            </p>
            <p className={st.rating}>
              {!!tutor.review_count && tutor.rating != null ? (
                <>
                  <Icon name="star" size={14} />
                  <strong>
                    {tr(
                      tutor.rating.toLocaleString(
                        uiLocale === "en" ? "en-GB" : "ru-KZ",
                      ),
                    )}
                  </strong>
                  <span>
                    {tr("· оценок ")}
                    {tr(tutor.review_count)}
                  </span>
                </>
              ) : (
                tr("Пока без отзывов")
              )}
            </p>
          </div>
          {save && (
            <button
              type="button"
              className={st.save}
              aria-label={tr(
                saved ? "Убрать из избранного" : "Сохранить анкету",
              )}
              aria-pressed={saved}
              onClick={save}
            >
              <Icon name="bookmark" size={18} />
            </button>
          )}
        </div>
        <p className={st.headline}>{direction || tutor.headline}</p>
        <p className={st.bio}>{tutor.bio}</p>
        <dl className={st.facts}>
          <div>
            <dt>
              <Icon name="requests" size={15} />
              <span className="srOnly">{tr("Язык")}</span>
            </dt>
            <dd>{tr(tutor.language)}</dd>
          </div>
          <div>
            <dt>
              <Icon name="pin" size={15} />
              <span className="srOnly">{tr("Формат")}</span>
            </dt>
            <dd>{tr(tutor.city)}</dd>
          </div>
          <div>
            <dt>
              <Icon name="teacher" size={15} />
              <span className="srOnly">{tr("Опыт")}</span>
            </dt>
            <dd>
              {tr(tutor.experience)}
              {tr(" г. опыта")}
            </dd>
          </div>
        </dl>
        {matches.length > 0 && (
          <div
            className={st.matches}
            aria-label={tr("Совпадает с вашим запросом")}
          >
            <Icon name="check" size={15} />
            <span>{tr(matches.join(" · "))}</span>
          </div>
        )}
      </div>
      <div className={st.booking}>
        <p className={st.bookingLabel}>
          {tr(next ? "Индивидуальный урок" : "Занятие с преподавателем")}
        </p>
        <div className={st.rate}>
          <strong>
            {tr(
              (next?.price ?? tutor.price) === 0
                ? "Бесплатно"
                : money(next?.price ?? tutor.price, uiLocale),
            )}
          </strong>
          <span>{tr("за 60 минут")}</span>
        </div>
        <div className={st.availability} data-open={!!next}>
          <Icon name="calendar" size={17} />
          <p>
            <strong>
              {tr(next ? "Ближайшее время" : "Подберём время вместе")}
            </strong>
            <span>
              {tr(
                next
                  ? lessonDate(next.starts_at, uiLocale) + " · UTC+5"
                  : "Напишите и обсудите удобный день",
              )}
            </span>
          </p>
        </div>
        <button type="button" className="primary" onClick={book ?? open}>
          {tr(book ? "Записаться на урок" : "Открыть анкету")}
          <span aria-hidden="true">{tr("→")}</span>
        </button>
        {contact && (
          <button type="button" className={st.contact} onClick={contact}>
            <Icon name="requests" size={16} />
            {tr(" Задать вопрос")}
          </button>
        )}
        {book && (
          <button type="button" className={st.profileLink} onClick={open}>
            {tr("Об уроках и преподавателе")}
          </button>
        )}
      </div>
    </article>
  );
}
