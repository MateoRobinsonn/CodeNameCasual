import type { ReactNode } from "react";

/**
 * The seller's business WhatsApp number from NEXT_PUBLIC_WHATSAPP_NUMBER,
 * normalized to the digits wa.me expects (country code + number, no "+").
 * Spaces, dashes, dots, parentheses and a leading "+" are tolerated; anything
 * else, or a length outside E.164 (8–15 digits, no leading 0), counts as not
 * configured, so a typo hides the button instead of opening a dead chat.
 */
export function whatsappNumber(raw = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER): string | null {
  if (!raw) return null;
  const digits = raw.trim().replace(/^\+/, "").replace(/[\s().-]/g, "");
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
}

/** wa.me link with an optional prefilled message, or null when not configured. */
export function whatsappHref(message?: string): string | null {
  const number = whatsappNumber();
  if (!number) return null;
  const href = new URL(`https://wa.me/${number}`);
  const text = message?.trim();
  if (text) href.searchParams.set("text", text);
  return href.toString();
}

type WhatsAppButtonProps = {
  /** Prefilled chat message, e.g. the product name and link. */
  message?: string;
  /** Replaces the default button styles. */
  className?: string;
  /** Visible text; defaults to "Escríbenos". */
  children?: ReactNode;
};

/**
 * "Escríbenos" link that opens the seller's business WhatsApp in a new tab.
 * Renders nothing until NEXT_PUBLIC_WHATSAPP_NUMBER holds a valid number, so
 * the storefront never shows a personal number by accident or a dead link.
 */
export function WhatsAppButton({ message, className, children }: WhatsAppButtonProps) {
  const href = whatsappHref(message);
  if (!href) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={
        className ??
        "inline-flex h-12 items-center gap-2 rounded-full border border-foreground/20 px-6 text-sm font-semibold text-foreground transition-colors hover:border-foreground/40 hover:bg-secondary"
      }
    >
      <WhatsAppIcon />
      {children ?? "Escríbenos"}
    </a>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="size-5 shrink-0 fill-current">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.2-.2-.5-.3Z" />
    </svg>
  );
}
