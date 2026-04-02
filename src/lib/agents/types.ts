import type { AgentId, AgentRunResult } from '@/types';

export interface AgentDefinition {
  id: AgentId;
  name: string;
  description: string;
  detail: string;
  icon: string;
  color: string;
  schedule: string;
  category: 'rate' | 'optimization' | 'reporting' | 'email' | 'monitoring';
}

export abstract class AgentRunner {
  abstract agentId: AgentId;

  async execute(): Promise<AgentRunResult> {
    const { createRun, completeRun, failRun } = await import('@/lib/db/runs');
    const { insertSavings } = await import('@/lib/db/savings');

    const startTime = Date.now();
    const runId = createRun(this.agentId);

    try {
      const result = await this.run();
      result.duration = Date.now() - startTime;

      completeRun(runId, result);

      // Persist savings findings
      const savingsFindings = result.findings.filter(
        (f) => f.savingsAmount && f.savingsAmount > 0
      );
      if (savingsFindings.length > 0) {
        insertSavings(runId, null, savingsFindings);
      }

      console.log(
        `[${this.agentId}] Completed in ${result.duration}ms. ` +
        `Lanes: ${result.lanesChecked}, Quotes: ${result.quotesFetched}, ` +
        `Savings: $${result.savingsFound.toFixed(0)}`
      );

      return result;
    } catch (error) {
      failRun(runId, error);
      throw error;
    }
  }

  abstract run(): Promise<AgentRunResult>;
}
