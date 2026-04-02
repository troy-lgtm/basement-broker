import { getDb } from './index';
import type { AgentRun, AgentRunResult } from '@/types';

export function createRun(agentId: string): number {
  const db = getDb();
  const result = db.prepare(
    'INSERT INTO agent_runs (agent_id) VALUES (?)'
  ).run(agentId);
  return result.lastInsertRowid as number;
}

export function completeRun(runId: number, result: AgentRunResult): void {
  const db = getDb();
  db.prepare(
    `UPDATE agent_runs SET
      status = 'completed',
      completed_at = datetime('now'),
      summary = ?,
      findings = ?,
      lanes_checked = ?,
      quotes_fetched = ?
     WHERE id = ?`
  ).run(
    result.summary,
    JSON.stringify(result.findings),
    result.lanesChecked,
    result.quotesFetched,
    runId
  );
}

export function failRun(runId: number, error: unknown): void {
  const db = getDb();
  const msg = error instanceof Error ? error.message : String(error);
  db.prepare(
    `UPDATE agent_runs SET
      status = 'error',
      completed_at = datetime('now'),
      summary = ?
     WHERE id = ?`
  ).run(`Error: ${msg}`, runId);
}

export function getRunsForAgent(agentId: string, limit = 20): AgentRun[] {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM agent_runs WHERE agent_id = ? ORDER BY started_at DESC LIMIT ?'
  ).all(agentId, limit) as AgentRun[];
}

export function getLatestRun(agentId: string): AgentRun | undefined {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM agent_runs WHERE agent_id = ? ORDER BY started_at DESC LIMIT 1'
  ).get(agentId) as AgentRun | undefined;
}

export function getLatestRuns(): AgentRun[] {
  const db = getDb();
  return db.prepare(
    `SELECT * FROM agent_runs WHERE id IN (
      SELECT MAX(id) FROM agent_runs GROUP BY agent_id
    ) ORDER BY started_at DESC`
  ).all() as AgentRun[];
}

export function getRunsSince(days: number): AgentRun[] {
  const db = getDb();
  return db.prepare(
    `SELECT * FROM agent_runs WHERE started_at >= datetime('now', ?)
     ORDER BY started_at DESC`
  ).all(`-${days} days`) as AgentRun[];
}

export function getRunningAgents(): AgentRun[] {
  const db = getDb();
  return db.prepare(
    "SELECT * FROM agent_runs WHERE status = 'running'"
  ).all() as AgentRun[];
}
