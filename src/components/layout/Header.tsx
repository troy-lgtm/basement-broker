'use client';

import { useFreightStore } from '@/store/useFreightStore';
import { AGENT_REGISTRY } from '@/lib/agents/registry';
import { AgentStatusDot } from '@/components/agents/AgentStatusDot';

const PAGE_TITLES: Record<string, string> = {
  dashboard: 'Dashboard',
  lanes: 'Lane portfolio',
  agents: 'Agents',
  settings: 'Settings',
};

export function Header() {
  const { activePage, agentStatuses } = useFreightStore();

  return (
    <header className="h-16 bg-surface border-b border-DEFAULT flex items-center justify-between px-8">
      <h2 className="text-heading-2 text-gray-900">{PAGE_TITLES[activePage]}</h2>

      <div className="flex items-center gap-4">
        {Object.values(AGENT_REGISTRY).map((agent) => (
          <div
            key={agent.id}
            className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-gray-50"
            title={agent.name}
          >
            <AgentStatusDot
              status={agentStatuses[agent.id] || 'idle'}
              color={agent.color}
              size={8}
            />
            <span className="text-xs font-medium text-gray-500 hidden lg:inline">
              {agent.name}
            </span>
          </div>
        ))}
      </div>
    </header>
  );
}
