import { AgentRunner } from './types';
import { getActiveLanesByType } from '@/lib/db/lanes';
import { insertQuotes, getPreviousBestRate } from '@/lib/db/quotes';
import { fetchFreightQuote } from '@/lib/api/warp-client';
import type { AgentRunResult, AgentFinding, VehicleType } from '@/types';

const VEHICLE_TYPES: VehicleType[] = ['DRY_VAN_53', 'STRAIGHT_TRUCK_26', 'CARGO_VAN'];

const VEHICLE_LABELS: Record<VehicleType, string> = {
  DRY_VAN_53: '53ft dry van',
  STRAIGHT_TRUCK_26: '26ft box truck',
  CARGO_VAN: 'Cargo van',
};

export class FtlRateWatcher extends AgentRunner {
  agentId = 'ftl_rate_watcher' as const;

  async run(): Promise<AgentRunResult> {
    const lanes = getActiveLanesByType('FTL');
    const findings: AgentFinding[] = [];
    let totalQuotesFetched = 0;
    let totalSavings = 0;

    for (const lane of lanes) {
      const vehicleTypes = lane.vehicle_type
        ? [lane.vehicle_type as VehicleType]
        : VEHICLE_TYPES;

      for (const vt of vehicleTypes) {
        try {
          const result = await fetchFreightQuote({
            pickZipcode: lane.origin_zip,
            pickZipcodeCity: lane.origin_city,
            dropZipcode: lane.dest_zip,
            dropZipcodeCity: lane.dest_city,
            shipmentType: 'FTL',
            vehicleType: vt,
          });

          totalQuotesFetched += result.quotes.length;

          if (result.quotes.length > 0) {
            insertQuotes(lane.id, result.quotes);
          }

          const yesterday = getPreviousBestRate(lane.id);
          const bestToday = result.quotes[0];

          if (bestToday && yesterday) {
            const delta = bestToday.rate - yesterday.rate;
            const pctChange = (delta / yesterday.rate) * 100;

            if (pctChange < -3) {
              const saving = Math.abs(delta);
              totalSavings += saving;
              findings.push({
                type: 'rate_drop',
                lane: `${lane.origin_city} to ${lane.dest_city} (${VEHICLE_LABELS[vt]})`,
                description: `FTL ${VEHICLE_LABELS[vt]} rate dropped ${Math.abs(pctChange).toFixed(1)}% to $${bestToday.rate.toFixed(0)}`,
                currentRate: yesterday.rate,
                suggestedRate: bestToday.rate,
                savingsAmount: saving,
                severity: pctChange < -10 ? 'high' : 'medium',
              });
            } else if (pctChange > 5) {
              findings.push({
                type: 'rate_spike',
                lane: `${lane.origin_city} to ${lane.dest_city} (${VEHICLE_LABELS[vt]})`,
                description: `FTL rate spiked ${pctChange.toFixed(1)}% to $${bestToday.rate.toFixed(0)}`,
                currentRate: yesterday.rate,
                savingsAmount: 0,
                severity: pctChange > 15 ? 'high' : 'medium',
              });
            }
          }
        } catch (error) {
          console.error(`[ftl_rate_watcher] Error on lane ${lane.id} (${vt}):`, error);
        }
      }
    }

    return {
      agentId: this.agentId,
      status: 'completed',
      summary: `Checked ${lanes.length} FTL lanes across ${VEHICLE_TYPES.length} vehicle types. Fetched ${totalQuotesFetched} quotes. Found $${totalSavings.toFixed(0)} in savings.`,
      findings,
      lanesChecked: lanes.length,
      quotesFetched: totalQuotesFetched,
      savingsFound: totalSavings,
      duration: 0,
    };
  }
}
