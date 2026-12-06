import { notificationContent, type Notification } from "../lib/notifications";
import { roleHome, type AccountRole } from "../lib/platform";
import { translate, type Locale } from "../i18n/translate";
import { dateFormatter } from "../lib/localeFormat.mjs";
import {
  findbuddyUrl,
  sendTelegram,
  telegramService,
  TelegramSendError,
} from "./telegramTransport";

export const emailConfigured = () =>
  Boolean(process.env.RESEND_API_KEY && process.env.JUP_EMAIL_FROM);
export const botConfigured = () =>
  Boolean(
    process.env.FINDBUDDY_TELEGRAM_BOT_TOKEN &&
      process.env.FINDBUDDY_TELEGRAM_WEBHOOK_SECRET &&
      process.env.SUPABASE_SERVICE_ROLE_KEY &&
      process.env.FINDBUDDY_TELEGRAM_BOT_USERNAME,
  );

type Delivery = Pick<Notification, "id" | "kind" | "entity_id"> & {
  claim: string;
  role: AccountRole;
  locale: Locale;
  channel: "telegram" | "email";
  destination: string;
  lead_minutes: number | null;
  starts_at: string | null;
  title: string | null;
};

async function deliver(job: Delivery) {
  const view = notificationContent(
    { ...job, read_at: null, created_at: "" },
    job.role,
    roleHome(job.role),
  );
  const url = findbuddyUrl(view.href);
  const subject = translate(
    job.kind === "lesson_soon" ? "Скоро начнётся занятие" : view.title,
    job.locale,
  );
  const action = translate(view.action, job.locale);
  const time = job.starts_at
    ? dateFormatter(job.locale, {
        timeZone: "Asia/Almaty",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(job.starts_at)) + " · UTC+5"
    : "";
  const summary = [subject, job.title, time].filter(Boolean).join("\n");
  if (job.channel === "telegram") {
    try {
      await sendTelegram(
        job.destination,
        summary,
        [[{ text: action, url }]],
        3500,
      );
      return "sent";
    } catch (e) {
      if (e instanceof TelegramSendError && [400, 403].includes(e.status ?? 0))
        return job.lead_minutes === 15 ? "stop" : "fallback";
      throw e;
    }
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + process.env.RESEND_API_KEY,
      "Content-Type": "application/json",
      "Idempotency-Key": "jup-event-" + job.id,
    },
    body: JSON.stringify({
      from: process.env.JUP_EMAIL_FROM,
      to: [job.destination],
      subject: "Jup edu · " + subject,
      text:
        summary +
        "\n\n" +
        action +
        "\n" +
        url +
        "\n\n" +
        translate("Настройки уведомлений", job.locale) +
        "\n" +
        findbuddyUrl(
          roleHome(job.role).replace(/^\/findbuddy/, "") + "#notifications",
        ),
    }),
    signal: AbortSignal.timeout(4000),
  });
  if (response.ok) return "sent";
  if (response.status === 422) return "stop";
  throw new Error("Email delivery unavailable");
}

export async function deliverEvents(scheduled = false) {
  const db = telegramService();
  if (!db) throw new Error("Delivery database unavailable");
  if (scheduled) {
    const { error } = await db.rpc("fb_clean_deliveries");
    if (error) throw new Error("Delivery cleanup unavailable");
    if ((await db.rpc("fb_prepare_reminders")).error)
      throw new Error("Reminder queue unavailable");
  }
  const totals = { claimed: 0, sent: 0, retry: 0 };
  // Leave time for the final batch and its acknowledgements within the cron request.
  const deadline = Date.now() + 35000;
  do {
    const batch = await deliverBatch(db);
    totals.claimed += batch.claimed;
    totals.sent += batch.sent;
    totals.retry += batch.retry;
    if (!batch.claimed) break;
  } while (scheduled && Date.now() < deadline);
  return totals;
}

async function deliverBatch(db: NonNullable<ReturnType<typeof telegramService>>) {
  const { data, error } = await db.rpc("fb_claim_deliveries", {
    p_telegram: Boolean(process.env.FINDBUDDY_TELEGRAM_BOT_TOKEN),
    p_email: emailConfigured(),
  });
  if (error) throw new Error("Delivery queue unavailable");
  const jobs: Delivery[] = data;
  let sent = 0,
    retry = 0;
  for (let i = 0; i < jobs.length; i += 4) {
    await Promise.all(
      jobs.slice(i, i + 4).map(async (job) => {
        let result = "retry";
        try {
          result = await deliver(job);
        } catch {
          /* Leave transient failures for the scheduler. */
        }
        const ack = await db.rpc("fb_finish_delivery", {
          p_id: job.id,
          p_claim: job.claim,
          p_result: result,
        });
        if (ack.error) throw new Error("Delivery confirmation unavailable");
        if (result === "sent") sent++;
        if (result === "retry" || result === "fallback") retry++;
      }),
    );
  }
  return { claimed: jobs.length, sent, retry };
}
