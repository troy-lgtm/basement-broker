import { getDb } from '@/lib/db/index';
import type { EmailStatus } from '@/types';

const VALID_TRANSITIONS: Record<EmailStatus, EmailStatus[]> = {
  'new':         ['classified', 'escalated', 'ignored'],
  'classified':  ['draft_ready', 'escalated'],
  'draft_ready': ['approved', 'escalated', 'classified'],
  'approved':    ['sent', 'draft_ready'],
  'sent':        [],
  'escalated':   ['classified', 'draft_ready'],
  'ignored':     [],
};

export function canTransition(from: EmailStatus, to: EmailStatus): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

export function transitionEmail(id: number, toStatus: EmailStatus): void {
  const db = getDb();
  const email = db.prepare('SELECT status FROM email_messages WHERE id = ?').get(id) as { status: EmailStatus } | undefined;
  if (!email) throw new Error(`Email ${id} not found`);

  if (!canTransition(email.status, toStatus)) {
    throw new Error(`Invalid transition: ${email.status} → ${toStatus}`);
  }

  db.prepare('UPDATE email_messages SET status = ? WHERE id = ?').run(toStatus, id);
}
