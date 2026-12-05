"use client";
import { useState } from "react";
import { useLocale } from "../i18n/LocaleProvider";

export function ShareLesson({ id }: { id: string }) {
  const { t } = useLocale();
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState("");
  async function share() {
    const url = new URL("/findbuddy/lessons/" + id, window.location.origin).href;
    setCopied(false);
    setManual("");
    if (navigator.share) {
      try {
        await navigator.share({ url });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setManual(url);
    }
  }
  return (
    <div className="lessonShare">
      <button type="button" className="secondary" onClick={() => void share()}>
        {t("Поделиться занятием")}
      </button>
      {copied && <span role="status">{t("Ссылка скопирована.")}</span>}
      {manual && <label>{t("Ссылка на занятие")}
        <input type="url" readOnly value={manual} onFocus={event => event.currentTarget.select()} />
      </label>}
    </div>
  );
}
