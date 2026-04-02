import cron from 'node-cron';
import { AGENT_REGISTRY, ALL_AGENT_IDS } from '@/lib/agents/registry';
import { LtlRateWatcher } from '@/lib/agents/ltl-rate-watcher';
import { FtlRateWatcher } from '@/lib/agents/ftl-rate-watcher';
import { ModeOptimizer } from '@/lib/agents/mode-optimizer';
import { ConsolidationFinder } from '@/lib/agents/consolidation-finder';
import { WeeklyReporter } from '@/lib/agents/weekly-reporter';
import { EmailProcessor } from '@/lib/agents/email-processor';
import { ShipmentTracker } from '@/lib/agents/shipment-tracker';
import { CarrierBlastAgent } from '@/lib/agents/carrier-blast-agent';
import { FollowUpAgent } from '@/lib/agents/follow-up-agent';
import type { AgentRunner } from '@/lib/agents/types';
import type { AgentId } from '@/types';

const runners: Partial<Record<AgentId, AgentRunner>> = {
  ltl_rate_watcher: new LtlRateWatcher(),
  ftl_rate_watcher: new FtlRateWatcher(),
  mode_optimizer: new ModeOptimizer(),
  consolidation_finder: new ConsolidationFinder(),
  weekly_reporter: new WeeklyReporter(),
  email_processor: new EmailProcessor(),
  shipment_tracker: new ShipmentTracker(),
  carrier_blast: new CarrierBlastAgent(),
  follow_up_agent: new FollowUpAgent(),
};

const scheduledTasks: cron.ScheduledTask[] = [];

export function getRunner(agentId: AgentId): AgentRunner | undefined {
  return runners[agentId];
}

export function startScheduler(): void {
  if (process.env.CRON_ENABLED === 'false') {
    console.log('[scheduler] Cron disabled via CRON_ENABLED=false');
    return;
  }

  for (const agentId of ALL_AGENT_IDS) {
    const def = AGENT_REGISTRY[agentId];
    const runner = runners[agentId];
    if (!runner) continue;

    const task = cron.schedule(def.schedule, async () => {
      console.log(`[scheduler] Starting ${def.name}`);
      try {
        await runner.execute();
        console.log(`[scheduler] ${def.name} completed`);
      } catch (error) {
        console.error(`[scheduler] ${def.name} failed:`, error);
      }
    });

    scheduledTasks.push(task);
    console.log(`[scheduler] Scheduled ${def.name} (${def.schedule})`);
  }

  console.log(`[scheduler] ${scheduledTasks.length} agents scheduled`);
}

export function stopScheduler(): void {
  for (const task of scheduledTasks) {
    task.stop();
  }
  scheduledTasks.length = 0;
  console.log('[scheduler] All agents stopped');
}
