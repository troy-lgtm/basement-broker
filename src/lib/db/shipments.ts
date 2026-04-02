import { getDb } from './index';
import type { Load, LoadStatus, LoadEvent, Shipment, ShipmentStatus, ShipmentEvent } from '@/types';

// --- Shipments ---

export function getUpcomingShipments(days = 7): Shipment[] {
  const db = getDb();
  return db.prepare(
    `SELECT * FROM shipments
     WHERE ship_date >= date('now') AND ship_date <= date('now', ?)
     AND status IN ('quote', 'booked')
     ORDER BY ship_date ASC`
  ).all(`+${days} days`) as Shipment[];
}

export function createShipment(shipment: {
  lane_id?: number | null;
  ship_date: string;
  pallet_count?: number;
  weight?: number;
  status?: ShipmentStatus;
  booked_rate?: number;
  carrier_name?: string;
  pro_number?: string;
  bol_number?: string;
  load_number?: string;
  customer_email?: string;
  customer_name?: string;
  carrier_contact_email?: string;
  pickup_address?: string;
  delivery_address?: string;
  scheduled_pickup?: string;
  scheduled_delivery?: string;
  shipper_rate?: number;
  carrier_rate?: number;
  shipper_company?: string;
  carrier_company?: string;
  carrier_mc_number?: string;
  source_blast_id?: number;
  equipment_type?: string;
  commodity?: string;
  special_instructions?: string;
}): Shipment {
  const db = getDb();
  const result = db.prepare(
    `INSERT INTO shipments (
      lane_id, ship_date, pallet_count, weight, status, booked_rate, carrier_name,
      pro_number, bol_number, load_number, customer_email, customer_name,
      carrier_contact_email, pickup_address, delivery_address,
      scheduled_pickup, scheduled_delivery,
      shipper_rate, carrier_rate, shipper_company, carrier_company,
      carrier_mc_number, source_blast_id, equipment_type, commodity, special_instructions
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    shipment.lane_id ?? null,
    shipment.ship_date,
    shipment.pallet_count ?? null,
    shipment.weight ?? null,
    shipment.status ?? 'quote',
    shipment.booked_rate ?? null,
    shipment.carrier_name ?? null,
    shipment.pro_number ?? null,
    shipment.bol_number ?? null,
    shipment.load_number ?? null,
    shipment.customer_email ?? null,
    shipment.customer_name ?? null,
    shipment.carrier_contact_email ?? null,
    shipment.pickup_address ?? null,
    shipment.delivery_address ?? null,
    shipment.scheduled_pickup ?? null,
    shipment.scheduled_delivery ?? null,
    shipment.shipper_rate ?? null,
    shipment.carrier_rate ?? null,
    shipment.shipper_company ?? null,
    shipment.carrier_company ?? null,
    shipment.carrier_mc_number ?? null,
    shipment.source_blast_id ?? null,
    shipment.equipment_type ?? null,
    shipment.commodity ?? null,
    shipment.special_instructions ?? null,
  );

  return db.prepare('SELECT * FROM shipments WHERE id = ?').get(result.lastInsertRowid) as Shipment;
}

export function getShipmentById(id: number): Shipment | undefined {
  const db = getDb();
  return db.prepare('SELECT * FROM shipments WHERE id = ?').get(id) as Shipment | undefined;
}

export function getAllShipments(opts: { status?: ShipmentStatus; limit?: number; offset?: number } = {}): Shipment[] {
  const db = getDb();
  const { status, limit = 100, offset = 0 } = opts;
  if (status) {
    return db.prepare(
      'SELECT * FROM shipments WHERE status = ? ORDER BY created_at DESC LIMIT ? OFFSET ?'
    ).all(status, limit, offset) as Shipment[];
  }
  return db.prepare(
    'SELECT * FROM shipments ORDER BY created_at DESC LIMIT ? OFFSET ?'
  ).all(limit, offset) as Shipment[];
}

export function getActiveShipments(): Shipment[] {
  const db = getDb();
  return db.prepare(
    "SELECT * FROM shipments WHERE status IN ('booked','dispatched','in_transit') ORDER BY scheduled_delivery ASC"
  ).all() as Shipment[];
}

export function getShipmentsByLane(laneId: number): Shipment[] {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM shipments WHERE lane_id = ? ORDER BY ship_date DESC'
  ).all(laneId) as Shipment[];
}

export function getShipmentsByDateRange(startDate: string, endDate: string): Shipment[] {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM shipments WHERE ship_date >= ? AND ship_date <= ? ORDER BY ship_date ASC'
  ).all(startDate, endDate) as Shipment[];
}

export function findShipmentByReference(ref: string): Shipment | undefined {
  const db = getDb();
  const like = `%${ref}%`;
  return db.prepare(
    `SELECT * FROM shipments
     WHERE pro_number = ? OR bol_number = ? OR load_number = ?
        OR pro_number LIKE ? OR bol_number LIKE ? OR load_number LIKE ?
     LIMIT 1`
  ).get(ref, ref, ref, like, like, like) as Shipment | undefined;
}

export function updateShipmentStatus(id: number, status: ShipmentStatus, extraFields?: Partial<Shipment>): void {
  const db = getDb();
  const fields: string[] = ['status = ?'];
  const vals: unknown[] = [status];

  if (status === 'in_transit' && !extraFields?.actual_pickup) {
    fields.push("actual_pickup = datetime('now')");
  }
  if (status === 'delivered' && !extraFields?.actual_delivery) {
    fields.push("actual_delivery = datetime('now')");
  }
  // 'dispatched' status: no auto-fields needed
  if (extraFields?.exception_reason) {
    fields.push('exception_reason = ?');
    vals.push(extraFields.exception_reason);
  }

  vals.push(id);
  db.prepare(`UPDATE shipments SET ${fields.join(', ')} WHERE id = ?`).run(...vals);
}

export function updateShipment(id: number, updates: Partial<Shipment>): void {
  const db = getDb();
  const allowed: (keyof Shipment)[] = [
    'status', 'carrier_name', 'booked_rate', 'pro_number', 'bol_number', 'load_number',
    'customer_email', 'customer_name', 'carrier_contact_email', 'pickup_address',
    'delivery_address', 'scheduled_pickup', 'scheduled_delivery', 'actual_pickup',
    'actual_delivery', 'exception_reason',
    'shipper_rate', 'carrier_rate', 'shipper_company', 'carrier_company',
    'carrier_mc_number', 'source_blast_id', 'equipment_type', 'commodity', 'special_instructions',
  ];
  const fields = Object.keys(updates).filter((k) => allowed.includes(k as keyof Shipment));
  if (fields.length === 0) return;

  const setClauses = fields.map((f) => `${f} = ?`).join(', ');
  const vals = fields.map((f) => updates[f as keyof Shipment]);
  db.prepare(`UPDATE shipments SET ${setClauses} WHERE id = ?`).run(...vals, id);
}

// Find shipments that are overdue (past scheduled delivery and not yet delivered)
export function getOverdueShipments(): Shipment[] {
  const db = getDb();
  return db.prepare(
    `SELECT * FROM shipments
     WHERE status IN ('booked', 'in_transit')
     AND scheduled_delivery IS NOT NULL
     AND scheduled_delivery < datetime('now')
     ORDER BY scheduled_delivery ASC`
  ).all() as Shipment[];
}

// Find shipments booked but no pickup confirmed 6+ hours after scheduled pickup
export function getMissingPickups(): Shipment[] {
  const db = getDb();
  return db.prepare(
    `SELECT * FROM shipments
     WHERE status = 'booked'
     AND scheduled_pickup IS NOT NULL
     AND scheduled_pickup < datetime('now', '-6 hours')
     AND actual_pickup IS NULL
     ORDER BY scheduled_pickup ASC`
  ).all() as Shipment[];
}

export function getShipmentCount(status?: ShipmentStatus): number {
  const db = getDb();
  if (status) {
    const row = db.prepare('SELECT COUNT(*) as count FROM shipments WHERE status = ?').get(status) as { count: number };
    return row.count;
  }
  const row = db.prepare('SELECT COUNT(*) as count FROM shipments').get() as { count: number };
  return row.count;
}

// --- Shipment Events ---

export function addShipmentEvent(event: {
  shipment_id: number;
  event_type: ShipmentEvent['event_type'];
  event_data?: object | string | null;
  source?: ShipmentEvent['source'];
  source_email_id?: number | null;
}): void {
  const db = getDb();
  db.prepare(
    `INSERT INTO shipment_events (shipment_id, event_type, event_data, source, source_email_id)
     VALUES (?, ?, ?, ?, ?)`
  ).run(
    event.shipment_id,
    event.event_type,
    event.event_data ? (typeof event.event_data === 'string' ? event.event_data : JSON.stringify(event.event_data)) : null,
    event.source ?? 'manual',
    event.source_email_id ?? null,
  );
}

export function getShipmentEvents(shipmentId: number): ShipmentEvent[] {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM shipment_events WHERE shipment_id = ? ORDER BY created_at ASC'
  ).all(shipmentId) as ShipmentEvent[];
}

// --- Monitoring Alerts ---

export function createAlert(alert: {
  type: import('@/types').MonitoringAlert['type'];
  entity_type?: import('@/types').MonitoringAlert['entity_type'];
  entity_id?: number | null;
  entity_name?: string | null;
  message: string;
  severity?: import('@/types').MonitoringAlert['severity'];
}): void {
  const db = getDb();
  // Deduplicate: don't create same type+entity alert if already open
  const existing = db.prepare(
    "SELECT id FROM monitoring_alerts WHERE type = ? AND entity_id IS ? AND status = 'open'"
  ).get(alert.type, alert.entity_id ?? null);
  if (existing) return;

  db.prepare(
    `INSERT INTO monitoring_alerts (type, entity_type, entity_id, entity_name, message, severity)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    alert.type,
    alert.entity_type ?? null,
    alert.entity_id ?? null,
    alert.entity_name ?? null,
    alert.message,
    alert.severity ?? 'medium',
  );
}

