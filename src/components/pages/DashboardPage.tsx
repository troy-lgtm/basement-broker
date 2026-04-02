'use client';

import { SavingsHero } from '@/components/dashboard/SavingsHero';
import { AgentCards } from '@/components/dashboard/AgentCards';
import { ActivityFeed } from '@/components/dashboard/ActivityFeed';
import { LaneOverview } from '@/components/dashboard/LaneOverview';

export function DashboardPage() {
  return (
    <div className="space-y-section max-w-7xl">
      <SavingsHero />

      <AgentCards />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-section">
        <ActivityFeed />
        <LaneOverview />
      </div>
    </div>
  );
}
