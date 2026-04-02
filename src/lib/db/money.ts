import { getDb } from './index';
import type { RevenueSummary, ARAgingItem, CustomerProfit, MonthlyRevenue } from '@/types';

export function getRevenueSummary(): RevenueSummary {
  const db = getDb();

  const row = db.prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN status != 'cancelled' THEN shipper_rate ELSE 0 END), 0) as total_revenue,
      COALESCE(SUM(CASE WHEN status != 'cancelled' THEN carrier_rate ELSE 0 END), 0) as total_cost,
      COUNT(CASE WHEN status != 'cancelled' AND shipper_rate IS NOT NULL THEN 1 END) as loads_count,
      COALESCE(SUM(CASE WHEN status = 'invoiced' THEN shipper_rate ELSE 0 END), 0) as invoiced_revenue,
      COALESCE(SUM(CASE WHEN status = 'paid' THEN shipper_rate ELSE 0 END), 0) as paid_revenue,
      COALESCE(SUM(CASE WHEN status IN ('booked', 'dispatched', 'in_transit', 'delivered') THEN shipper_rate ELSE 0 END), 0) as outstanding_revenue
    FROM shipments
    WHERE shipper_rate IS NOT NULL
  `).get() as {
    total_revenue: number;
    total_cost: number;
    loads_count: number;
    invoiced_revenue: number;
    paid_revenue: number;
    outstanding_revenue: number;
  };

  const total_margin = row.total_revenue - row.total_cost;
  const margin_pct = row.total_revenue > 0 ? (total_margin / row.total_revenue) * 100 : 0;

  return {
    total_revenue: row.total_revenue,
    total_cost: row.total_cost,
    total_margin,
    margin_pct: Math.round(margin_pct * 10) / 10,
    loads_count: row.loads_count,
    invoiced_revenue: row.invoiced_revenue,
    paid_revenue: row.paid_revenue,
    outstanding_revenue: row.outstanding_revenue,
  };
}

export function getARAgingBuckets(): ARAgingItem[] {
  const db = getDb();

  const rows = db.prepare(`
    SELECT
      id as load_id,
      customer_name,
      customer_email,
      shipper_rate,
      CAST(julianday('now') - julianday(created_at) AS INTEGER) as days_outstanding,
      CASE
        WHEN CAST(julianday('now') - julianday(created_at) AS INTEGER) <= 7 THEN '0-7'
        WHEN CAST(julianday('now') - julianday(created_at) AS INTEGER) <= 15 THEN '8-15'
        WHEN CAST(julianday('now') - julianday(created_at) AS INTEGER) <= 30 THEN '16-30'
        ELSE '30+'
      END as bucket
    FROM shipments
    WHERE status = 'invoiced'
      AND shipper_rate IS NOT NULL
    ORDER BY days_outstanding DESC
  `).all() as ARAgingItem[];

  return rows;
}

export function getCustomerProfitability(): CustomerProfit[] {
  const db = getDb();

  const rows = db.prepare(`
    SELECT
      COALESCE(customer_name, customer_email, 'Unknown') as customer_name,
      customer_email,
      COUNT(*) as load_count,
      COALESCE(SUM(shipper_rate), 0) as total_revenue,
      COALESCE(SUM(carrier_rate), 0) as total_cost,
      COALESCE(SUM(shipper_rate), 0) - COALESCE(SUM(carrier_rate), 0) as total_margin,
      CASE
        WHEN COALESCE(SUM(shipper_rate), 0) > 0
        THEN ROUND((COALESCE(SUM(shipper_rate), 0) - COALESCE(SUM(carrier_rate), 0)) * 100.0 / COALESCE(SUM(shipper_rate), 0), 1)
        ELSE 0
      END as margin_pct
    FROM shipments
    WHERE status NOT IN ('cancelled', 'quote')
      AND shipper_rate IS NOT NULL
    GROUP BY COALESCE(customer_name, customer_email, 'Unknown')
    ORDER BY total_revenue DESC
  `).all() as CustomerProfit[];

  return rows;
}

export function getMonthlyRevenue(months: number = 6): MonthlyRevenue[] {
  const db = getDb();

  const rows = db.prepare(`
    SELECT
      strftime('%Y-%m', created_at) as month,
      COALESCE(SUM(shipper_rate), 0) as revenue,
      COALESCE(SUM(carrier_rate), 0) as cost,
      COALESCE(SUM(shipper_rate), 0) - COALESCE(SUM(carrier_rate), 0) as margin,
      COUNT(*) as load_count
    FROM shipments
    WHERE status NOT IN ('cancelled', 'quote')
      AND shipper_rate IS NOT NULL
      AND created_at >= date('now', ? || ' months')
    GROUP BY strftime('%Y-%m', created_at)
    ORDER BY month ASC
  `).all(`-${months}`) as MonthlyRevenue[];

  return rows;
}
