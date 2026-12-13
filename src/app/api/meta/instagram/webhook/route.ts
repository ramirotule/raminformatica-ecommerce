import { createHmac, timingSafeEqual } from "node:crypto";

import { codeFromText, validateInstagramFollow } from "@/lib/giveaway/instagram";

/**
 * Webhook de Instagram Messaging.
 * El `ref` de ig.me/m/<usuario>?ref=<codigo> (o un código de 8 caracteres
 * en el texto) valida al participante en Supabase si nos sigue.
 * service role solo en el servidor. IG_SPIKE_REPLY=1 agrega una línea de debug.
 */

const GRAPH_VERSION = process.env.META_GRAPH_VERSION?.trim() || "v25.0";
const GRAPH_BASE = `https://graph.instagram.com/${GRAPH_VERSION}`;

type Referral = { ref?: string; source?: string; type?: string };

type MessagingEvent = {
  sender?: { id?: string };
  recipient?: { id?: string };
  timestamp?: number;
  message?: {
    mid?: string;
    text?: string;
    is_echo?: boolean;
    referral?: Referral;
  };
  postback?: { title?: string; payload?: string; referral?: Referral };
  referral?: Referral;
};

type WebhookBody = {
  object?: string;
  entry?: Array<{ id?: string; time?: number; messaging?: MessagingEvent[] }>;
};

type UserProfile = {
  username?: string;
  name?: string;
  follower_count?: number;
  is_user_follow_business?: boolean;
  is_business_follow_user?: boolean;
  is_verified_user?: boolean;
};

function log(label: string, data: unknown) {
  console.log(`[ig-spike] ${label}`, JSON.stringify(data));
}

/** Meta firma el body crudo con el App Secret (HMAC-SHA256). */
function isValidSignature(rawBody: string, header: string | null) {
  const secret = process.env.META_APP_SECRET?.trim();
  if (!secret || !header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const received = header.slice("sha256=".length);
  if (received.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(received), Buffer.from(expected));
}

function extractRef(event: MessagingEvent): Referral | null {
  return (
    event.referral ??
    event.postback?.referral ??
    event.message?.referral ??
    null
  );
}

async function fetchProfile(igsid: string, token: string) {
  const fields = [
    "username",
    "name",
    "follower_count",
    "is_user_follow_business",
    "is_business_follow_user",
    "is_verified_user",
  ].join(",");
  const res = await fetch(
    `${GRAPH_BASE}/${encodeURIComponent(igsid)}?fields=${fields}&access_token=${encodeURIComponent(token)}`,
  );
  const body = (await res.json()) as UserProfile & { error?: unknown };
  return { ok: res.ok, status: res.status, body };
}

async function sendReply(igsid: string, text: string, token: string) {
  const res = await fetch(`${GRAPH_BASE}/me/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ recipient: { id: igsid }, message: { text } }),
  });
  if (!res.ok) log("reply_error", { status: res.status, body: await res.text() });
}

async function handleEvent(event: MessagingEvent, accountId: string | undefined) {
  const igsid = event.sender?.id;
  if (!igsid) return;
  // Ignorar nuestros propios mensajes (eco) y eventos emitidos por la cuenta.
  if (event.message?.is_echo || igsid === accountId) return;

  const referral = extractRef(event);
  log("event", {
    igsid,
    kind: event.postback ? "postback" : event.message ? "message" : event.referral ? "referral" : "other",
    text: event.message?.text,
    postbackPayload: event.postback?.payload,
    referral,
  });

  const token = process.env.IG_ACCESS_TOKEN?.trim();
  if (!token) {
    log("missing_token", { hint: "Definí IG_ACCESS_TOKEN" });
    return;
  }

  const profile = await fetchProfile(igsid, token);
  log("profile", profile);
  if (!profile.ok) {
    await sendReply(igsid, "Recibimos tu mensaje, pero no pudimos leer el perfil de Instagram. Probá de nuevo en unos minutos.", token);
    return;
  }

  const code = referral?.ref ?? codeFromText(event.message?.text) ?? null;
  const result = await validateInstagramFollow({
    code,
    igsid,
    username: profile.body.username,
    follows: profile.body.is_user_follow_business === true,
  });
  log("validation", result);

  const debug =
    process.env.IG_SPIKE_REPLY === "1"
      ? `\n(debug ${result.ok ? "ok" : result.reason})`
      : "";
  if (!code) return;

  const text = result.ok
    ? `Listo, validamos tu Instagram para el sorteo de RAM Informática. Ya suma como chance.${debug}`
    : result.reason === "not_following"
      ? `Recibimos tu mensaje, pero todavía no seguís a @ram.informatica. Seguinos y volvé a enviar este mensaje.${debug}`
      : result.reason === "unknown_code"
        ? `No encontramos ese código. Entrá a tu panel del sorteo y tocá de nuevo el botón de Instagram.${debug}`
        : result.reason === "handle_taken"
          ? `Esa cuenta de Instagram ya está vinculada a otra participación.${debug}`
          : `Recibimos tu mensaje. Si no se acreditó la chance, entrá a tu panel y reenviá el código.${debug}`;
  await sendReply(igsid, text, token);
}

/** Verificación del webhook (Meta llama con hub.* al configurarlo). */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");
  const expected = process.env.META_WEBHOOK_VERIFY_TOKEN?.trim();

  if (mode === "subscribe" && expected && token === expected && challenge) {
    return new Response(challenge, { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

export async function POST(request: Request) {
  const raw = await request.text();
  if (!isValidSignature(raw, request.headers.get("x-hub-signature-256"))) {
    log("invalid_signature", { length: raw.length });
    return new Response("Invalid signature", { status: 401 });
  }

  let body: WebhookBody;
  try {
    body = JSON.parse(raw) as WebhookBody;
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }

  log("received", { object: body.object, entries: body.entry?.length ?? 0 });
  if (body.object !== "instagram") log("raw_unexpected_object", body);

  for (const entry of body.entry ?? []) {
    if (!entry.messaging?.length) log("entry_without_messaging", entry);
    for (const event of entry.messaging ?? []) {
      try {
        await handleEvent(event, entry.id);
      } catch (error) {
        log("handler_error", { message: (error as Error).message });
      }
    }
  }

  // Meta reintenta si no recibe 200; respondemos siempre OK tras procesar.
  return new Response("EVENT_RECEIVED", { status: 200 });
}
