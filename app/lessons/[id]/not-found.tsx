import Link from "next/link";
import { getServerLocale } from "../../i18n/server";
import { Brand } from "../../ui/Brand";
import { LanguageSwitcher } from "../../i18n/LocaleProvider";
export default async function MissingLesson() {
  const { t } = await getServerLocale();
  return (
    <main className="auth authCard">
      <Link href="/"><Brand /></Link>
      <LanguageSwitcher />
      <h1>{t("Запись на этот урок недоступна")}</h1>
      <p>{t("Посмотрите открытые даты в каталоге занятий.")}</p>
      <Link className="primary" href="/">{t("Открыть каталог")}</Link>
    </main>
  );
}
