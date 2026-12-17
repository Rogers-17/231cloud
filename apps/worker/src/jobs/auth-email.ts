import type { Db } from '@231cloud/db/client';
import { users } from '@231cloud/db/schema/users';
import { issueEmailToken } from '@231cloud/db/tokens';
import { QUEUES, QUEUE_OPTIONS, type AuthEmailJob } from '@231cloud/jobs/queues';
import type { MailMessage, Mailer } from '@231cloud/providers/mail/types';
import { eq } from 'drizzle-orm';
import type { Job, PgBoss } from 'pg-boss';
import type { Logger } from 'pino';

export interface AuthEmailDeps {
  db: Db;
  mailer: Mailer;
  /** The web app, e.g. https://app.231cloud.online. Links put the token in the fragment. */
  appUrl: string;
  logger: Pick<Logger, 'info' | 'warn'>;
}

function link(appUrl: string, page: string, token: string): string {
  return `${appUrl.replace(/\/$/, '')}/${page}#token=${token}`;
}

/** Email wording (plan 1.5 §3, brand voice). Plain text. */
export const AUTH_EMAILS = {
  verify_email: (name: string, url: string): Omit<MailMessage, 'to'> => ({
    subject: 'Confirm your email for 231Cloud',
    text: [
      `Hi ${name},`,
      '',
      'Confirm this email address to publish sites on 231Cloud:',
      url,
      '',
      'The link works once and expires in 24 hours.',
      "If you didn't create an account, ignore this email.",
    ].join('\n'),
  }),
  password_reset: (_name: string, url: string): Omit<MailMessage, 'to'> => ({
    subject: 'Reset your 231Cloud password',
    text: [
      'Someone asked to reset the password for this account. Choose a new one here:',
      url,
      '',
      'The link works once and expires in 1 hour.',
      "If it wasn't you, ignore this email; your password stays the same.",
    ].join('\n'),
  }),
  account_exists: (appUrl: string): Omit<MailMessage, 'to'> => ({
    subject: 'You already have a 231Cloud account',
    text: [
      'Someone tried to create a 231Cloud account with this email address.',
      '',
      `If it was you, sign in at ${appUrl}/sign-in, or reset your password at ${appUrl}/forgot-password.`,
      "If it wasn't you, ignore this email.",
    ].join('\n'),
  }),
};

/**
 * Sends one account email. The job carries only the user id: the token is created here,
 * so raw tokens never sit in the job table. A retry creates a fresh token (the older one
 * stops working), so at most one link per email kind is valid at a time.
 */
export async function sendAuthEmail(
  deps: AuthEmailDeps,
  job: AuthEmailJob,
): Promise<void> {
  const [user] = await deps.db.select().from(users).where(eq(users.id, job.userId));
  if (!user || user.status !== 'active') {
    deps.logger.info(
      { userId: job.userId, kind: job.kind },
      'auth email skipped: no active user',
    );
    return;
  }
  const appUrl = deps.appUrl.replace(/\/$/, '');
  let message: Omit<MailMessage, 'to'>;
  if (job.kind === 'account_exists') {
    message = AUTH_EMAILS.account_exists(appUrl);
  } else if (job.kind === 'verify_email') {
    if (user.emailVerifiedAt) {
      deps.logger.info(
        { userId: user.id },
        'verification email skipped: already verified',
      );
      return;
    }
    const token = await issueEmailToken(deps.db, {
      userId: user.id,
      purpose: 'verify_email',
      email: user.email,
    });
    message = AUTH_EMAILS.verify_email(user.name, link(appUrl, 'verify-email', token));
  } else {
    const token = await issueEmailToken(deps.db, {
      userId: user.id,
      purpose: 'reset_password',
      email: user.email,
    });
    message = AUTH_EMAILS.password_reset(
      user.name,
      link(appUrl, 'reset-password', token),
    );
  }
  const sent = await deps.mailer.send({ to: user.email, ...message });
  deps.logger.info(
    { userId: user.id, kind: job.kind, messageId: sent.id },
    'auth email sent',
  );
}

export async function registerAuthEmail(
  boss: PgBoss,
  deps: AuthEmailDeps,
): Promise<void> {
  for (const { name, options } of QUEUE_OPTIONS) {
    if (name === QUEUES.emailDeadLetter || name === QUEUES.authEmail) {
      if (!(await boss.getQueue(name))) await boss.createQueue(name, options);
    }
  }
  await boss.work<AuthEmailJob>(QUEUES.authEmail, async (jobs: Job<AuthEmailJob>[]) => {
    for (const job of jobs) await sendAuthEmail(deps, job.data);
  });
}
