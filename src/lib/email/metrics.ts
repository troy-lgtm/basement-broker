import { getDb } from '@/lib/db/index';
import type { EmailMetrics } from '@/types';

function today(): string {
  return new Date().toISOString().split('T')[0];
}

function ensureTodayRow(): void {
  const db = getDb();
  db.prepare(
    "INSERT OR IGNORE INTO email_metrics (date) VALUES (?)"
  ).run(today());
}

export function recordEmailReceived(): void {
  ensureTodayRow();
  const db = getDb();
  db.prepare(
    'UPDATE email_metrics SET emails_received = emails_received + 1 WHERE date = ?'
  ).run(today());
}

export function recordEmailClassified(confidence: number): void {
  ensureTodayRow();
  const db = getDb();
  // Update count and running average of confidence
  const row = db.prepare('SELECT emails_classified, avg_confidence FROM email_metrics WHERE date = ?')
    .get(today()) as { emails_classified: number; avg_confidence: number };

  const newCount = row.emails_classified + 1;
  const newAvg = (row.avg_confidence * row.emails_classified + confidence) / newCount;

  db.prepare(
    'UPDATE email_metrics SET emails_classified = ?, avg_confidence = ? WHERE date = ?'
  ).run(newCount, newAvg, today());
}

export function recordEmailAutoResponded(): void {
  ensureTodayRow();
  const db = getDb();
  db.prepare(
    'UPDATE email_metrics SET emails_auto_responded = emails_auto_responded + 1 WHERE date = ?'
  ).run(today());
}

export function recordEmailEscalated(): void {
  ensureTodayRow();
  const db = getDb();
  db.prepare(
    'UPDATE email_metrics SET emails_escalated = emails_escalated + 1 WHERE date = ?'
  ).run(today());
}

export function recordApprovalTime(emailId: number): void {
  ensureTodayRow();
  const db = getDb();

  // Calculate time from received to approved
  const email = db.prepare(
    'SELECT received_at, approved_at FROM email_messages WHERE id = ?'
  ).get(emailId) as { received_at: string; approved_at: string } | undefined;

  if (!email?.approved_at) return;

  const receivedMs = new Date(email.received_at).getTime();
  const approvedMs = new Date(email.approved_at).getTime();
  const approvalSeconds = (approvedMs - receivedMs) / 1000;

  if (approvalSeconds < 0 || approvalSeconds > 86400 * 7) return; // Sanity check

  const row = db.prepare(
    'SELECT emails_classified, avg_approval_time_seconds FROM email_metrics WHERE date = ?'
  ).get(today()) as { emails_classified: number; avg_approval_time_seconds: number };

  const count = Math.max(1, row.emails_classified);
  const newAvg = (row.avg_approval_time_seconds * (count - 1) + approvalSeconds) / count;

  db.prepare(
    'UPDATE email_metrics SET avg_approval_time_seconds = ? WHERE date = ?'
  ).run(newAvg, today());
}

export function recordEditRate(): void {
  ensureTodayRow();
  const db = getDb();

  // Count edited vs total approvals today
  const totalApproved = db.prepare(
    "SELECT COUNT(*) as count FROM email_messages WHERE status IN ('approved', 'sent') AND approved_at >= ? || 'T00:00:00'"
  ).get(today()) as { count: number };

  const totalEdited = db.prepare(
    "SELECT COUNT(*) as count FROM email_feedback WHERE feedback_type = 'edit' AND created_at >= ? || 'T00:00:00'"
  ).get(today()) as { count: number };

  const editRate = totalApproved.count > 0
    ? totalEdited.count / totalApproved.count
    : 0;

  db.prepare(
    'UPDATE email_metrics SET edit_rate = ? WHERE date = ?'
  ).run(editRate, today());
}

export function getTodayMetrics(): EmailMetrics | null {
  const db = getDb();
  return db.prepare('SELECT * FROM email_metrics WHERE date = ?').get(today()) as EmailMetrics | undefined ?? null;
}

export function getMetricsRange(days: number = 7): EmailMetrics[] {
  const db = getDb();
  return db.prepare(
    "SELECT * FROM email_metrics WHERE date >= date('now', '-' || ? || ' days') ORDER BY date ASC"
  ).all(days) as EmailMetrics[];
}
