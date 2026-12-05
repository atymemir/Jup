import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import { getServerLocale } from "../../i18n/server";
import { LanguageSwitcher } from "../../i18n/LocaleProvider";
import { lessonDate, money, type Catalog } from "../../lib/findbuddy";
import { parseAuthIntent } from "../../lib/authIntent";
import { dateFormatter } from "../../lib/localeFormat.mjs";
import { lessonClock } from "../../lib/lessonSlots";
import { enrollment } from "../../lib/schedule";
import { previewAllowed, previewData } from "../../server/preview";
import { Brand } from "../../ui/Brand";
import { Icon } from "../../ui/Icon";
import { FormattedText } from "../../ui/FormattedText";
import { SiteFooter } from "../../ui/SiteFooter";
import { ShareLesson } from "../ShareLesson";
import st from "./lesson.module.css";

type Props = { params: Promise<{ id: string }> };

const publicLesson = cache(async (id: string) => {
  if (!parseAuthIntent("join/" + id)) notFound();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let catalog: Catalog;
  let local = false;
  if (url && key) {
    const { data, error } = await createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
    }).rpc("fb_market_catalog");
    if (error) throw new Error("Catalog unavailable");
    catalog = data;
  } else {
    const incoming = await headers();
    const host = incoming.get("host");
    if (!host) throw new Error("Catalog unavailable");
    const request = new Request("http://" + host, { headers: incoming });
    if (!previewAllowed(request)) throw new Error("Catalog unavailable");
    // Only read the anonymous public catalog, also in local preview.
    catalog = await previewData(new Request(request.url), "") as Catalog;
    local = true;
  }
  const lesson = catalog.groups.find((item) => item.id === id.toLowerCase());
  if (!lesson) notFound();
  const tutor = catalog.tutors.find((item) => item.id === lesson.tutor_id);
  if (!tutor) notFound();
  return { lesson, tutor, local, blocked: enrollment(lesson, null, [], Date.now()) };
});

export async function generateMetadata({ params }: Props) {
  const { lesson, tutor } = await publicLesson((await params).id);
  const { t, locale } = await getServerLocale();
  const title = lesson.title + " · " + tutor.display_name + " | Jup edu";
  const description = [lessonDate(lesson.starts_at, locale), t("Казахстан · UTC+5"), t(lesson.city),
    lesson.price ? money(lesson.price, locale) : t("Бесплатно")].join(" · ");
  return { title, description, openGraph: { title, description, type: "website" } };
}

export default async function LessonPage({ params }: Props) {
  const { lesson, tutor, local, blocked } = await publicLesson((await params).id);
  const { t, locale } = await getServerLocale();
  const starts = new Date(lesson.starts_at);
  const longDate = dateFormatter(locale, { timeZone: "Asia/Almaty", day: "numeric", month: "long", weekday: "long" }).format(starts);
  const profile = "/#tutors/profile/" + tutor.id;
  return (
    <main className={st.page}>
      <header className={st.header}>
        <Link href="/"><Brand /></Link>
        <LanguageSwitcher />
      </header>
      <article className={st.layout}>
        <section className={st.story}>
          <Link href="/" className={st.catalog}>← {t("Открыть каталог")}</Link>
          <p className={st.subject}>{t(lesson.subject)} · {t(lesson.exam)}</p>
          <h1>{lesson.title}</h1>
          <Link href={profile} className={st.tutor}>
            <Icon name="teacher" size={22} /> {tutor.display_name} <Icon name="arrow" size={15} />
          </Link>
          {lesson.organization_id && lesson.organization_name && (
            <Link href={"/centers/" + lesson.organization_id}>{lesson.organization_name}</Link>
          )}
        </section>
        <section className={st.ticket} aria-label={t("Условия выбранного занятия")}>
          <header className={st.ticketHead}>
            <p>{t(lesson.capacity === 1 ? "Индивидуальный урок" : "Мини-группа")}</p>
            <h2><time dateTime={lesson.starts_at}>
              <span>{longDate}</span>
              {lessonClock(lesson.starts_at, locale)}
            </time></h2>
            <small>{t("Время Казахстана · UTC+5")}</small>
          </header>
          <dl>
            <div><dt>{t("Длительность")}</dt><dd>{t("60 минут")}</dd></div>
            <div><dt>{t("Формат")}</dt><dd>{t(lesson.city)}</dd></div>
            <div><dt>{t("Язык")}</dt><dd>{t(lesson.language)}</dd></div>
            {lesson.capacity > 1 && <div><dt>{t("Свободные места")}</dt><dd>{Math.max(0, lesson.capacity - lesson.reserved)} / {lesson.capacity}</dd></div>}
          </dl>
          <div className={st.total}>
            <span>{t(lesson.capacity > 1 ? "За одно место в мини-группе" : "Стоимость урока")}</span>
            <strong>{lesson.price ? money(lesson.price, locale) : t("Бесплатно")}</strong>
          </div>
          {blocked ? <>
            <strong>{t(blocked)}</strong>
            <Link className="secondary" href={profile}>{t("Другие занятия преподавателя")}</Link>
          </> : <>
            <Link className="primary" prefetch={false} href={"/?continue=" + encodeURIComponent("join/" + lesson.id)}>
              {t("Продолжить запись")} <Icon name="arrowRight" size={17} />
            </Link>
            <small>{t(local ? "Это локальная тестовая запись." : "Условия подтвердите на следующем шаге.")}</small>
          </>}
        </section>
        <div className={st.description}>
          {lesson.description && <FormattedText value={lesson.description} />}
          <Link className={st.tutor} href={"/#messages/new/" + tutor.id}>
            <Icon name="requests" size={18} /> {t("Написать преподавателю")}
          </Link>
          <ShareLesson key={lesson.id} id={lesson.id} />
        </div>
      </article>
      <SiteFooter />
    </main>
  );
}
