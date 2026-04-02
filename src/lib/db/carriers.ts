import { getDb } from './index';
import type { CarrierStat } from '@/types';

export function getCarrierStats(carrierName?: string): CarrierStat[] {
  const db = getDb();
  if (carrierName) {
    return db.prepare(
      'SELECT * FROM carrier_stats WHERE carrier_name = ? ORDER BY total_loads DESC'
    ).all(carrierName) as CarrierStat[];
  }
  return db.prepare(
    'SELECT * FROM carrier_stats ORDER BY total_loads DESC'
  ).all() as CarrierStat[];
}

export function getAllCarrierNames(): string[] {
  const db = getDb();
  const rows = db.prepare(
    'SELECT DISTINCT carrier_name FROM carrier_stats ORDER BY carrier_name ASC'
  ).all() as { carrier_name: string }[];
  return rows.map((r) => r.carrier_name);
}

// Upsert-based: increments counters rather than overwrites
export function recordCarrierLoad(opts: {
  carrierName: string;
  originZip?: string | null;
  destZip?: string | null;
  onTime: boolean;
  hadDamage?: boolean;
  hadInvoiceDispute?: boolean;
  loadDate?: string;
}): void {
  const db = getDb();
  const { carrierName, originZip = null, destZip = null } = opts;

  db.prepare(`
    INSERT INTO carrier_stats (carrier_name, origin_zip, dest_zip)
    VALUES (?, ?, ?)
    ON CONFLICT(carrier_name, origin_zip, dest_zip) DO NOTHING
  `).run(carrierName, originZip, destZip);

  db.prepare(`
    UPDATE carrier_stats SET
      total_loads = total_loads + 1,
      on_time_count = on_time_count + ?,
      late_count = late_count + ?,
      damage_count = damage_count + ?,
      invoice_dispute_count = invoice_dispute_count + ?,
      last_load_date = COALESCE(?, last_load_date),
      updated_at = datetime('now')
    WHERE carrier_name = ? AND origin_zip IS ? AND dest_zip IS ?
  `).run(
    opts.onTime ? 1 : 0,
    opts.onTime ? 0 : 1,
    opts.hadDamage ? 1 : 0,
    opts.hadInvoiceDispute ? 1 : 0,
    opts.loadDate || new Date().toISOString().split('T')[0],
    carrierName, originZip, destZip
  );
}

export function recordCarrierQuote(opts: {
  carrierName: string;
  originZip?: string | null;
  destZip?: string | null;
  accepted: boolean;
}): void {
  const db = getDb();
  const { carrierName, originZip = null, destZip = null } = opts;

  db.prepare(`
    INSERT INTO carrier_stats (carrier_name, origin_zip, dest_zip)
    VALUES (?, ?, ?)
    ON CONFLICT(carrier_name, origin_zip, dest_zip) DO NOTHING
  `).run(carrierName, originZip, destZip);

  db.prepare(`
    UPDATE carrier_stats SET
      total_quotes_requested = total_quotes_requested + 1,
      total_quotes_accepted = total_quotes_accepted + ?,
      updated_at = datetime('now')
    WHERE carrier_name = ? AND origin_zip IS ? AND dest_zip IS ?
  `).run(opts.accepted ? 1 : 0, carrierName, originZip, destZip);
}

// Aggregate view: one row per carrier, summed across all lanes
export function getCarrierSummaries(): CarrierSummary[] {
  const db = getDb();
  return db.prepare(`
    SELECT
      carrier_name,
      SUM(total_loads) as total_loads,
      SUM(on_time_count) as on_time_count,
      SUM(late_count) as late_count,
      SUM(damage_count) as damage_count,
      SUM(invoice_dispute_count) as invoice_dispute_count,
      SUM(total_quotes_requested) as total_quotes_requested,
      SUM(total_quotes_accepted) as total_quotes_accepted,
      MAX(last_load_date) as last_load_date,
      MAX(updated_at) as updated_at
    FROM carrier_stats
    GROUP BY carrier_name
    ORDER BY total_loads DESC
  `).all() as CarrierSummary[];
}

export interface CarrierSummary {
  carrier_name: string;
  total_loads: number;
  on_time_count: number;
  late_count: number;
  damage_count: number;
  invoice_dispute_count: number;
  total_quotes_requested: number;
  total_quotes_accepted: number;
  last_load_date: string | null;
  updated_at: string;
  // Computed (added by API layer)
  on_time_rate?: number | null;
  acceptance_rate?: number | null;
  issue_rate?: number | null;
  score?: number;
}

export function computeCarrierScore(c: CarrierSummary): number {
  if (c.total_loads === 0) return 50; // neutral default

  const onTimeRate = c.on_time_count / c.total_loads;
  const damageRate = c.damage_count / c.total_loads;
  const disputeRate = c.invoice_dispute_count / c.total_loads;
  const acceptanceRate = c.total_quotes_requested > 0
    ? c.total_quotes_accepted / c.total_quotes_requested
    : 0.5;

  // Weighted: on-time is most important
  const score =
    onTimeRate * 50 +         // 50 pts for perfect on-time
    (1 - damageRate) * 20 +   // 20 pts for no damages
    (1 - disputeRate) * 15 +  // 15 pts for no invoice disputes
    acceptanceRate * 15;       // 15 pts for accepting quotes

  return Math.round(Math.min(100, Math.max(0, score * 100)));
}
