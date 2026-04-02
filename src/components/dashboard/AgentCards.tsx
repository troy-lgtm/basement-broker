'use client';

import { useEffect, useState } from 'react';
import { Card } from '@/components/shared/Card';
import { AgentStatusDot } from '@/components/agents/AgentStatusDot';
import {
  TrendingDown,
  Truck,
  ArrowLeftRight,
  Combine,
  FileText,
  Play,
} from 'lucide-react';
import type { AgentId } from '@/types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const AGENT_ICONS: Record<string, any> = {
  TrendingDown,
  Truck,
  ArrowLeftRight,
  Combine,
  FileText,
};

interface AgentData {
  id: AgentId;
  name: string;
  description: string;
  icon: string;
  color: string;
  category: string;
  schedule: string;
  lastRun: {
    status: string;
    startedAt: string;
    completedAt: string | null;
    summary: string | null;
    lanesChecked: number;
    quotesFetched: number;
    findingsCount: number;
  } | null;
}

export function AgentCards() {
  const [agents, setAgents] = useState<AgentData[]>([]);
  const [runningAgents, setRunningAgents] = useState<Set<string>>(new Set());

  const fetchAgents = () => {
    fetch('/api/agents')
      .then((r) => r.json())
      .then(setAgents)
      .catch(console.error);
  };

  useEffect(() => {
    fetchAgents();
    const interval = setInterval(fetchAgents, 15000);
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
      // Refresh after a delay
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
      }, 5000);
    }
  };

  return (
    <div>
      <h3 className="text-heading-3 text-gray-900 mb-4">Agents</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {agents.map((agent) => {
          const IconComponent = AGENT_ICONS[agent.icon] || TrendingDown;
          const isRunning = runningAgents.has(agent.id) || agent.lastRun?.status === 'running';
          const status = isRunning ? 'running' : agent.lastRun?.status === 'completed' ? 'completed' : agent.lastRun?.status === 'error' ? 'error' : 'idle';

          return (
            <Card key={agent.id} className="hover:shadow-sm transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div
                    className="w-12 h-12 rounded-card flex items-center justify-center"
                    style={{ backgroundColor: `${agent.color}10` }}
                  >
                    <IconComponent size={28} strokeWidth={1.75} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-base font-semibold text-gray-900">{agent.name}</h4>
                      <AgentStatusDot
                        status={status as 'idle' | 'running' | 'completed' | 'error'}
                        color={agent.color}
                      />
                    </div>
                    <p className="text-xs text-gray-400 mt-0.5">{agent.category}</p>
                  </div>
                </div>

                <button
                  onClick={() => triggerAgent(agent.id)}
                  disabled={isRunning}
                  className="p-2 rounded-card hover:bg-gray-50 transition-colors disabled:opacity-40"
                  title="Run now"
                >
                  <Play size={16} className="text-gray-500" />
                </button>
              </div>

              <p className="text-sm text-gray-500 mb-4 leading-relaxed">
                {agent.description}
              </p>

              {agent.lastRun && (
                <div className="pt-3 border-t border-DEFAULT">
                  <div className="flex items-center justify-between text-xs text-gray-400">
                    <span>
                      Last run: {new Date(agent.lastRun.startedAt).toLocaleString()}
                    </span>
                    {agent.lastRun.findingsCount > 0 && (
                      <span className="text-savings font-medium">
                        {agent.lastRun.findingsCount} findings
                      </span>
                    )}
                  </div>
                  {agent.lastRun.summary && (
                    <p className="text-xs text-gray-500 mt-2 line-clamp-2">
                      {agent.lastRun.summary}
                    </p>
                  )}
                </div>
              )}

              {!agent.lastRun && (
                <div className="pt-3 border-t border-DEFAULT">
                  <p className="text-xs text-gray-400">No runs yet</p>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
