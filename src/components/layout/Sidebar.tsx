'use client';

import { LayoutDashboard, Route, Bot, Mail, Settings, Truck, Star, DollarSign } from 'lucide-react';
import { useFreightStore } from '@/store/useFreightStore';

const NAV_ITEMS = [
  { id: 'dashboard' as const, label: 'Dashboard', icon: LayoutDashboard },
  { id: 'emails' as const, label: 'Emails', icon: Mail },
  { id: 'shipments' as const, label: 'Loads', icon: Truck },
  { id: 'money' as const, label: 'Money', icon: DollarSign },
  { id: 'carriers' as const, label: 'Carriers', icon: Star },
  { id: 'lanes' as const, label: 'Lanes', icon: Route },
  { id: 'agents' as const, label: 'Agents', icon: Bot },
  { id: 'settings' as const, label: 'Settings', icon: Settings },
];

interface SidebarProps {
  onClose?: () => void;
}

export function Sidebar({ onClose }: SidebarProps) {
  const { activePage, setActivePage } = useFreightStore();

  return (
    <aside className="w-64 bg-surface border-r border-DEFAULT h-screen flex flex-col">
      <div className="p-6 border-b border-DEFAULT">
        <h1 className="text-xl font-semibold text-gray-900 tracking-tight">freight agent</h1>
        <p className="text-xs text-gray-400 mt-0.5">autonomous freight intelligence</p>
      </div>

      <nav className="flex-1 p-3">
        <ul className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activePage === item.id;
            const Icon = item.icon;
            return (
              <li key={item.id}>
                <button
                  onClick={() => { setActivePage(item.id); onClose?.(); }}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-card text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-gray-900 text-white'
                      : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  }`}
                >
                  <Icon size={20} strokeWidth={1.75} />
                  {item.label}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="p-4 border-t border-DEFAULT">
        <p className="text-xs text-gray-400">v0.1.0</p>
      </div>
    </aside>
  );
}
