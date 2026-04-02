import { getDb } from './index';
import type { Saving, AgentFinding, AgentId, SavingsSummary } from '@/types';

export function insertSavings(
  agentRunId: number,
  laneId: number | null,
  findings: AgentFinding[]
): void {
  const db = getDb();
  const stmt = db.prepare(
    `INSERT INTO savings (agent_run_id, lane_id, type, current_rate, suggested_rate, savings_amount, description)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );

  const insertMany = db.transaction((items: AgentFinding[]) => {
    for (const f of items) {
      if (f.savingsAmount && f.savingsAmount > 0) {
        stmt.run(
          agentRunId,
          laneId,
          f.type,
          f.currentRate,
          f.suggestedRate || 0,
          f.savingsAmount,
          f.description
        );
      }
    }
  });

  insertMany(findings);
}

export function getSavingsSummary(): SavingsSummary {
  const db = getDb();

  const total = db.prepare(
    `SELECT
      COALESCE(SUM(CASE WHEN status = 'identified' THEN savings_amount ELSE 0 END), 0) as totalIdentified,
      COALESCE(SUM(CASE WHEN status = 'acted_on' THEN savings_amount ELSE 0 END), 0) as totalActedOn,
      COALESCE(SUM(CASE WHEN status = 'missed' THEN savings_amount ELSE 0 END), 0) as totalMissed
     FROM savings`
  ).get() as { totalIdentified: number; totalActedOn: number; totalMissed: number };

  const thisWeek = db.prepare(
    `SELECT COALESCE(SUM(savings_amount), 0) as amount FROM savings
     WHERE created_at >= datetime('now', '-7 days')`
  ).get() as { amount: number };

  const thisMonth = db.prepare(
    `SELECT COALESCE(SUM(savings_amount), 0) as amount FROM savings
     WHERE created_at >= datetime('now', 'start of month')`
  ).get() as { amount: number };

  // By agent
  const byAgentRows = db.prepare(
    `SELECT ar.agent_id, COALESCE(SUM(s.savings_amount), 0) as amount
     FROM savings s
     JOIN agent_runs ar ON s.agent_run_id = ar.id
     GROUP BY ar.agent_id`
  ).all() as { agent_id: string; amount: number }[];

  const byAgent: Record<string, number> = {};
  for (const row of byAgentRows) {
    byAgent[row.agent_id] = row.amount;
  }

  return {
    totalIdentified: total.totalIdentified,
    totalActedOn: total.totalActedOn,
    totalMissed: total.totalMissed,
    byAgent: byAgent as Record<AgentId, number>,
    thisWeek: thisWeek.amount,
    thisMonth: thisMonth.amount,
  };
}

export function getSavingsSince(days: number): Saving[] {
  const db = getDb();
  return db.prepare(
    `SELECT * FROM savings WHERE created_at >= datetime('now', ?)
     ORDER BY savings_amount DESC`
  ).all(`-${days} days`) as Saving[];
}

export function updateSavingStatus(id: number, status: 'acted_on' | 'missed'): void {
  const db = getDb();
  db.prepare('UPDATE savings SET status = ? WHERE id = ?').run(status, id);
}
