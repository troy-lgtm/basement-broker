import { getDb } from './index';

export interface CarrierContact {
  id: number;
  carrier_name: string;
  contact_name: string | null;
  email: string;
  phone: string | null;
  equipment_types: string; // comma-separated
  preferred_lanes: string | null; // JSON array or null = all lanes
  notes: string | null;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export function getAllCarrierContacts(activeOnly = true): CarrierContact[] {
  const db = getDb();
  if (activeOnly) {
    return db.prepare(
      'SELECT * FROM carrier_contacts WHERE is_active = 1 ORDER BY carrier_name ASC'
    ).all() as CarrierContact[];
  }
  return db.prepare(
    'SELECT * FROM carrier_contacts ORDER BY carrier_name ASC'
  ).all() as CarrierContact[];
}

export function getCarrierContactById(id: number): CarrierContact | undefined {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM carrier_contacts WHERE id = ?'
  ).get(id) as CarrierContact | undefined;
}

export function getCarrierContactByEmail(email: string): CarrierContact | undefined {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM carrier_contacts WHERE email = ?'
  ).get(email) as CarrierContact | undefined;
}

export function insertCarrierContact(
  contact: Omit<CarrierContact, 'id' | 'created_at' | 'updated_at'>
): number {
  const db = getDb();
  const result = db.prepare(
    `INSERT INTO carrier_contacts
      (carrier_name, contact_name, email, phone, equipment_types, preferred_lanes, notes, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    contact.carrier_name,
    contact.contact_name ?? null,
    contact.email,
    contact.phone ?? null,
    contact.equipment_types,
    contact.preferred_lanes ?? null,
    contact.notes ?? null,
    contact.is_active ?? 1
  );
  return Number(result.lastInsertRowid);
}

export function updateCarrierContact(
  id: number,
  updates: Partial<Omit<CarrierContact, 'id' | 'created_at' | 'updated_at'>>
): void {
  const db = getDb();
  const fields = Object.keys(updates) as Array<keyof typeof updates>;
  if (fields.length === 0) return;
  const setClauses = fields.map(f => `${f} = ?`).join(', ');
  const values = fields.map(f => updates[f] ?? null);
  db.prepare(
    `UPDATE carrier_contacts SET ${setClauses}, updated_at = datetime('now') WHERE id = ?`
  ).run(...values, id);
}

export function deleteCarrierContact(id: number): void {
  const db = getDb();
  db.prepare(
    "UPDATE carrier_contacts SET is_active = 0, updated_at = datetime('now') WHERE id = ?"
  ).run(id);
}

export function findMatchingCarriers(
  equipmentType: string,
  originZip?: string,
  destZip?: string
): CarrierContact[] {
  const db = getDb();
  const carriers = db.prepare(
    `SELECT * FROM carrier_contacts
     WHERE is_active = 1
       AND equipment_types LIKE ?`
  ).all(`%${equipmentType}%`) as CarrierContact[];

  // If no zip filtering needed, return all equipment-matching carriers
  if (!originZip && !destZip) {
    return carriers;
  }

  return carriers.filter(carrier => {
    // null preferred_lanes = matches all lanes
    if (carrier.preferred_lanes === null) return true;

    let lanes: Array<{ origin_prefix?: string; dest_prefix?: string }>;
    try {
      lanes = JSON.parse(carrier.preferred_lanes);
    } catch {
      return true; // malformed JSON treated as no restriction
    }

    if (!Array.isArray(lanes) || lanes.length === 0) return true;

    const originPrefix = originZip ? originZip.substring(0, 3) : null;
    const destPrefix = destZip ? destZip.substring(0, 3) : null;

    return lanes.some(lane => {
      const originMatch =
        !originPrefix ||
        !lane.origin_prefix ||
        lane.origin_prefix === originPrefix;
      const destMatch =
        !destPrefix ||
        !lane.dest_prefix ||
        lane.dest_prefix === destPrefix;
      return originMatch && destMatch;
    });
  });
}
