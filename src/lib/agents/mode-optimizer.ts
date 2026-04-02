import { AgentRunner } from './types';
import { getLanes } from '@/lib/db/lanes';
import { fetchFreightQuote } from '@/lib/api/warp-client';
import type { AgentRunResult, AgentFinding, VehicleType, NormalizedQuote } from '@/types';

interface ModeQuote {
  mode: string;
  label: string;
  bestRate: number;
  bestCarrier: string;
}

const VEHICLE_LABELS: Record<VehicleType, string> = {
  DRY_VAN_53: '53ft dry van',
  STRAIGHT_TRUCK_26: '26ft box truck',
  CARGO_VAN: 'Cargo van',
};

export class ModeOptimizer extends AgentRunner {
  agentId = 'mode_optimizer' as const;

  async run(): Promise<AgentRunResult> {
    const lanes = getLanes(true);
    const findings: AgentFinding[] = [];
    let totalQuotesFetched = 0;
    let totalSavings = 0;

    for (const lane of lanes) {
      const modeQuotes: ModeQuote[] = [];
      const items = JSON.parse(lane.default_items || '[]');

      // Quote LTL
      try {
        const ltlResult = await fetchFreightQuote({
          pickZipcode: lane.origin_zip,
          pickZipcodeCity: lane.origin_city,
          dropZipcode: lane.dest_zip,
          dropZipcodeCity: lane.dest_city,
          shipmentType: 'LTL',
          ltlItems: items.length > 0 ? items : undefined,
        });
        totalQuotesFetched += ltlResult.quotes.length;
        if (ltlResult.quotes.length > 0) {
          modeQuotes.push({
            mode: 'LTL',
            label: 'LTL',
            bestRate: ltlResult.quotes[0].rate,
            bestCarrier: ltlResult.quotes[0].carrierName,
          });
        }
      } catch {
        // Continue with other modes
      }

      // Quote all FTL vehicle types
      const vehicleTypes: VehicleType[] = ['DRY_VAN_53', 'STRAIGHT_TRUCK_26', 'CARGO_VAN'];
      for (const vt of vehicleTypes) {
        try {
          const ftlResult = await fetchFreightQuote({
            pickZipcode: lane.origin_zip,
            pickZipcodeCity: lane.origin_city,
            dropZipcode: lane.dest_zip,
            dropZipcodeCity: lane.dest_city,
            shipmentType: 'FTL',
            vehicleType: vt,
          });
          totalQuotesFetched += ftlResult.quotes.length;
          if (ftlResult.quotes.length > 0) {
            modeQuotes.push({
              mode: vt,
              label: VEHICLE_LABELS[vt],
              bestRate: ftlResult.quotes[0].rate,
              bestCarrier: ftlResult.quotes[0].carrierName,
            });
          }
        } catch {
          // Continue
        }
      }

      if (modeQuotes.length < 2) continue;

      // Find cheapest mode
      modeQuotes.sort((a, b) => a.bestRate - b.bestRate);
      const cheapest = modeQuotes[0];

      // Find the current mode's rate
      const currentMode = lane.shipment_type === 'FTL'
        ? (lane.vehicle_type || 'DRY_VAN_53')
        : 'LTL';
      const currentModeQuote = modeQuotes.find((m) => m.mode === currentMode);

      if (currentModeQuote && cheapest.mode !== currentMode) {
        const saving = currentModeQuote.bestRate - cheapest.bestRate;
        if (saving > 20) {
          totalSavings += saving;
          findings.push({
            type: 'mode_savings',
            lane: `${lane.origin_city} to ${lane.dest_city}`,
            description: `Switch from ${currentModeQuote.label || currentMode} to ${cheapest.label}. Save $${saving.toFixed(0)} per shipment via ${cheapest.bestCarrier}.`,
            currentRate: currentModeQuote.bestRate,
            suggestedRate: cheapest.bestRate,
            savingsAmount: saving,
            severity: saving > 200 ? 'high' : saving > 100 ? 'medium' : 'low',
          });
        }
      }
    }

    return {
      agentId: this.agentId,
      status: 'completed',
      summary: `Analyzed ${lanes.length} lanes across 4 modes. Fetched ${totalQuotesFetched} quotes. Found $${totalSavings.toFixed(0)} in mode arbitrage savings.`,
      findings,
      lanesChecked: lanes.length,
      quotesFetched: totalQuotesFetched,
      savingsFound: totalSavings,
      duration: 0,
    };
  }
}
