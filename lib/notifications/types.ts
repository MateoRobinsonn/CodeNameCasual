export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
  /**
   * Lets the provider drop a repeated request for the same email (Resend
   * keeps keys for 24 hours). Optional; senders that can't use it ignore it.
   */
  idempotencyKey?: string;
};

/**
 * Adapter for the transactional email provider. getEmailSender() in
 * ./senders.ts picks one (Resend in production, the console in development)
 * or returns null, and notifications then stay "pending" instead of
 * pretending to send.
 */
export interface EmailSender {
  readonly name: string;
  send(message: EmailMessage): Promise<{ providerMessageId: string }>;
}

export type NotificationTemplate = "order_confirmed" | "order_shipped" | "seller_order_paid";
