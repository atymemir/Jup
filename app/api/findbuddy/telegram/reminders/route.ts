import { deliverEvents } from "../../../../server/externalDelivery";
import { validTelegramSecret } from "../../../../server/telegramTransport";

export const maxDuration = 60;
export async function GET(req: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  if (
    !validTelegramSecret(
      process.env.CRON_SECRET,
      req.headers.get("authorization")?.replace(/^Bearer /, "") ?? null,
    ) ||
    !req.headers.get("authorization")?.startsWith("Bearer ")
  )
    return Response.json({ error: "Unauthorized" }, { status: 401, headers });
  try {
    return Response.json(await deliverEvents(true), { headers });
  } catch {
    return Response.json({ error: "Delivery queue unavailable" }, { status: 503, headers });
  }
}
