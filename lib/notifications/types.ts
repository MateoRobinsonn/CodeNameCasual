export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

/**
 * Adapter for the transactional email provider. Not chosen yet (see the
 * Phase 3 plan); getEmailSender() in ./index.ts returns null until one is
 * configured, and notifications stay "pending" instead of pretending to send.
 */
export interface EmailSender {
  readonly name: string;
  send(message: EmailMessage): Promise<{ providerMessageId: string }>;
}

export type NotificationTemplate = "order_shipped" | "seller_order_paid";
