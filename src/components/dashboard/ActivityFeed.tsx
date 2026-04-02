'use client';

import { useEffect, useState } from 'react';
import { Card, CardHeader } from '@/components/shared/Card';
import { Badge } from '@/components/shared/Badge';
import { AGENT_REGISTRY } from '@/lib/agents/registry';
import type { AgentId, AgentFinding } from '@/types';

interface RunWithFindings {
  id: string;
  agent_id: AgentId;
  started_at: string;
  status: string;
  summary: string;
  findings: AgentFinding[];
}

export function ActivityFeed() {
  const [activities, setActivities] = useState<RunWithFindings[]>([]);

  useEffect(() => {
    fetch('/api/agents')
      .then((r) => r.json())
      .then((agents: { id: AgentId; lastRun: { id: string; startedAt: string; status: string; summary: string; findingsCount: number } | null }[]) => {
        const runs: RunWithFindings[] = agents
          .filter((a) => a.lastRun)
          .map((a) => ({
            id: a.lastRun!.id,
            agent_id: a.id,
            started_at: a.lastRun!.startedAt,
            status: a.lastRun!.status,
            summary: a.lastRun!.summary || '',
            findings: [],
          }))
          .sort((a, b) => new Date(b.started_at).getTime() - new Date(a.started_at).getTime());
        setActivities(runs);
      })
      .catch(console.error);

    const interval = setInterval(() => {
      fetch('/api/agents')
        .then((r) => r.json())
        .then((agents: { id: AgentId; lastRun: { id: string; startedAt: string; status: string; summary: string } | null }[]) => {
          const runs = agents
            .filter((a) => a.lastRun)
            .map((a) => ({
              id: a.lastRun!.id,
              agent_id: a.id,
              started_at: a.lastRun!.startedAt,
              status: a.lastRun!.status,
              summary: a.lastRun!.summary || '',
              findings: [],
            }))
            .sort((a, b) => new Date(b.started_at).getTime() - new Date(a.started_at).getTime());
          setActivities(runs);
        })
        .catch(console.error);
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  return (
    <Card>
      <CardHeader title="Activity" subtitle="Recent agent activity" />

      {activities.length === 0 ? (
        <p className="text-sm text-gray-400 py-8 text-center">
          No agent activity yet. Run an agent to see results here.
        </p>
      ) : (
        <div className="space-y-3">
          {activities.map((activity) => {
            const agent = AGENT_REGISTRY[activity.agent_id];
            return (
              <div
                key={activity.id}
                className="flex items-start gap-3 p-3 rounded-card hover:bg-gray-50 transition-colors"
              >
                <div
                  className="w-2 h-2 rounded-full mt-2 flex-shrink-0"
                  style={{ backgroundColor: agent?.color || '#9CA3AF' }}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-medium text-gray-900">
                      {agent?.name || activity.agent_id}
                    </span>
                    <Badge
                      variant={
                        activity.status === 'completed'
                          ? 'savings'
                          : activity.status === 'error'
                          ? 'danger'
                          : 'neutral'
                      }
                    >
                      {activity.status}
                    </Badge>
                  </div>
                  {activity.summary && (
                    <p className="text-xs text-gray-500 line-clamp-2">{activity.summary}</p>
                  )}
                </div>
                <span className="text-xs text-gray-400 flex-shrink-0">
                  {formatTimeAgo(activity.started_at)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

function formatTimeAgo(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);

  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}
