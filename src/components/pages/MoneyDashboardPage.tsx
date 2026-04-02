'use client';

import { useEffect, useState, useCallback } from 'react';
import { DollarSign, TrendingUp, Clock, Package, ArrowUp, ArrowDown } from 'lucide-react';
import type { RevenueSummary, ARAgingItem, CustomerProfit, MonthlyRevenue } from '@/types';

function formatCurrency(amount: number | null): string {
  if (amount == null) return '$0.00';
  if (Math.abs(amount) >= 1000000) {
    return `$${(amount / 1000000).toFixed(1)}M`;
  }
  if (Math.abs(amount) >= 1000) {
    return `$${(amount / 1000).toFixed(1)}K`;
  }
  return `$${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatFullCurrency(amount: number): string {
  return `$${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function MoneyDashboardPage() {
  const [summary, setSummary] = useState<RevenueSummary | null>(null);
  const [aging, setAging] = useState<ARAgingItem[]>([]);
  const [customers, setCustomers] = useState<CustomerProfit[]>([]);
  const [monthly, setMonthly] = useState<MonthlyRevenue[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch('/api/money');
      const data = await res.json();
      setSummary(data.summary || null);
      setAging(data.aging || []);
      setCustomers(data.customers || []);
      setMonthly(data.monthly || []);
    } catch (err) {
      console.error('Failed to fetch money data:', err);
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-400 text-sm">Loading...</div>
    );
  }

  const agingBuckets = {
    '0-7': aging.filter(a => a.bucket === '0-7'),
    '8-15': aging.filter(a => a.bucket === '8-15'),
    '16-30': aging.filter(a => a.bucket === '16-30'),
    '30+': aging.filter(a => a.bucket === '30+'),
  };

  const maxMonthlyRevenue = Math.max(...monthly.map(m => m.revenue), 1);

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-semibold text-gray-900">Money</h2>
        <p className="text-sm text-gray-400 mt-0.5">Revenue, margin, and accounts receivable</p>
      </div>

      {/* Hero metrics */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <MetricCard
            label="Total revenue"
            value={formatCurrency(summary.total_revenue)}
            icon={<DollarSign size={18} />}
            color="#059669"
          />
          <MetricCard
            label="Total margin"
            value={`${formatCurrency(summary.total_margin)} (${summary.margin_pct}%)`}
            icon={<TrendingUp size={18} />}
            color={summary.total_margin >= 0 ? '#059669' : '#DC2626'}
          />
          <MetricCard
            label="Outstanding AR"
            value={formatCurrency(summary.invoiced_revenue)}
            subtitle={aging.length > 0 ? `${aging.length} invoiced load${aging.length !== 1 ? 's' : ''}` : undefined}
            icon={<Clock size={18} />}
            color="#D97706"
          />
          <MetricCard
            label="Loads with revenue"
            value={String(summary.loads_count)}
            subtitle={`${formatCurrency(summary.paid_revenue)} collected`}
            icon={<Package size={18} />}
            color="#2563EB"
          />
        </div>
      )}

      {/* Monthly revenue chart */}
      {monthly.length > 0 && (
        <div className="border border-gray-100 rounded-xl p-5 bg-white">
          <div className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-4">Monthly revenue</div>
          <div className="flex items-end gap-3 h-40">
            {monthly.map((m) => {
              const revHeight = (m.revenue / maxMonthlyRevenue) * 100;
              const marginHeight = m.revenue > 0 ? (m.margin / m.revenue) * revHeight : 0;
              const monthLabel = new Date(m.month + '-01').toLocaleDateString('en-US', { month: 'short' });
              return (
                <div key={m.month} className="flex-1 flex flex-col items-center gap-1">
                  <div className="text-xs text-gray-500 font-medium">{formatCurrency(m.revenue)}</div>
                  <div className="w-full relative rounded-t-md overflow-hidden" style={{ height: `${revHeight}%`, minHeight: '4px', backgroundColor: '#E5E7EB' }}>
                    <div
                      className="absolute bottom-0 left-0 right-0 rounded-t-md"
                      style={{ height: `${marginHeight}%`, backgroundColor: '#059669' }}
                    />
                  </div>
                  <div className="text-xs text-gray-400">{monthLabel}</div>
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-4 mt-3 text-xs text-gray-400">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: '#E5E7EB' }} />
              Revenue
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: '#059669' }} />
              Margin
            </div>
          </div>
        </div>
      )}

      {/* Two-column grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Customer profitability */}
        <div className="border border-gray-100 rounded-xl p-5 bg-white">
          <div className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-4">Customer profitability</div>
          {customers.length === 0 ? (
            <div className="text-sm text-gray-400 italic">No customer data yet</div>
          ) : (
            <div className="overflow-auto max-h-80">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-gray-400 border-b border-gray-100">
                    <th className="text-left pb-2 font-medium">Customer</th>
                    <th className="text-right pb-2 font-medium">Loads</th>
                    <th className="text-right pb-2 font-medium">Revenue</th>
                    <th className="text-right pb-2 font-medium">Margin</th>
                    <th className="text-right pb-2 font-medium">Margin %</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((c, i) => (
                    <tr key={i} className="border-b border-gray-50 last:border-0">
                      <td className="py-2 font-medium text-gray-900 truncate max-w-[160px]">{c.customer_name}</td>
                      <td className="py-2 text-right text-gray-500">{c.load_count}</td>
                      <td className="py-2 text-right text-gray-900">{formatFullCurrency(c.total_revenue)}</td>
                      <td className="py-2 text-right text-gray-900">{formatFullCurrency(c.total_margin)}</td>
                      <td className={`py-2 text-right font-medium ${
                        c.margin_pct >= 15 ? 'text-green-600' : c.margin_pct >= 5 ? 'text-amber-600' : 'text-red-600'
                      }`}>
                        {c.margin_pct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* AR aging */}
        <div className="border border-gray-100 rounded-xl p-5 bg-white">
          <div className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-4">Accounts receivable aging</div>
          {aging.length === 0 ? (
            <div className="text-sm text-gray-400 italic">No outstanding invoices</div>
          ) : (
            <div className="space-y-4 overflow-auto max-h-80">
              {(['0-7', '8-15', '16-30', '30+'] as const).map((bucket) => {
                const items = agingBuckets[bucket];
                if (items.length === 0) return null;
                const bucketTotal = items.reduce((sum, i) => sum + (i.shipper_rate || 0), 0);
                const bucketLabels: Record<string, string> = {
                  '0-7': 'Current (0-7 days)',
                  '8-15': '8-15 days',
                  '16-30': '16-30 days',
                  '30+': '30+ days',
                };
                const isOverdue = bucket === '30+';
                return (
                  <div key={bucket}>
                    <div className={`flex items-center justify-between text-xs font-medium mb-2 ${isOverdue ? 'text-red-600' : 'text-gray-500'}`}>
                      <span>{bucketLabels[bucket]}</span>
                      <span>{formatFullCurrency(bucketTotal)}</span>
                    </div>
                    {items.map((item) => (
                      <div
                        key={item.load_id}
                        className={`flex items-center justify-between py-1.5 px-2 rounded text-sm ${isOverdue ? 'bg-red-50' : 'bg-gray-50'} mb-1`}
                      >
                        <div className="flex-1 min-w-0">
                          <span className="font-medium text-gray-900">#{item.load_id}</span>
                          {item.customer_name && (
                            <span className="text-gray-400 ml-2 truncate">{item.customer_name}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0">
                          <span className="text-xs text-gray-400">{item.days_outstanding}d</span>
                          <span className={`font-medium ${isOverdue ? 'text-red-600' : 'text-gray-900'}`}>
                            {formatFullCurrency(item.shipper_rate)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// --- MetricCard ---

function MetricCard({
  label,
  value,
  subtitle,
  icon,
  color,
}: {
  label: string;
  value: string;
  subtitle?: string;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <div className="border border-gray-100 rounded-xl p-5 bg-white">
      <div className="flex items-center gap-3 mb-3">
        <div className="p-2 rounded-lg" style={{ backgroundColor: `${color}10`, color }}>
          {icon}
        </div>
        <div className="text-xs font-medium text-gray-400 uppercase tracking-wide">{label}</div>
      </div>
      <div className="text-2xl font-semibold text-gray-900">{value}</div>
      {subtitle && <div className="text-xs text-gray-400 mt-1">{subtitle}</div>}
    </div>
  );
}
