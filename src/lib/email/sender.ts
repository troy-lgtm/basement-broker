import { getAllSettings } from '@/lib/db/settings';
import { getEmailById, markEmailSent } from '@/lib/db/emails';
import { moveToDeadLetter } from '@/lib/email/queue';
import { getSignatureFromSettings } from './templates/html-base';

const MAX_ATTEMPTS = 3;
const BASE_DELAY_MS = 1000;

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function buildReferencesChain(email: {
  message_id: string;
  references_header: string | null;
}): string {
  const refs: string[] = [];
  if (email.references_header) {
    refs.push(...email.references_header.split(/\s+/).filter(Boolean));
  }
  if (email.message_id && !refs.includes(email.message_id)) {
    refs.push(email.message_id);
  }
  return refs.join(' ');
}

export async function sendApprovedEmail(emailId: number): Promise<void> {
  const email = getEmailById(emailId);
  if (!email) {
    throw new Error(`Email ${emailId} not found`);
  }

  if (email.status !== 'approved') {
    throw new Error(`Email ${emailId} is not approved (status: ${email.status})`);
  }

  if (!email.draft_response) {
    throw new Error(`Email ${emailId} has no draft response`);
  }

  const settings = getAllSettings();

  if (!settings.smtp_user || !settings.smtp_pass) {
    throw new Error('SMTP not configured. Set smtp_host, smtp_user, smtp_pass in settings.');
  }

  const signature = getSignatureFromSettings();
  const displayName = signature.name || signature.company || '';
  const fromAddress = displayName
    ? `"${displayName}" <${settings.smtp_user}>`
    : settings.smtp_user;

  const nodemailer = await import('nodemailer');

  const transporter = nodemailer.createTransport({
    host: settings.smtp_host || 'smtp.gmail.com',
    port: parseInt(settings.smtp_port || '587'),
    secure: false,
    auth: {
      user: settings.smtp_user,
      pass: settings.smtp_pass,
    },
  });

  const replySubject = email.subject.startsWith('Re:')
    ? email.subject
    : `Re: ${email.subject}`;

  const references = buildReferencesChain(email);

  const mailOptions: Record<string, unknown> = {
    from: fromAddress,
    to: email.reply_to_address || email.from_address,
    subject: replySubject,
    text: email.draft_response,
    inReplyTo: email.message_id,
    references,
  };

  if (email.draft_response_html) {
    mailOptions.html = email.draft_response_html;
  }

  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      await transporter.sendMail(mailOptions);
      markEmailSent(emailId);
      console.log(`[email-sender] Sent reply to ${email.from_address} for email ${emailId}`);
      return;
    } catch (error) {
      lastError = error as Error;
      console.error(
        `[email-sender] Attempt ${attempt}/${MAX_ATTEMPTS} failed for email ${emailId}:`,
        lastError.message
      );

      if (attempt < MAX_ATTEMPTS) {
        const delayMs = BASE_DELAY_MS * Math.pow(4, attempt - 1); // 1s, 4s, 16s
        await sleep(delayMs);
      }
    }
  }

  // All attempts exhausted -- move to dead letter queue
  const errorMsg = lastError?.message || 'Unknown send failure';
  console.error(
    `[email-sender] Permanent failure for email ${emailId} after ${MAX_ATTEMPTS} attempts: ${errorMsg}`
  );
  moveToDeadLetter(emailId, `Send failed after ${MAX_ATTEMPTS} attempts: ${errorMsg}`);
}
