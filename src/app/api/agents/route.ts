import { NextRequest, NextResponse } from 'next/server';
import { AGENT_REGISTRY, ALL_AGENT_IDS } from '@/lib/agents/registry';
import { getLatestRun } from '@/lib/db/runs';
import { getRunner } from '@/lib/cron/scheduler';
import type { AgentId } from '@/types';

export async function GET() {
  try {
    const agents = ALL_AGENT_IDS.map((id) => {
      const def = AGENT_REGISTRY[id];
      const lastRun = getLatestRun(id);

      let findings: unknown[] = [];
      if (lastRun?.findings) {
        try {
          findings = JSON.parse(lastRun.findings);
        } catch {
          // ignore
        }
      }

      return {
        ...def,
        lastRun: lastRun
          ? {
              id: lastRun.id,
              status: lastRun.status,
              startedAt: lastRun.started_at,
              completedAt: lastRun.completed_at,
              summary: lastRun.summary,
              lanesChecked: lastRun.lanes_checked,
              quotesFetched: lastRun.quotes_fetched,
              findingsCount: findings.length,
            }
          : null,
      };
    });

    return NextResponse.json(agents);
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { agentId } = body;

    if (!agentId || !ALL_AGENT_IDS.includes(agentId as AgentId)) {
      return NextResponse.json({ error: 'Valid agentId required' }, { status: 400 });
    }

    const runner = getRunner(agentId as AgentId);
    if (!runner) {
      return NextResponse.json({ error: `No runner for agent ${agentId}` }, { status: 400 });
    }

    // Run asynchronously so we return immediately
    runner.execute().catch((err) => {
      console.error(`[api] Agent ${agentId} failed:`, err);
    });

    return NextResponse.json({
      message: `${AGENT_REGISTRY[agentId as AgentId].name} started`,
      agentId,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
