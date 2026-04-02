import { getDb } from './index';
import type { EmailMessage, EmailClassification, EnrichedClassification, EmailStatus, EmailRule, EmailAttachment } from '@/types';
import { transitionEmail } from '@/lib/email/state-machine';

// --- Email Messages ---

export function insertEmail(email: {
  message_id: string;
  thread_id?: string | null;
  thread_root_id?: string | null;
  references_header?: string | null;
  has_attachments?: number;
  direction?: 'inbound' | 'outbound';
  from_address: string;
  to_address: string;
  subject: string;
  body_text: string;
  body_html?: string | null;
  received_at?: string;
  cc_addresses?: string | null;
  reply_to_address?: string | null;
}): number {
  const db = getDb();
  const result = db.prepare(
    `INSERT INTO email_messages (message_id, thread_id, thread_root_id, references_header, has_attachments, direction, from_address, to_address, subject, body_text, body_html, received_at, cc_addresses, reply_to_address)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    email.message_id,
    email.thread_id ?? null,
    email.thread_root_id ?? null,
    email.references_header ?? null,
    email.has_attachments ?? 0,
    email.direction ?? 'inbound',
    email.from_address,
    email.to_address,
    email.subject,
    email.body_text,
    email.body_html ?? null,
    email.received_at ?? new Date().toISOString(),
    email.cc_addresses ?? null,
    email.reply_to_address ?? null
  );
  return Number(result.lastInsertRowid);
}

export function getEmailById(id: number): EmailMessage | undefined {
  const db = getDb();
  return db.prepare('SELECT * FROM email_messages WHERE id = ?').get(id) as EmailMessage | undefined;
}

export function getEmailByMessageId(messageId: string): EmailMessage | undefined {
  const db = getDb();
  return db.prepare('SELECT * FROM email_messages WHERE message_id = ?').get(messageId) as EmailMessage | undefined;
}

export function getEmails(options: {
  status?: EmailStatus;
  limit?: number;
  offset?: number;
} = {}): EmailMessage[] {
  const db = getDb();
  const { status, limit = 50, offset = 0 } = options;

  if (status) {
    return db.prepare(
      'SELECT * FROM email_messages WHERE status = ? ORDER BY received_at DESC LIMIT ? OFFSET ?'
    ).all(status, limit, offset) as EmailMessage[];
  }

  return db.prepare(
    'SELECT * FROM email_messages ORDER BY received_at DESC LIMIT ? OFFSET ?'
  ).all(limit, offset) as EmailMessage[];
}

export function getUnclassifiedEmails(): EmailMessage[] {
  const db = getDb();
  return db.prepare(
    "SELECT * FROM email_messages WHERE status = 'new' ORDER BY received_at ASC"
  ).all() as EmailMessage[];
}

export function getEmailCount(status?: EmailStatus): number {
  const db = getDb();
  if (status) {
    const row = db.prepare(
      'SELECT COUNT(*) as count FROM email_messages WHERE status = ?'
    ).get(status) as { count: number };
    return row.count;
  }
  const row = db.prepare('SELECT COUNT(*) as count FROM email_messages').get() as { count: number };
  return row.count;
}

export function updateEmailClassification(id: number, classification: EmailClassification | EnrichedClassification): void {
  const db = getDb();
  db.prepare(
    "UPDATE email_messages SET classification = ?, status = 'classified' WHERE id = ?"
  ).run(JSON.stringify(classification), id);
}

export function updateEmailDraft(id: number, draftResponse: string, draftResponseHtml?: string): void {
  const db = getDb();
  if (draftResponseHtml) {
    db.prepare(
      'UPDATE email_messages SET draft_response = ?, draft_response_html = ? WHERE id = ?'
    ).run(draftResponse, draftResponseHtml, id);
  } else {
    db.prepare(
      'UPDATE email_messages SET draft_response = ? WHERE id = ?'
    ).run(draftResponse, id);
  }
}

export function updateEmailStatus(id: number, status: EmailStatus): void {
  transitionEmail(id, status);
}

export function approveEmail(id: number, approvedBy: string): void {
  const db = getDb();
  db.prepare(
    "UPDATE email_messages SET status = 'approved', approved_by = ?, approved_at = datetime('now') WHERE id = ?"
  ).run(approvedBy, id);
}

export function markEmailSent(id: number): void {
  const db = getDb();
  db.prepare(
    "UPDATE email_messages SET status = 'sent', sent_at = datetime('now') WHERE id = ?"
  ).run(id);
}

// --- Thread queries ---

export function getEmailsByThread(threadRootId: string): EmailMessage[] {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM email_messages WHERE thread_root_id = ? ORDER BY received_at ASC'
  ).all(threadRootId) as EmailMessage[];
}

// --- Sender queries ---

export function getEmailsByFromAddress(address: string): EmailMessage[] {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM email_messages WHERE from_address = ? ORDER BY received_at DESC'
  ).all(address) as EmailMessage[];
}

// --- Priority ---

export function updateEmailPriority(id: number, priority: number): void {
  const db = getDb();
  db.prepare('UPDATE email_messages SET priority = ? WHERE id = ?').run(priority, id);
}

// --- Attachments ---

export function insertAttachment(attachment: {
  email_id: number;
  filename: string;
  content_type: string;
  size_bytes: number;
  storage_path: string;
}): number {
  const db = getDb();
  const result = db.prepare(
    `INSERT INTO email_attachments (email_id, filename, content_type, size_bytes, storage_path)
     VALUES (?, ?, ?, ?, ?)`
  ).run(
    attachment.email_id,
    attachment.filename,
    attachment.content_type,
    attachment.size_bytes,
    attachment.storage_path
  );
  return Number(result.lastInsertRowid);
}

export function getAttachmentsByEmailId(emailId: number): EmailAttachment[] {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM email_attachments WHERE email_id = ? ORDER BY created_at ASC'
  ).all(emailId) as EmailAttachment[];
}

// --- Email Rules ---

export function getEmailRules(): EmailRule[] {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM email_rules WHERE enabled = 1 ORDER BY priority DESC'
  ).all() as EmailRule[];
}

export function getAllEmailRules(): EmailRule[] {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM email_rules ORDER BY priority DESC'
  ).all() as EmailRule[];
}

export function getEmailRuleById(id: number): EmailRule | undefined {
  const db = getDb();
  return db.prepare('SELECT * FROM email_rules WHERE id = ?').get(id) as EmailRule | undefined;
}

export function updateEmailRule(id: number, updates: Record<string, unknown>): void {
  const db = getDb();
  const fields = Object.keys(updates);
  const setClauses = fields.map(f => `${f} = ?`).join(', ');
  const values = fields.map(f => updates[f]);
  db.prepare(`UPDATE email_rules SET ${setClauses} WHERE id = ?`).run(...values, id);
}

export function disableEmailRule(id: number): void {
  const db = getDb();
  db.prepare('UPDATE email_rules SET enabled = 0 WHERE id = ?').run(id);
}

export function insertEmailRule(rule: {
  name: string;
  condition_json: string;
  action: string;
  template_id?: string | null;
  priority?: number;
}): number {
  const db = getDb();
  const result = db.prepare(
    'INSERT INTO email_rules (name, condition_json, action, template_id, priority) VALUES (?, ?, ?, ?, ?)'
  ).run(rule.name, rule.condition_json, rule.action, rule.template_id ?? null, rule.priority ?? 0);
  return Number(result.lastInsertRowid);
}

// --- Search ---

export function searchEmails(options: {
  search?: string;
  status?: string;
  from?: string;
  dateFrom?: string;
  dateTo?: string;
  intent?: string;
  minPriority?: number;
  limit?: number;
  offset?: number;
}): EmailMessage[] {
  const db = getDb();
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (options.search) {
    conditions.push('(subject LIKE ? OR body_text LIKE ?)');
    params.push(`%${options.search}%`, `%${options.search}%`);
  }
  if (options.status) {
    conditions.push('status = ?');
    params.push(options.status);
  }
  if (options.from) {
    conditions.push('from_address LIKE ?');
    params.push(`%${options.from}%`);
  }
  if (options.dateFrom) {
    conditions.push('received_at >= ?');
    params.push(options.dateFrom);
  }
  if (options.dateTo) {
    conditions.push('received_at <= ?');
    params.push(options.dateTo);
  }
  if (options.intent) {
    conditions.push("classification LIKE ?");
    params.push(`%"${options.intent}"%`);
  }
  if (options.minPriority != null) {
    conditions.push('priority >= ?');
    params.push(options.minPriority);
  }

  const where = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';
  const limit = options.limit || 50;
  const offset = options.offset || 0;

  return db.prepare(
    `SELECT * FROM email_messages ${where} ORDER BY priority DESC, received_at DESC LIMIT ? OFFSET ?`
  ).all(...params, limit, offset) as EmailMessage[];
}
