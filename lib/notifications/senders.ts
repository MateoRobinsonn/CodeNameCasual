// Email provider adapters and the choice between them.
//
// Not marked "server-only" itself so the unit tests can load it with plain
// Node; it is only imported from ./index.ts, which is server-only. Never
// import it from a client component: it reads RESEND_API_KEY.
import { randomUUID } from "node:crypto";
import type { EmailMessage, EmailSender } from "./types.ts";

type Env = Record<string, string | undefined>;
type FetchLike = typeof fetch;

const RESEND_ENDPOINT = "https://api.resend.com/emails";
const DEFAULT_TIMEOUT_MS = 10_000;

/** Loose sanity check for a single address (not full RFC 5322). */
export function isPlausibleEmail(value: string | null | undefined): value is string {
  if (!value || value.length > 254) return false;
  return /^[^\s@<>()[\]",;:]+@[^\s@<>()[\]",;:]+\.[^\s@<>()[\]",;:]{2,}$/.test(value);
}

/** Accepts "pedidos@dominio.co" or "Íntimo y Casual <pedidos@dominio.co>". */
export function isPlausibleFrom(value: string | null | undefined): value is string {
  if (!value) return false;
  const match = /^\s*(?:[^<>]*?\s*<([^<>]+)>|([^<>\s]+))\s*$/.exec(value);
  return Boolean(match && isPlausibleEmail(match[1] ?? match[2]));
}

/**
 * Resend's REST API (POST /emails), called with fetch so no SDK is needed.
 * Success returns { id }; failures return a JSON body with at least a
 * message, which we put into the thrown error so it ends up in
 * notifications.last_error. The API key never appears in errors.
 */
export class ResendEmailSender implements EmailSender {
  readonly name = "resend";
  readonly #apiKey: string;
  readonly #from: string;
  readonly #replyTo: string | undefined;
  readonly #timeoutMs: number;
  readonly #fetch: FetchLike;

  constructor(config: {
    apiKey: string;
    from: string;
    replyTo?: string;
    timeoutMs?: number;
    fetch?: FetchLike;
  }) {
    this.#apiKey = config.apiKey;
    this.#from = config.from;
    this.#replyTo = config.replyTo;
    this.#timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.#fetch = config.fetch ?? fetch;
  }

  async send(message: EmailMessage): Promise<{ providerMessageId: string }> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.#apiKey}`,
      "Content-Type": "application/json",
    };
    if (message.idempotencyKey) headers["Idempotency-Key"] = message.idempotencyKey.slice(0, 256);

    let response: Response;
    try {
      response = await this.#fetch(RESEND_ENDPOINT, {
        method: "POST",
        headers,
        body: JSON.stringify({
          from: this.#from,
          to: [message.to],
          subject: message.subject,
          html: message.html,
          text: message.text,
          ...(this.#replyTo ? { reply_to: this.#replyTo } : {}),
        }),
        signal: AbortSignal.timeout(this.#timeoutMs),
      });
    } catch (error) {
      if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
        throw new Error(
          `Resend no respondió en ${Math.round(this.#timeoutMs / 1000)} s. Revisa en Resend si el correo salió antes de reintentar.`,
        );
      }
      throw new Error(
        `No se pudo conectar con Resend: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    const body = await readJson(response);
    if (!response.ok) {
      const name = typeof body?.name === "string" ? body.name : "";
      const detail =
        typeof body?.message === "string"
          ? body.message
          : typeof body?.error === "string"
            ? body.error
            : response.statusText;
      throw new Error(
        `Resend respondió ${response.status}${name ? ` (${name})` : ""}: ${detail || "sin detalle"}`.slice(0, 500),
      );
    }

    const id = typeof body?.id === "string" ? body.id : "";
    if (!id) throw new Error("Resend aceptó el correo pero no devolvió un id.");
    return { providerMessageId: id };
  }
}

async function readJson(response: Response): Promise<Record<string, unknown> | null> {
  try {
    const value: unknown = await response.json();
    return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Development only: prints the email to the server console instead of sending it. */
export class ConsoleEmailSender implements EmailSender {
  readonly name = "console";
  readonly #log: (text: string) => void;

  constructor(log: (text: string) => void = (text) => console.info(text)) {
    this.#log = log;
  }

  async send(message: EmailMessage): Promise<{ providerMessageId: string }> {
    const id = `console:${randomUUID()}`;
    this.#log(
      [
        "──── Correo (EMAIL_PROVIDER=console, no se envió) ────",
        `Para: ${message.to}`,
        `Asunto: ${message.subject}`,
        `Id: ${id}`,
        "",
        message.text,
        "",
        `(HTML: ${message.html.length} caracteres)`,
        "──────────────────────────────────────────────────────",
      ].join("\n"),
    );
    return { providerMessageId: id };
  }
}

export type EmailSenderChoice =
  | { sender: EmailSender; reason?: undefined }
  | { sender: null; reason: string };

/**
 * Picks the email provider from the environment:
 * - EMAIL_PROVIDER=resend: Resend (needs RESEND_API_KEY and EMAIL_FROM).
 * - EMAIL_PROVIDER=console: print to the server console (explicit opt-in,
 *   works in any environment, nothing is delivered).
 * - unset: Resend if RESEND_API_KEY is set; otherwise the console only when
 *   NODE_ENV is "development". In a production build with nothing
 *   configured this returns no sender, and notifications stay pending.
 * `reason` explains a null sender; it is saved as notifications.last_error.
 */
export function resolveEmailSender(env: Env = process.env): EmailSenderChoice {
  const provider = env.EMAIL_PROVIDER?.trim().toLowerCase() || "";
  const apiKey = env.RESEND_API_KEY?.trim();

  if (provider === "console") return { sender: new ConsoleEmailSender() };
  if (provider !== "" && provider !== "resend") {
    return { sender: null, reason: `EMAIL_PROVIDER="${provider}" no es válido (usa resend o console).` };
  }

  if (provider === "resend" || apiKey) {
    if (!apiKey) return { sender: null, reason: "Falta RESEND_API_KEY para enviar correos con Resend." };
    const from = env.EMAIL_FROM?.trim();
    if (!isPlausibleFrom(from)) {
      return {
        sender: null,
        reason: 'Falta EMAIL_FROM o no es válido (ej.: "Íntimo y Casual <pedidos@tudominio.co>").',
      };
    }
    const replyTo = env.EMAIL_REPLY_TO?.trim();
    if (replyTo && !isPlausibleEmail(replyTo)) {
      return { sender: null, reason: "EMAIL_REPLY_TO no es un correo válido." };
    }
    return { sender: new ResendEmailSender({ apiKey, from, replyTo: replyTo || undefined }) };
  }

  if (env.NODE_ENV === "development") return { sender: new ConsoleEmailSender() };
  return { sender: null, reason: "Proveedor de correo no configurado" };
}

export function getEmailSender(env: Env = process.env): EmailSender | null {
  return resolveEmailSender(env).sender;
}
