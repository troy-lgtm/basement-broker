'use client';

import { create } from 'zustand';
import type { AgentId, AgentStatus, ActivityItem, SavingsSummary } from '@/types';

interface FreightStore {
  // Navigation
  activePage: 'dashboard' | 'lanes' | 'agents' | 'emails' | 'settings' | 'shipments' | 'carriers' | 'money';
  setActivePage: (page: FreightStore['activePage']) => void;

  // Agent statuses
  agentStatuses: Partial<Record<AgentId, AgentStatus>>;
  setAgentStatus: (id: AgentId, status: AgentStatus) => void;

  // Activity feed
  activityFeed: ActivityItem[];
  addActivity: (item: ActivityItem) => void;
  setActivityFeed: (items: ActivityItem[]) => void;

  // Savings
  savingsSummary: SavingsSummary | null;
  setSavingsSummary: (summary: SavingsSummary) => void;

  // UI state
  selectedLaneId: number | null;
  setSelectedLaneId: (id: number | null) => void;
}

export const useFreightStore = create<FreightStore>((set) => ({
  activePage: 'dashboard',
  setActivePage: (page) => set({ activePage: page }),

  agentStatuses: {},
  setAgentStatus: (id, status) =>
    set((state) => ({
      agentStatuses: { ...state.agentStatuses, [id]: status },
    })),

  activityFeed: [],
  addActivity: (item) =>
    set((state) => ({
      activityFeed: [item, ...state.activityFeed].slice(0, 50),
    })),
  setActivityFeed: (items) => set({ activityFeed: items }),

  savingsSummary: null,
  setSavingsSummary: (summary) => set({ savingsSummary: summary }),

  selectedLaneId: null,
  setSelectedLaneId: (id) => set({ selectedLaneId: id }),
}));
