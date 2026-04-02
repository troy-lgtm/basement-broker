import { AgentRunner } from './types';
import { getRunsSince } from '@/lib/db/runs';
import { getSavingsSince } from '@/lib/db/savings';
import { getQuoteHistorySince } from '@/lib/db/quotes';
import { getLanes } from '@/lib/db/lanes';
import { generateWeeklyReport, isClaudeConfigured } from '@/lib/ai/claude';
import { sendNotification } from '@/lib/notifications/notify';
import type { AgentRunResult } from '@/types';

export class WeeklyReporter extends AgentRunner {
  agentId = 'weekly_reporter' as const;

  async run(): Promise<AgentRunResult> {
    const runs = getRunsSince(7);
    const savings = getSavingsSince(7);
    const quotes = getQuoteHistorySince(7);
    const lanes = getLanes(true);

    const totalSavings = savings.reduce((sum, s) => sum + s.savings_amount, 0);
    const actedOn = savings.filter((s) => s.status === 'acted_on');
    const actedSavings = actedOn.reduce((sum, s) => sum + s.savings_amount, 0);

    // Build data summary for Claude
    const dataSummary = JSON.stringify({
      period: 'Last 7 days',
      agentRuns: runs.length,
      totalSavingsIdentified: totalSavings,
      savingsActedOn: actedSavings,
      savingsMissed: totalSavings - actedSavings,
      totalQuotesFetched: quotes.length,
      lanesMonitored: lanes.length,
      findings: savings.map((s) => ({
        type: s.type,
        amount: s.savings_amount,
        description: s.description,
        status: s.status,
      })),
      rateTrends: summarizeRateTrends(quotes),
    });

    let report: string;
    if (isClaudeConfigured()) {
      report = await generateWeeklyReport(dataSummary);
    } else {
      // Generate a simple text report without Claude
      report = [
        `Weekly Freight Agent Report`,
        ``,
        `Agent runs this week: ${runs.length}`,
        `Lanes monitored: ${lanes.length}`,
        `Total quotes fetched: ${quotes.length}`,
        ``,
        `Savings identified: $${totalSavings.toFixed(0)}`,
        `Savings acted on: $${actedSavings.toFixed(0)}`,
        ``,
        `Top findings:`,
        ...savings.slice(0, 5).map(
          (s) => `  ${s.type}: $${s.savings_amount.toFixed(0)} - ${s.description}`
        ),
      ].join('\n');
    }

    // Send notifications
    try {
      await sendNotification({
        subject: `Freight Agent Weekly Report - Week of ${new Date().toLocaleDateString()}`,
        body: report,
      });
    } catch (error) {
      console.error('[weekly_reporter] Notification failed:', error);
    }

    return {
      agentId: this.agentId,
      status: 'completed',
      summary: report,
      findings: [],
      lanesChecked: lanes.length,
      quotesFetched: 0,
      savingsFound: totalSavings,
      duration: 0,
    };
  }
}

function summarizeRateTrends(
  quotes: { lane_id: number; rate: number; quoted_at: string }[]
): Record<string, { start: number; end: number; change: number }> {
  const byLane = new Map<number, { rates: number[]; dates: string[] }>();

  for (const q of quotes) {
    const entry = byLane.get(q.lane_id) || { rates: [], dates: [] };
    entry.rates.push(q.rate);
    entry.dates.push(q.quoted_at);
    byLane.set(q.lane_id, entry);
  }

  const trends: Record<string, { start: number; end: number; change: number }> = {};
  for (const [laneId, data] of byLane) {
    if (data.rates.length < 2) continue;
    const start = data.rates[0];
    const end = data.rates[data.rates.length - 1];
    trends[`lane_${laneId}`] = { start, end, change: end - start };
  }

  return trends;
}
