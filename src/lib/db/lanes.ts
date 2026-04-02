import { getDb } from './index';
import type { Lane } from '@/types';

export function getLanes(activeOnly = true): Lane[] {
  const db = getDb();
  const where = activeOnly ? 'WHERE active = 1' : '';
  return db.prepare(`SELECT * FROM lanes ${where} ORDER BY created_at DESC`).all() as Lane[];
}

export function getLaneById(id: number): Lane | undefined {
  const db = getDb();
  return db.prepare('SELECT * FROM lanes WHERE id = ?').get(id) as Lane | undefined;
}

export function createLane(lane: {
  origin_zip: string;
  origin_city: string;
  dest_zip: string;
  dest_city: string;
  shipment_type: string;
  vehicle_type?: string;
  default_items?: string;
}): Lane {
  const db = getDb();
  const result = db.prepare(
    `INSERT INTO lanes (origin_zip, origin_city, dest_zip, dest_city, shipment_type, vehicle_type, default_items)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    lane.origin_zip,
    lane.origin_city,
    lane.dest_zip,
    lane.dest_city,
    lane.shipment_type,
    lane.vehicle_type || null,
    lane.default_items || '[]'
  );

  return getLaneById(result.lastInsertRowid as number)!;
}

export function updateLane(id: number, updates: Partial<Lane>): Lane | undefined {
  const db = getDb();
  const fields: string[] = [];
  const values: unknown[] = [];

  if (updates.origin_zip !== undefined) { fields.push('origin_zip = ?'); values.push(updates.origin_zip); }
  if (updates.origin_city !== undefined) { fields.push('origin_city = ?'); values.push(updates.origin_city); }
  if (updates.dest_zip !== undefined) { fields.push('dest_zip = ?'); values.push(updates.dest_zip); }
  if (updates.dest_city !== undefined) { fields.push('dest_city = ?'); values.push(updates.dest_city); }
  if (updates.shipment_type !== undefined) { fields.push('shipment_type = ?'); values.push(updates.shipment_type); }
  if (updates.vehicle_type !== undefined) { fields.push('vehicle_type = ?'); values.push(updates.vehicle_type); }
  if (updates.default_items !== undefined) { fields.push('default_items = ?'); values.push(updates.default_items); }
  if (updates.active !== undefined) { fields.push('active = ?'); values.push(updates.active); }

  if (fields.length === 0) return getLaneById(id);

  values.push(id);
  db.prepare(`UPDATE lanes SET ${fields.join(', ')} WHERE id = ?`).run(...values);
  return getLaneById(id);
}

export function deleteLane(id: number): void {
  const db = getDb();
  db.prepare('UPDATE lanes SET active = 0 WHERE id = ?').run(id);
}

export function getActiveLanesByType(shipmentType?: string): Lane[] {
  const db = getDb();
  if (shipmentType) {
    return db.prepare('SELECT * FROM lanes WHERE active = 1 AND shipment_type = ?').all(shipmentType) as Lane[];
  }
  return db.prepare('SELECT * FROM lanes WHERE active = 1').all() as Lane[];
}
