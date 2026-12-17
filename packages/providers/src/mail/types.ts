export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/** Outgoing email. File driver now; SES driver in Phase 2. */
export interface Mailer {
  send(message: MailMessage): Promise<{ id: string }>;
}