export function getOpenAlerts(): import('@/types').MonitoringAlert[] {
  const db = getDb();
  return db.prepare(
    "SELECT * FROM monitoring_alerts WHERE status = 'open' ORDER BY severity DESC, created_at DESC"
  ).all() as import('@/types').MonitoringAlert[];
}

export function acknowledgeAlert(id: number): void {
  const db = getDb();
  db.prepare("UPDATE monitoring_alerts SET status = 'acknowledged' WHERE id = ?").run(id);
}

export function resolveAlert(id: number): void {
  const db = getDb();
  db.prepare(
    "UPDATE monitoring_alerts SET status = 'resolved', resolved_at = datetime('now') WHERE id = ?"
  ).run(id);
}

export function resolveAlertsForEntity(type: string, entityId: number): void {
  const db = getDb();
  db.prepare(
    "UPDATE monitoring_alerts SET status = 'resolved', resolved_at = datetime('now') WHERE type = ? AND entity_id = ? AND status != 'resolved'"
  ).run(type, entityId);
}

// Load-centric aliases (forward-facing API)
export const createLoad = createShipment;
export const getLoadById = getShipmentById;
export const getAllLoads = getAllShipments;
export const getActiveLoads = getActiveShipments;
export const getLoadsByLane = getShipmentsByLane;
export const getLoadsByDateRange = getShipmentsByDateRange;
export const findLoadByReference = findShipmentByReference;
export const updateLoadStatus = updateShipmentStatus;
export const updateLoad = updateShipment;
export const getOverdueLoads = getOverdueShipments;
export const getMissingPickups_loads = getMissingPickups;
export const getLoadCount = getShipmentCount;
export const addLoadEvent = addShipmentEvent;
export const getLoadEvents = getShipmentEvents;
