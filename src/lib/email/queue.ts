import { getDb } from '@/lib/db/index';
import type { QueueItem, DeadLetterEntry } from '@/types';

export function enqueueEmail(emailId: number, operation: string = 'classify', priority: number = 0): void {
  const db = getDb();
  // Skip if already queued and not resolved
  const existing = db.prepare(
    "SELECT id FROM email_queue WHERE email_id = ? AND operation = ? AND status IN ('pending', 'processing')"
  ).get(emailId, operation);
  if (existing) return;

  db.prepare(
    'INSERT INTO email_queue (email_id, operation, priority, status) VALUES (?, ?, ?, ?)'
  ).run(emailId, operation, priority, 'pending');
}

export function dequeueNext(workerId: string): QueueItem | null {
  const db = getDb();
  const item = db.prepare(
    `SELECT * FROM email_queue
     WHERE status = 'pending' AND next_attempt_at <= datetime('now')
     ORDER BY priority DESC, created_at ASC LIMIT 1`
  ).get() as QueueItem | undefined;

  if (!item) return null;

  db.prepare(
    "UPDATE email_queue SET status = 'processing', locked_by = ?, locked_at = datetime('now') WHERE id = ?"
  ).run(workerId, item.id);

  return { ...item, status: 'processing', locked_by: workerId };
}

export function completeQueueItem(queueId: number): void {
  const db = getDb();
  db.prepare(
    "UPDATE email_queue SET status = 'completed' WHERE id = ?"
  ).run(queueId);
}

export function failQueueItem(queueId: number, error: string): void {
  const db = getDb();
  const item = db.prepare('SELECT * FROM email_queue WHERE id = ?').get(queueId) as QueueItem | undefined;
  if (!item) return;

  const newAttempts = item.attempts + 1;

  if (newAttempts >= item.max_attempts) {
    // Move to dead letter queue
    moveToDeadLetter(item.email_id, error);
    db.prepare("UPDATE email_queue SET status = 'failed', attempts = ?, error_message = ? WHERE id = ?")
      .run(newAttempts, error, queueId);
    return;
  }

  // Exponential backoff: 1min, 4min, 16min
  const delayMinutes = Math.pow(4, newAttempts - 1);
  db.prepare(
    `UPDATE email_queue SET
     status = 'pending',
     attempts = ?,
     error_message = ?,
     locked_by = NULL,
     locked_at = NULL,
     next_attempt_at = datetime('now', '+' || ? || ' minutes')
     WHERE id = ?`
  ).run(newAttempts, error, delayMinutes, queueId);
}

export function getQueueDepth(): number {
  const db = getDb();
  const row = db.prepare("SELECT COUNT(*) as count FROM email_queue WHERE status IN ('pending', 'processing')").get() as { count: number };
  return row.count;
}

export function getStaleItems(olderThanMinutes: number = 30): QueueItem[] {
  const db = getDb();
  return db.prepare(
    `SELECT * FROM email_queue
     WHERE status = 'processing' AND locked_at < datetime('now', '-' || ? || ' minutes')`
  ).all(olderThanMinutes) as QueueItem[];
}

export function resetStaleItems(olderThanMinutes: number = 30): number {
  const db = getDb();
  const result = db.prepare(
    `UPDATE email_queue SET status = 'pending', locked_by = NULL, locked_at = NULL
     WHERE status = 'processing' AND locked_at < datetime('now', '-' || ? || ' minutes')`
  ).run(olderThanMinutes);
  return result.changes;
}

// Dead letter queue

export function moveToDeadLetter(emailId: number, errorMessage: string): void {
  const db = getDb();
  const existing = db.prepare(
    'SELECT id, error_count FROM email_dead_letters WHERE email_id = ? AND resolved = 0'
  ).get(emailId) as { id: number; error_count: number } | undefined;

  if (existing) {
    db.prepare(
      "UPDATE email_dead_letters SET error_message = ?, error_count = ?, last_attempt = datetime('now') WHERE id = ?"
    ).run(errorMessage, existing.error_count + 1, existing.id);
  } else {
    db.prepare(
      'INSERT INTO email_dead_letters (email_id, error_message) VALUES (?, ?)'
    ).run(emailId, errorMessage);
  }
}

export function getDeadLetters(): DeadLetterEntry[] {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM email_dead_letters WHERE resolved = 0 ORDER BY last_attempt DESC'
  ).all() as DeadLetterEntry[];
}

export function getDeadLetterCount(): number {
  const db = getDb();
  const row = db.prepare('SELECT COUNT(*) as count FROM email_dead_letters WHERE resolved = 0').get() as { count: number };
  return row.count;
}

export function retryDeadLetter(deadLetterId: number): void {
  const db = getDb();
  const dl = db.prepare('SELECT * FROM email_dead_letters WHERE id = ?').get(deadLetterId) as DeadLetterEntry | undefined;
  if (!dl) throw new Error(`Dead letter ${deadLetterId} not found`);

  // Mark resolved
  db.prepare('UPDATE email_dead_letters SET resolved = 1 WHERE id = ?').run(deadLetterId);

  // Reset email status to 'new'
  db.prepare("UPDATE email_messages SET status = 'new' WHERE id = ?").run(dl.email_id);

  // Re-enqueue
  enqueueEmail(dl.email_id, 'classify', 10); // Higher priority for retries
}
