import { getDb } from './index';

export interface CarrierBlast {
  id: number;
  email_id: number;
  origin_city: string | null;
  origin_zip: string | null;
  destination_city: string | null;
  destination_zip: string | null;
  equipment_type: string;
  weight_lbs: number | null;
  pickup_date: string | null;
  delivery_date: string | null;
  commodity: string | null;
  special_instructions: string | null;
  shipper_email: string | null;
  acknowledgment_sent: number;
  acknowledgment_sent_at: string | null;
  status: string;
  response_deadline: string | null;
  created_at: string;
  updated_at: string;
}

export interface BlastRecipient {
  id: number;
  blast_id: number;
  carrier_contact_id: number;
  blast_sent_at: string | null;
  responded_at: string | null;
  rate_quoted: number | null;
  available: number | null;
  response_notes: string | null;
  follow_up_sent_at: string | null;
  follow_up_count: number;
  // joined fields:
  carrier_name?: string;
  contact_name?: string | null;
  carrier_email?: string;
}

export interface QuoteFollowUp {
  id: number;
  blast_id: number;
  shipper_email: string;
  quote_amount: number | null;
  quote_sent_at: string;
  follow_up_count: number;
  last_follow_up_at: string | null;
  status: string;
  created_at: string;
}

export function createBlast(
  data: Omit<
    CarrierBlast,
    'id' | 'created_at' | 'updated_at' | 'acknowledgment_sent' | 'acknowledgment_sent_at' | 'status'
  >
): number {
  const db = getDb();
  const result = db.prepare(
    `INSERT INTO carrier_blasts
      (email_id, origin_city, origin_zip, destination_city, destination_zip,
       equipment_type, weight_lbs, pickup_date, delivery_date, commodity,
       special_instructions, shipper_email, response_deadline)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    data.email_id,
    data.origin_city ?? null,
    data.origin_zip ?? null,
    data.destination_city ?? null,
    data.destination_zip ?? null,
    data.equipment_type,
    data.weight_lbs ?? null,
    data.pickup_date ?? null,
    data.delivery_date ?? null,
    data.commodity ?? null,
    data.special_instructions ?? null,
    data.shipper_email ?? null,
    data.response_deadline ?? null
  );
  return Number(result.lastInsertRowid);
}

export function getBlastById(id: number): CarrierBlast | undefined {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM carrier_blasts WHERE id = ?'
  ).get(id) as CarrierBlast | undefined;
}

export function getBlastByEmailId(emailId: number): CarrierBlast | undefined {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM carrier_blasts WHERE email_id = ?'
  ).get(emailId) as CarrierBlast | undefined;
}

export function getAllBlasts(status?: string): CarrierBlast[] {
  const db = getDb();
  if (status) {
    return db.prepare(
      'SELECT * FROM carrier_blasts WHERE status = ? ORDER BY created_at DESC'
    ).all(status) as CarrierBlast[];
  }
  return db.prepare(
    'SELECT * FROM carrier_blasts ORDER BY created_at DESC'
  ).all() as CarrierBlast[];
}

export function updateBlastStatus(id: number, status: string): void {
  const db = getDb();
  db.prepare(
    "UPDATE carrier_blasts SET status = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(status, id);
}

export function markBlastAcknowledged(id: number): void {
  const db = getDb();
  db.prepare(
    `UPDATE carrier_blasts
     SET acknowledgment_sent = 1,
         acknowledgment_sent_at = datetime('now'),
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(id);
}

export function addBlastRecipient(blastId: number, carrierContactId: number): void {
  const db = getDb();
  db.prepare(
    'INSERT OR IGNORE INTO carrier_blast_recipients (blast_id, carrier_contact_id) VALUES (?, ?)'
  ).run(blastId, carrierContactId);
}

export function markRecipientSent(blastId: number, carrierContactId: number): void {
  const db = getDb();
  db.prepare(
    `UPDATE carrier_blast_recipients
     SET blast_sent_at = datetime('now')
     WHERE blast_id = ? AND carrier_contact_id = ?`
  ).run(blastId, carrierContactId);
}

export function recordCarrierResponse(
  blastId: number,
  carrierContactId: number,
  data: {
    rate_quoted?: number;
    available: boolean;
    response_notes?: string;
  }
): void {
  const db = getDb();
  db.prepare(
    `UPDATE carrier_blast_recipients
     SET responded_at = datetime('now'),
         rate_quoted = ?,
         available = ?,
         response_notes = ?
     WHERE blast_id = ? AND carrier_contact_id = ?`
  ).run(
    data.rate_quoted ?? null,
    data.available ? 1 : 0,
    data.response_notes ?? null,
    blastId,
    carrierContactId
  );
}

export function getBlastRecipients(blastId: number): BlastRecipient[] {
  const db = getDb();
  return db.prepare(
    `SELECT
       r.*,
       c.carrier_name,
       c.contact_name,
       c.email AS carrier_email
     FROM carrier_blast_recipients r
     JOIN carrier_contacts c ON c.id = r.carrier_contact_id
     WHERE r.blast_id = ?
     ORDER BY r.id ASC`
  ).all(blastId) as BlastRecipient[];
}

export function recordFollowUpSent(blastId: number, carrierContactId: number): void {
  const db = getDb();
  db.prepare(
    `UPDATE carrier_blast_recipients
     SET follow_up_sent_at = datetime('now'),
         follow_up_count = follow_up_count + 1
     WHERE blast_id = ? AND carrier_contact_id = ?`
  ).run(blastId, carrierContactId);
}

export function createQuoteFollowUp(
  data: Omit<QuoteFollowUp, 'id' | 'created_at' | 'follow_up_count' | 'last_follow_up_at' | 'status'>
): number {
  const db = getDb();
  const result = db.prepare(
    `INSERT INTO quote_follow_ups (blast_id, shipper_email, quote_amount, quote_sent_at)
     VALUES (?, ?, ?, ?)`
  ).run(
    data.blast_id,
    data.shipper_email,
    data.quote_amount ?? null,
    data.quote_sent_at
  );
  return Number(result.lastInsertRowid);
}

export function getPendingBlastFollowUps(
  deadlineHours: number
): Array<CarrierBlast & { pending_recipients: BlastRecipient[] }> {
  const db = getDb();
  const blasts = db.prepare(
    `SELECT * FROM carrier_blasts
     WHERE status = 'blasted'
       AND created_at <= datetime('now', ? || ' hours')
     ORDER BY created_at ASC`
  ).all(`-${deadlineHours}`) as CarrierBlast[];

  return blasts.map(blast => {
    const pending_recipients = db.prepare(
      `SELECT
         r.*,
         c.carrier_name,
         c.contact_name,
         c.email AS carrier_email
       FROM carrier_blast_recipients r
       JOIN carrier_contacts c ON c.id = r.carrier_contact_id
       WHERE r.blast_id = ?
         AND r.blast_sent_at IS NOT NULL
         AND r.responded_at IS NULL
       ORDER BY r.id ASC`
    ).all(blast.id) as BlastRecipient[];

    return { ...blast, pending_recipients };
  });
}

export function getPendingShipperFollowUps(followUpHours: number): QuoteFollowUp[] {
  const db = getDb();
  return db.prepare(
    `SELECT * FROM quote_follow_ups
     WHERE status = 'pending'
       AND quote_sent_at <= datetime('now', ? || ' hours')
     ORDER BY quote_sent_at ASC`
  ).all(`-${followUpHours}`) as QuoteFollowUp[];
}

export function updateQuoteFollowUp(
  id: number,
  updates: Partial<Pick<QuoteFollowUp, 'follow_up_count' | 'last_follow_up_at' | 'status'>>
): void {
  const db = getDb();
  const fields = Object.keys(updates) as Array<keyof typeof updates>;
  if (fields.length === 0) return;
  const setClauses = fields.map(f => `${f} = ?`).join(', ');
  const values = fields.map(f => updates[f] ?? null);
  db.prepare(
    `UPDATE quote_follow_ups SET ${setClauses} WHERE id = ?`
  ).run(...values, id);
}
