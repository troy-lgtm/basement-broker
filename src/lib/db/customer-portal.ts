import { getDb } from './index';
import { randomBytes } from 'crypto';
import type { Load, LoadEvent } from '@/types';

export interface CustomerProfile {
  email_address: string;
  name: string | null;
  company: string | null;
}

export interface CustomerDashboardStats {
  total_loads: number;
  active_loads: number;
  delivered_loads: number;
  total_spent: number;
}

export function generatePortalToken(email: string): string {
  const db = getDb();
  const token = randomBytes(32).toString('hex');
  const expiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  // Upsert customer_preferences row
  const existing = db.prepare('SELECT id FROM customer_preferences WHERE email_address = ?').get(email);
  if (existing) {
    db.prepare(
      `UPDATE customer_preferences SET portal_token = ?, portal_token_expiry = ?, portal_enabled = 1 WHERE email_address = ?`
    ).run(token, expiry, email);
  } else {
    db.prepare(
      `INSERT INTO customer_preferences (email_address, portal_token, portal_token_expiry, portal_enabled) VALUES (?, ?, ?, 1)`
    ).run(email, token, expiry);
  }

  return token;
}

export function validatePortalToken(token: string): CustomerProfile | null {
  const db = getDb();
  const row = db.prepare(
    `SELECT email_address, name, company FROM customer_preferences
     WHERE portal_token = ? AND portal_token_expiry > datetime('now') AND portal_enabled = 1`
  ).get(token) as CustomerProfile | undefined;
  return row || null;
}

export function getCustomerDashboardStats(email: string): CustomerDashboardStats {
  const db = getDb();
  const row = db.prepare(`
    SELECT
      COUNT(*) as total_loads,
      COUNT(CASE WHEN status IN ('booked', 'dispatched', 'in_transit') THEN 1 END) as active_loads,
      COUNT(CASE WHEN status = 'delivered' OR status = 'invoiced' OR status = 'paid' THEN 1 END) as delivered_loads,
      COALESCE(SUM(CASE WHEN status != 'cancelled' THEN shipper_rate ELSE 0 END), 0) as total_spent
    FROM shipments
    WHERE customer_email = ? AND status != 'quote'
  `).get(email) as CustomerDashboardStats;
  return row;
}

export function getLoadsByCustomerEmail(
  email: string,
  opts: { status?: string; limit?: number; offset?: number } = {}
): Load[] {
  const db = getDb();
  const { status, limit = 100, offset = 0 } = opts;
  if (status) {
    return db.prepare(
      `SELECT * FROM shipments WHERE customer_email = ? AND status = ? ORDER BY created_at DESC LIMIT ? OFFSET ?`
    ).all(email, status, limit, offset) as Load[];
  }
  return db.prepare(
    `SELECT * FROM shipments WHERE customer_email = ? AND status != 'quote' ORDER BY created_at DESC LIMIT ? OFFSET ?`
  ).all(email, limit, offset) as Load[];
}

export function getLoadCountByCustomerEmail(email: string, status?: string): number {
  const db = getDb();
  if (status) {
    const row = db.prepare(
      'SELECT COUNT(*) as count FROM shipments WHERE customer_email = ? AND status = ?'
    ).get(email, status) as { count: number };
    return row.count;
  }
  const row = db.prepare(
    "SELECT COUNT(*) as count FROM shipments WHERE customer_email = ? AND status != 'quote'"
  ).get(email) as { count: number };
  return row.count;
}

// Strip sensitive fields from load for customer view
export function sanitizeLoadForCustomer(load: Load): Partial<Load> {
  return {
    id: load.id,
    status: load.status,
    pro_number: load.pro_number,
    bol_number: load.bol_number,
    load_number: load.load_number,
    customer_name: load.customer_name,
    customer_email: load.customer_email,
    shipper_company: load.shipper_company,
    carrier_name: load.carrier_name,
    equipment_type: load.equipment_type,
    commodity: load.commodity,
    pickup_address: load.pickup_address,
    delivery_address: load.delivery_address,
    scheduled_pickup: load.scheduled_pickup,
    scheduled_delivery: load.scheduled_delivery,
    actual_pickup: load.actual_pickup,
    actual_delivery: load.actual_delivery,
    exception_reason: load.exception_reason,
    shipper_rate: load.shipper_rate,
    created_at: load.created_at,
    // NOT included: carrier_rate, booked_rate, carrier_contact_email, carrier_mc_number, source_blast_id, special_instructions
  };
}
