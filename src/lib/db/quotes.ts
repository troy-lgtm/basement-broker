import { getDb } from './index';
import type { Quote, NormalizedQuote } from '@/types';

export function insertQuotes(laneId: number, quotes: NormalizedQuote[]): void {
  const db = getDb();
  const stmt = db.prepare(
    `INSERT INTO quotes (lane_id, carrier_name, rate, fuel_surcharge, transit_days, service_level, shipment_type)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );

  const insertMany = db.transaction((items: NormalizedQuote[]) => {
    for (const q of items) {
      stmt.run(laneId, q.carrierName, q.rate, q.fuelSurcharge, q.transitDays, q.serviceLevel, q.shipmentType);
    }
  });

  insertMany(quotes);
}

export function getQuotesForLane(laneId: number, limit = 50): Quote[] {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM quotes WHERE lane_id = ? ORDER BY quoted_at DESC LIMIT ?'
  ).all(laneId, limit) as Quote[];
}

export function getLatestQuotesForLane(laneId: number): Quote[] {
  const db = getDb();
  // Get the most recent batch of quotes (same quoted_at timestamp)
  const latest = db.prepare(
    'SELECT quoted_at FROM quotes WHERE lane_id = ? ORDER BY quoted_at DESC LIMIT 1'
  ).get(laneId) as { quoted_at: string } | undefined;

  if (!latest) return [];

  return db.prepare(
    'SELECT * FROM quotes WHERE lane_id = ? AND quoted_at = ? ORDER BY rate ASC'
  ).all(laneId, latest.quoted_at) as Quote[];
}

export function getBestRateForLane(laneId: number, daysAgo = 1): Quote | undefined {
  const db = getDb();
  return db.prepare(
    `SELECT * FROM quotes WHERE lane_id = ? AND quoted_at >= datetime('now', ?)
     ORDER BY rate ASC LIMIT 1`
  ).get(laneId, `-${daysAgo} days`) as Quote | undefined;
}

export function getPreviousBestRate(laneId: number): Quote | undefined {
  const db = getDb();
  // Get the best rate from before today
  return db.prepare(
    `SELECT * FROM quotes WHERE lane_id = ? AND quoted_at < datetime('now', 'start of day')
     ORDER BY quoted_at DESC, rate ASC LIMIT 1`
  ).get(laneId) as Quote | undefined;
}

export function getQuoteHistory(laneId: number, days = 7): Quote[] {
  const db = getDb();
  return db.prepare(
    `SELECT * FROM quotes WHERE lane_id = ? AND quoted_at >= datetime('now', ?)
     ORDER BY quoted_at ASC`
  ).all(laneId, `-${days} days`) as Quote[];
}

export function getQuoteHistorySince(days: number): Quote[] {
  const db = getDb();
  return db.prepare(
    `SELECT * FROM quotes WHERE quoted_at >= datetime('now', ?)
     ORDER BY quoted_at DESC`
  ).all(`-${days} days`) as Quote[];
}
