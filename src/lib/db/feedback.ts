import { getDb } from './index';
import type { EmailFeedback, EmailIntent } from '@/types';

export function insertFeedback(feedback: {
  email_id: number;
  original_intent?: string;
  corrected_intent?: string;
  original_draft?: string;
  edited_draft?: string;
  feedback_type: 'edit' | 'intent_correction' | 'approval' | 'rejection';
}): number {
  const db = getDb();
  const result = db.prepare(
    `INSERT OR REPLACE INTO email_feedback
     (email_id, original_intent, corrected_intent, original_draft, edited_draft, feedback_type)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    feedback.email_id,
    feedback.original_intent ?? null,
    feedback.corrected_intent ?? null,
    feedback.original_draft ?? null,
    feedback.edited_draft ?? null,
    feedback.feedback_type
  );
  return Number(result.lastInsertRowid);
}

export function getRecentFeedback(limit: number = 20): EmailFeedback[] {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM email_feedback ORDER BY created_at DESC LIMIT ?'
  ).all(limit) as EmailFeedback[];
}

export function getFeedbackByIntent(intent: EmailIntent, limit: number = 10): EmailFeedback[] {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM email_feedback WHERE original_intent = ? OR corrected_intent = ? ORDER BY created_at DESC LIMIT ?'
  ).all(intent, intent, limit) as EmailFeedback[];
}

export function getFeedbackByType(type: string, limit: number = 20): EmailFeedback[] {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM email_feedback WHERE feedback_type = ? ORDER BY created_at DESC LIMIT ?'
  ).all(type, limit) as EmailFeedback[];
}

export function getIntentAccuracy(): Record<string, { total: number; correct: number; accuracy: number }> {
  const db = getDb();
  const corrections = db.prepare(
    "SELECT original_intent, corrected_intent FROM email_feedback WHERE feedback_type = 'intent_correction'"
  ).all() as Array<{ original_intent: string; corrected_intent: string }>;

  const approvals = db.prepare(
    "SELECT original_intent FROM email_feedback WHERE feedback_type = 'approval' AND original_intent IS NOT NULL"
  ).all() as Array<{ original_intent: string }>;

  const stats: Record<string, { total: number; correct: number; accuracy: number }> = {};

  // Approvals count as correct
  for (const a of approvals) {
    if (!stats[a.original_intent]) {
      stats[a.original_intent] = { total: 0, correct: 0, accuracy: 0 };
    }
    stats[a.original_intent].total++;
    stats[a.original_intent].correct++;
  }

  // Corrections count as incorrect for original, correct for corrected
  for (const c of corrections) {
    if (c.original_intent) {
      if (!stats[c.original_intent]) {
        stats[c.original_intent] = { total: 0, correct: 0, accuracy: 0 };
      }
      stats[c.original_intent].total++;
      // Not correct — it was corrected
    }
  }

  // Compute accuracy
  for (const key of Object.keys(stats)) {
    stats[key].accuracy = stats[key].total > 0
      ? stats[key].correct / stats[key].total
      : 0;
  }

  return stats;
}
