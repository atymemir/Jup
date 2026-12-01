"use client";
import { useLocale as useJupLocale } from "../i18n/LocaleProvider";
import type { Tutor } from "../lib/findbuddy";
import { Icon } from "../ui/Icon";
import st from "./shortlist-bar.module.css";
export function ShortlistBar({
  tutors,
  compare,
  open,
}: {
  tutors: Tutor[];
  compare: () => void;
  open: () => void;
}) {
  const { t: tr, locale: uiLocale } = useJupLocale();
  return (
    <aside className={st.bar} aria-label={tr("Сохранённые преподаватели")}>
      <button type="button" className={st.saved} onClick={open}>
        <span className={st.icon}>
          <Icon name="bookmark" size={20} />
        </span>
        <span>
          <strong>
            {tr("Избранное · ")}
            {tr(tutors.length)}
          </strong>
          <small>
            {tr(
              tutors.length > 1
                ? "Сравните условия и выберите своего"
                : "Сохраните ещё одну анкету для сравнения",
            )}
          </small>
        </span>
      </button>
      <button
        type="button"
        className="primary"
        onClick={compare}
        disabled={tutors.length < 2}
      >
        {tr("Сравнить")}
        {tutors.length < 2 && (
          <span className={st.minimum}>{tr(" · от 2 анкет")}</span>
        )}
      </button>
    </aside>
  );
}
