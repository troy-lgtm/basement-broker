'use client';

import { useEffect, useState } from 'react';
import { Card } from '@/components/shared/Card';
import { AGENT_REGISTRY } from '@/lib/agents/registry';
import type { SavingsSummary, AgentId } from '@/types';

export function SavingsHero() {
  const [summary, setSummary] = useState<SavingsSummary | null>(null);

  useEffect(() => {
    fetch('/api/savings')
      .then((r) => r.json())
      .then(setSummary)
      .catch(console.error);
  }, []);

  const totalSavings = summary?.thisMonth || 0;

  return (
    <Card padding="large" className="relative overflow-hidden">
      <div className="relative z-10">
        <p className="text-sm font-medium text-gray-500 mb-2">
          Savings identified this month
        </p>
        <p className="text-hero text-savings tracking-tight">
          ${totalSavings.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
        </p>
        <p className="text-sm text-gray-400 mt-2">
          found by your freight agents
        </p>

        {summary && Object.keys(summary.byAgent).length > 0 && (
          <div className="flex gap-6 mt-6 pt-6 border-t border-DEFAULT">
            {(Object.entries(summary.byAgent) as [AgentId, number][])
              .filter(([, amount]) => amount > 0)
              .sort(([, a], [, b]) => b - a)
              .map(([agentId, amount]) => (
                <div key={agentId} className="flex items-center gap-2">
                  <div
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: AGENT_REGISTRY[agentId]?.color || '#9CA3AF' }}
                  />
                  <div>
                    <p className="text-xs text-gray-400">{AGENT_REGISTRY[agentId]?.name}</p>
                    <p className="text-sm font-semibold text-gray-900">
                      ${amount.toLocaleString('en-US', { minimumFractionDigits: 0 })}
                    </p>
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>

      {/* Subtle savings background glow */}
      <div
        className="absolute top-0 right-0 w-64 h-64 rounded-full opacity-5"
        style={{ background: 'radial-gradient(circle, #059669, transparent)' }}
      />
    </Card>
  );
}
