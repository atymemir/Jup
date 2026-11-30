"use client";

import type { Tutor } from "../lib/findbuddy";
import { Icon } from "../ui/Icon";
import st from "./shortlist-bar.module.css";

export function ShortlistBar({ tutors, compare, open }: { tutors: Tutor[]; compare: () => void; open: () => void }) {
  return <aside className={st.bar} aria-label="Сохранённые преподаватели">
    <button type="button" className={st.saved} onClick={open}><span className={st.icon}><Icon name="bookmark" size={20} /></span><span><strong>Избранное · {tutors.length}</strong><small>{tutors.length > 1 ? "Сравните условия и выберите своего" : "Сохраните ещё одну анкету для сравнения"}</small></span></button>
    <button type="button" className="primary" onClick={compare} disabled={tutors.length < 2}>Сравнить{tutors.length < 2 && <span className={st.minimum}> · от 2 анкет</span>}</button>
  </aside>;
}
