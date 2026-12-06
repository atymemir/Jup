"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { useLocale } from "../i18n/LocaleProvider";
import st from "./notifications.module.css";

type Channels = {
  linked: boolean;
  notices: boolean;
  reminders: boolean;
  email: boolean;
  verified: boolean;
  emailAvailable: boolean;
  telegramAvailable: boolean;
  testState: "sent" | "queued" | "failed" | null;
};
export function DeliverySettings() {
  const { t, locale } = useLocale();
  const [open, setOpen] = useState(false);
  const [channels, setChannels] = useState<Channels | null>(null);
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const request = useRef(0);
  const load = useCallback(async () => {
    if (working.current) return;
    const id = ++request.current;
    try {
      const result = await api<Channels>("", "delivery_settings", { locale });
      if (request.current === id) {
        setChannels(result);
        setError("");
        if (result.linked) setLink("");
      }
    } catch (e) {
      if (request.current === id)
        setError(
          e instanceof Error ? e.message : "Не удалось загрузить настройки.",
        );
    }
  }, [locale]);
  useEffect(() => {
    if (!open) return;
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [open, load]);

  useEffect(() => {
    if (!open || channels?.testState !== "queued") return;
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, 5000);
    return () => clearInterval(timer);
  }, [open, channels?.testState, load]);

  async function change(
    field: "email" | "notices" | "reminders" | "link" | "test",
    checked?: boolean,
  ) {
    if (working.current) return;
    working.current = true;
    request.current++;
    setBusy(true);
    setError("");
    const previous = channels;
    if (
      previous &&
      field !== "link" &&
      field !== "test" &&
      typeof checked === "boolean"
    ) {
      setChannels({ ...previous, [field]: checked });
    }
    try {
      if (field === "link") {
        const result = await api<{ url: string }>("", "telegram_link", {});
        setLink(result.url);
      } else {
        setChannels(
          await api<Channels>("", "delivery_settings", {
            [field]: checked,
            locale,
          }),
        );
      }
    } catch (e) {
      setChannels(previous);
      setError(
        e instanceof Error ? e.message : "Не удалось сохранить настройки.",
      );
      // A lost response can follow a successful write. Reload from the server on retry.
    } finally {
      setBusy(false);
      working.current = false;
    }
  }
  return (
    <details
      className={st.channels}
      onToggle={(e) => {
        setOpen(e.currentTarget.open);
        if (e.currentTarget.open) void load();
        else request.current++;
      }}
    >
      <summary>{t("Куда приходят уведомления")}</summary>
      {open && (
        <>
          {channels ? (
            <fieldset disabled={busy}>
              <legend className={st.channelTitle}>Telegram</legend>
              {channels.linked ? (
                <>
                  <label>
                    <input
                      type="checkbox"
                      checked={channels.notices}
                      onChange={(e) => void change("notices", e.target.checked)}
                    />
                    {t("Сообщения и события в Telegram")}
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={channels.reminders}
                      onChange={(e) =>
                        void change("reminders", e.target.checked)
                      }
                    />
                    {t("Напомнить за час и за 15 минут")}
                  </label>
                </>
              ) : channels.telegramAvailable ? (
                <>
                  {link ? (
                    <>
                      <a
                        className="secondary"
                        href={link}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {t("Открыть бота и нажать Start")}
                      </a>
                      <button type="button" onClick={() => void load()}>
                        {t("Проверить подключение")}
                      </button>
                    </>
                  ) : (
                    <button
                      className="secondary"
                      type="button"
                      onClick={() => void change("link")}
                    >
                      {t("Подключить Telegram")}
                    </button>
                  )}
                  {link && (
                    <button type="button" onClick={() => void change("link")}>
                      {t("Получить новую ссылку")}
                    </button>
                  )}
                </>
              ) : (
                <p>{t("Бот пока недоступен в этой версии.")}</p>
              )}
              <h3 className={st.channelTitle}>{t("Электронная почта")}</h3>
              <label>
                <input
                  type="checkbox"
                  checked={channels.email}
                  disabled={
                    !channels.email &&
                    (!channels.emailAvailable || !channels.verified)
                  }
                  onChange={(e) => void change("email", e.target.checked)}
                />
                {t("Получать письма, когда Telegram недоступен или выключен")}
              </label>
              <p>
                {t(
                  !channels.emailAvailable
                    ? "Отправка писем пока недоступна."
                    : !channels.verified
                      ? "Подтвердите почту в аккаунте."
                      : "Письма о событиях и напоминание за час до урока приходят на подтверждённый адрес.",
                )}
              </p>
              {((channels.telegramAvailable &&
                channels.linked &&
                channels.notices) ||
                (channels.emailAvailable &&
                  channels.verified &&
                  channels.email)) && (
                <button
                  type="button"
                  className="secondary"
                  disabled={channels.testState === "queued"}
                  onClick={() => void change("test", true)}
                >
                  {t("Проверить доставку")}
                </button>
              )}
              {channels.testState && (
                <p role="status">
                  {t(
                    channels.testState === "sent"
                      ? "Сервис принял пробное уведомление. Проверьте Telegram или почту."
                      : channels.testState === "failed"
                        ? "Пробное уведомление не доставлено. Проверьте подключение и повторите."
                        : "Пробное уведомление в очереди.",
                  )}
                </p>
              )}
            </fieldset>
          ) : (
            !error && <p role="status">{t("Загружаем…")}</p>
          )}
          {error && (
            <p role="alert">
              {t(error)}{" "}
              <button type="button" onClick={() => void load()}>
                {t("Повторить загрузку")}
              </button>
            </p>
          )}
        </>
      )}
    </details>
  );
}
