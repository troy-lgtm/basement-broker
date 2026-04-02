'use client';

import { useEffect, useState } from 'react';
import { Card, CardHeader } from '@/components/shared/Card';
import { Badge } from '@/components/shared/Badge';
import { AgentStatusDot } from '@/components/agents/AgentStatusDot';
import {
  TrendingDown,
  Truck,
  ArrowLeftRight,
  Combine,
  FileText,
  Play,
  Clock,
} from 'lucide-react';
import type { AgentId, AgentFinding } from '@/types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const AGENT_ICONS: Record<string, any> = {
  TrendingDown,
  Truck,
  ArrowLeftRight,
  Combine,
  FileText,
};

interface AgentDetail {
  id: AgentId;
  name: string;
  description: string;
  detail: string;
  icon: string;
  color: string;
  category: string;
  schedule: string;
  lastRun: {
    id: string;
    status: string;
    startedAt: string;
    completedAt: string | null;
    summary: string | null;
    lanesChecked: number;
    quotesFetched: number;
    findingsCount: number;
  } | null;
}

export function AgentsPage() {
  const [agents, setAgents] = useState<AgentDetail[]>([]);
  const [runningAgents, setRunningAgents] = useState<Set<string>>(new Set());

  const fetchAgents = () => {
    fetch('/api/agents')
      .then((r) => r.json())
      .then(setAgents)
      .catch(console.error);
  };

  useEffect(() => {
    fetchAgents();
    const interval = setInterval(fetchAgents, 10000);
    return () => clearInterval(interval);
  }, []);

  const triggerAgent = async (agentId: string) => {
    setRunningAgents((prev) => new Set(prev).add(agentId));
    try {
      await fetch('/api/agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId }),
      });
      setTimeout(fetchAgents, 3000);
    } catch (error) {
      console.error('Failed to trigger agent:', error);
    } finally {
      setTimeout(() => {
        setRunningAgents((prev) => {
          const next = new Set(prev);
          next.delete(agentId);
          return next;
        });
      }, 10000);
    }
  };

  return (
    <div className="space-y-section max-w-5xl">
      <div>
        <h2 className="text-heading-2 text-gray-900">Agents</h2>
        <p className="text-sm text-gray-500 mt-1">
          Your fleet of autonomous freight agents. Each one specializes in finding savings.
        </p>
      </div>

      <div className="space-y-4">
        {agents.map((agent) => {
          const IconComponent = AGENT_ICONS[agent.icon] || TrendingDown;
          const isRunning = runningAgents.has(agent.id) || agent.lastRun?.status === 'running';
          const status = isRunning ? 'running' : agent.lastRun?.status === 'completed' ? 'completed' : agent.lastRun?.status === 'error' ? 'error' : 'idle';

          return (
            <Card key={agent.id}>
              <div className="flex items-start gap-6">
                {/* Big dramatic icon */}
                <div
                  className="w-20 h-20 rounded-card flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: `${agent.color}10` }}
                >
                  <IconComponent size={44} strokeWidth={1.5} />
                </div>

                <div className="flex-1">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <h3 className="text-heading-3 text-gray-900">{agent.name}</h3>
                      <AgentStatusDot
                        status={status as 'idle' | 'running' | 'completed' | 'error'}
                        color={agent.color}
                        size={10}
                      />
                      <Badge variant="neutral">{agent.category}</Badge>
                    </div>

                    <button
                      onClick={() => triggerAgent(agent.id)}
                      disabled={isRunning}
                      className="btn-primary flex items-center gap-2 disabled:opacity-40"
                    >
                      <Play size={14} />
                      {isRunning ? 'Running...' : 'Run now'}
                    </button>
                  </div>

                  <p className="text-sm text-gray-600 leading-relaxed mb-3">
                    {agent.detail}
                  </p>

                  <div className="flex items-center gap-4 text-xs text-gray-400">
                    <span className="flex items-center gap-1">
                      <Clock size={12} />
                      Schedule: {formatCron(agent.schedule)}
                    </span>
                    {agent.lastRun && (
                      <>
                        <span>Last run: {new Date(agent.lastRun.startedAt).toLocaleString()}</span>
                        <span>{agent.lastRun.lanesChecked} lanes checked</span>
                        <span>{agent.lastRun.quotesFetched} quotes fetched</span>
                      </>
                    )}
                  </div>

                  {agent.lastRun?.summary && (
                    <div className="mt-4 p-4 rounded-card bg-background">
                      <p className="text-xs font-medium text-gray-500 mb-1">Latest result</p>
                      <p className="text-sm text-gray-700">{agent.lastRun.summary}</p>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function formatCron(cron: string): string {
  const parts = cron.split(' ');
  if (parts.length !== 5) return cron;

  const [min, hour, , , dow] = parts;
  const timeStr = `${hour.padStart(2, '0')}:${min.padStart(2, '0')}`;

  if (dow === '*') return `Daily at ${timeStr}`;
  if (dow === '1') return `Mondays at ${timeStr}`;
  if (dow === '5') return `Fridays at ${timeStr}`;
  if (dow === '1-5') return `Weekdays at ${timeStr}`;
  return `${timeStr} (${cron})`;
}
