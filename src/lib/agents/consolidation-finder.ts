import { AgentRunner } from './types';
import { getUpcomingShipments } from '@/lib/db/shipments';
import { getLaneById } from '@/lib/db/lanes';
import { fetchFreightQuote } from '@/lib/api/warp-client';
import type { AgentRunResult, AgentFinding, Shipment } from '@/types';

export class ConsolidationFinder extends AgentRunner {
  agentId = 'consolidation_finder' as const;

  async run(): Promise<AgentRunResult> {
    const upcoming = getUpcomingShipments(7);
    const findings: AgentFinding[] = [];
    let totalQuotesFetched = 0;
    let totalSavings = 0;

    // Group shipments by lane_id + week
    const groups = new Map<string, Shipment[]>();
    for (const shipment of upcoming) {
      if (!shipment.lane_id) continue;
      const weekStart = getWeekStart(shipment.ship_date);
      const key = `${shipment.lane_id}_${weekStart}`;
      const group = groups.get(key) || [];
      group.push(shipment);
      groups.set(key, group);
    }

    // Evaluate each group for consolidation
    for (const [, shipments] of groups) {
      if (shipments.length < 2) continue;

      const laneId = shipments[0].lane_id!;
      const lane = getLaneById(laneId);
      if (!lane) continue;

      const totalPallets = shipments.reduce((sum, s) => sum + (s.pallet_count || 0), 0);
      const totalWeight = shipments.reduce((sum, s) => sum + (s.weight || 0), 0);
      const separateCost = shipments.reduce((sum, s) => sum + (s.booked_rate || 0), 0);

      // Only consider consolidation if we have enough volume
      if (totalPallets < 6 && totalWeight < 5000) continue;

      try {
        // Quote FTL for the combined load
        const vehicleType = totalPallets > 20 ? 'DRY_VAN_53' : 'STRAIGHT_TRUCK_26';
        const ftlResult = await fetchFreightQuote({
          pickZipcode: lane.origin_zip,
          pickZipcodeCity: lane.origin_city,
          dropZipcode: lane.dest_zip,
          dropZipcodeCity: lane.dest_city,
          shipmentType: 'FTL',
          vehicleType,
        });

        totalQuotesFetched += ftlResult.quotes.length;

        if (ftlResult.quotes.length > 0 && separateCost > 0) {
          const ftlRate = ftlResult.quotes[0].rate;
          const saving = separateCost - ftlRate;

          if (saving > 50) {
            totalSavings += saving;
            findings.push({
              type: 'consolidation',
              lane: `${lane.origin_city} to ${lane.dest_city}`,
              description: `Combine ${shipments.length} separate LTL shipments (${totalPallets} pallets) into 1 FTL. Save $${saving.toFixed(0)} this week.`,
              currentRate: separateCost,
              suggestedRate: ftlRate,
              savingsAmount: saving,
              severity: saving > 500 ? 'high' : saving > 200 ? 'medium' : 'low',
            });
          }
        }
      } catch (error) {
        console.error(`[consolidation_finder] Error on lane ${laneId}:`, error);
      }
    }

    return {
      agentId: this.agentId,
      status: 'completed',
      summary: `Analyzed ${upcoming.length} upcoming shipments across ${groups.size} lane-weeks. Found ${findings.length} consolidation opportunities saving $${totalSavings.toFixed(0)}.`,
      findings,
      lanesChecked: groups.size,
      quotesFetched: totalQuotesFetched,
      savingsFound: totalSavings,
      duration: 0,
    };
  }
}

function getWeekStart(dateStr: string): string {
  const date = new Date(dateStr);
  const day = date.getDay();
  const diff = date.getDate() - day;
  const weekStart = new Date(date.setDate(diff));
  return weekStart.toISOString().split('T')[0];
}
