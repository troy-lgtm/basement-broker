import { getDb } from '@/lib/db/index';
import type { EmailMessage } from '@/types';

export function resolveThreadRoot(
  messageId: string,
  inReplyTo: string | null,
  references: string | null
): string {
  // If References header exists, first ID is the thread root
  if (references) {
    const refs = references.trim().split(/\s+/);
    if (refs.length > 0) return refs[0];
  }
  // Fall back to In-Reply-To
  if (inReplyTo) return inReplyTo;
  // This email IS the thread root
  return messageId;
}

export function getThreadEmails(threadRootId: string): EmailMessage[] {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM email_messages WHERE thread_root_id = ? ORDER BY received_at ASC'
  ).all(threadRootId) as EmailMessage[];
}

export function getThreadContext(threadRootId: string): string {
  const emails = getThreadEmails(threadRootId);
  if (emails.length <= 1) return '';

  return emails.map((e, i) => {
    const direction = e.direction === 'inbound' ? 'From' : 'To';
    const addr = e.direction === 'inbound' ? e.from_address : e.to_address;
    return `[${i + 1}/${emails.length}] ${direction}: ${addr} (${e.received_at})\nSubject: ${e.subject}\n${e.body_text.slice(0, 500)}`;
  }).join('\n---\n');
}
