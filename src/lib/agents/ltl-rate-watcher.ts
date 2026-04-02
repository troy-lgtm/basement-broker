import { AgentRunner } from './types';
import { getActiveLanesByType } from '@/lib/db/lanes';
import { insertQuotes, getPreviousBestRate } from '@/lib/db/quotes';
import { fetchFreightQuote } from '@/lib/api/warp-client';
import type { AgentRunResult, AgentFinding } from '@/types';

export class LtlRateWatcher extends AgentRunner {
  agentId = 'ltl_rate_watcher' as const;

  async run(): Promise<AgentRunResult> {
    const lanes = getActiveLanesByType('LTL');
    const findings: AgentFinding[] = [];
    let totalQuotesFetched = 0;
    let totalSavings = 0;

    for (const lane of lanes) {
      try {
        const items = JSON.parse(lane.default_items || '[]');
        const result = await fetchFreightQuote({
          pickZipcode: lane.origin_zip,
          pickZipcodeCity: lane.origin_city,
          dropZipcode: lane.dest_zip,
          dropZipcodeCity: lane.dest_city,
          shipmentType: 'LTL',
          ltlItems: items.length > 0 ? items : undefined,
        });

        totalQuotesFetched += result.quotes.length;

        // Persist all quotes
        if (result.quotes.length > 0) {
          insertQuotes(lane.id, result.quotes);
        }

        // Compare to yesterday
        const yesterday = getPreviousBestRate(lane.id);
        const bestToday = result.quotes[0]; // Already sorted cheapest first

        if (bestToday && yesterday) {
          const delta = bestToday.rate - yesterday.rate;
          const pctChange = (delta / yesterday.rate) * 100;

          if (pctChange < -3) {
            const saving = Math.abs(delta);
            totalSavings += saving;
            findings.push({
              type: 'rate_drop',
              lane: `${lane.origin_city} to ${lane.dest_city}`,
              description: `Best LTL rate dropped ${Math.abs(pctChange).toFixed(1)}% to $${bestToday.rate.toFixed(0)} (${bestToday.carrierName})`,
              currentRate: yesterday.rate,
              suggestedRate: bestToday.rate,
              savingsAmount: saving,
              severity: pctChange < -10 ? 'high' : 'medium',
            });
          } else if (pctChange > 5) {
            findings.push({
              type: 'rate_spike',
              lane: `${lane.origin_city} to ${lane.dest_city}`,
              description: `LTL rate spiked ${pctChange.toFixed(1)}% to $${bestToday.rate.toFixed(0)}. Consider holding if not urgent.`,
              currentRate: yesterday.rate,
              savingsAmount: 0,
              severity: pctChange > 15 ? 'high' : 'medium',
            });
          }
        }

        // Check for new carriers
        if (bestToday && !yesterday) {
          findings.push({
            type: 'new_carrier',
            lane: `${lane.origin_city} to ${lane.dest_city}`,
            description: `First quote for this lane: $${bestToday.rate.toFixed(0)} via ${bestToday.carrierName}`,
            currentRate: bestToday.rate,
            severity: 'low',
          });
        }
      } catch (error) {
        console.error(`[ltl_rate_watcher] Error on lane ${lane.id}:`, error);
      }
    }

    return {
      agentId: this.agentId,
      status: 'completed',
      summary: `Checked ${lanes.length} LTL lanes, fetched ${totalQuotesFetched} carrier quotes. Found $${totalSavings.toFixed(0)} in potential savings across ${findings.filter(f => f.type === 'rate_drop').length} lanes.`,
      findings,
      lanesChecked: lanes.length,
      quotesFetched: totalQuotesFetched,
      savingsFound: totalSavings,
      duration: 0,
    };
  }
}
