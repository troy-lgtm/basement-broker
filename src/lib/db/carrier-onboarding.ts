import { getDb } from './index';
import { randomBytes } from 'crypto';

export interface CarrierOnboardingProfile {
  id: number;
  carrier_name: string;
  contact_name: string | null;
  email: string;
  phone: string | null;
  equipment_types: string;
  mc_number: string | null;
  dot_number: string | null;
  insurance_provider: string | null;
  insurance_policy_number: string | null;
  insurance_expiry: string | null;
  onboarding_status: string;
  w9_on_file: number;
  insurance_on_file: number;
  authority_on_file: number;
  fmcsa_verified: number;
  fmcsa_operating_status: string | null;
  fmcsa_legal_name: string | null;
  fmcsa_verified_at: string | null;
}

export interface CarrierDocument {
  id: number;
  carrier_contact_id: number;
  document_type: string;
  filename: string;
  storage_path: string;
  uploaded_at: string;
}

export function generateOnboardingToken(carrierContactId: number): string {
  const db = getDb();
  const token = randomBytes(32).toString('hex');
  const expiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  db.prepare(
    `UPDATE carrier_contacts SET onboarding_token = ?, onboarding_token_expiry = ? WHERE id = ?`
  ).run(token, expiry, carrierContactId);
  return token;
}

export function validateOnboardingToken(token: string): CarrierOnboardingProfile | null {
  const db = getDb();
  const carrier = db.prepare(
    `SELECT id, carrier_name, contact_name, email, phone, equipment_types,
            mc_number, dot_number, insurance_provider, insurance_policy_number,
            insurance_expiry, onboarding_status, w9_on_file, insurance_on_file, authority_on_file,
            fmcsa_verified, fmcsa_operating_status, fmcsa_legal_name, fmcsa_verified_at
     FROM carrier_contacts
     WHERE onboarding_token = ? AND onboarding_token_expiry > datetime('now')`
  ).get(token) as CarrierOnboardingProfile | undefined;
  return carrier || null;
}

export function updateCarrierOnboarding(
  id: number,
  data: {
    carrier_name?: string;
    contact_name?: string;
    phone?: string;
    mc_number?: string;
    dot_number?: string;
    equipment_types?: string;
    insurance_provider?: string;
    insurance_policy_number?: string;
    insurance_expiry?: string;
    onboarding_status?: string;
  }
): void {
  const db = getDb();
  const allowed = [
    'carrier_name', 'contact_name', 'phone', 'mc_number', 'dot_number',
    'equipment_types', 'insurance_provider', 'insurance_policy_number',
    'insurance_expiry', 'onboarding_status',
  ];
  const fields = Object.keys(data).filter(k => allowed.includes(k) && data[k as keyof typeof data] !== undefined);
  if (fields.length === 0) return;
  const setClauses = fields.map(f => `${f} = ?`).join(', ');
  const vals = fields.map(f => data[f as keyof typeof data]);
  db.prepare(`UPDATE carrier_contacts SET ${setClauses}, updated_at = datetime('now') WHERE id = ?`).run(...vals, id);
}

export function addCarrierDocument(
  carrierContactId: number,
  documentType: string,
  filename: string,
  storagePath: string
): CarrierDocument {
  const db = getDb();
  const result = db.prepare(
    `INSERT INTO carrier_documents (carrier_contact_id, document_type, filename, storage_path)
     VALUES (?, ?, ?, ?)`
  ).run(carrierContactId, documentType, filename, storagePath);

  // Update document flags
  const flagMap: Record<string, string> = { w9: 'w9_on_file', insurance: 'insurance_on_file', authority: 'authority_on_file' };
  if (flagMap[documentType]) {
    db.prepare(`UPDATE carrier_contacts SET ${flagMap[documentType]} = 1, updated_at = datetime('now') WHERE id = ?`).run(carrierContactId);
  }

  return db.prepare('SELECT * FROM carrier_documents WHERE id = ?').get(result.lastInsertRowid) as CarrierDocument;
}

export function getCarrierDocuments(carrierContactId: number): CarrierDocument[] {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM carrier_documents WHERE carrier_contact_id = ? ORDER BY uploaded_at DESC'
  ).all(carrierContactId) as CarrierDocument[];
}

export function updateFMCSAStatus(
  carrierContactId: number,
  data: {
    fmcsa_verified: boolean;
    fmcsa_operating_status: string;
    fmcsa_legal_name: string;
  }
): void {
  const db = getDb();
  db.prepare(
    `UPDATE carrier_contacts SET
       fmcsa_verified = ?,
       fmcsa_operating_status = ?,
       fmcsa_legal_name = ?,
       fmcsa_verified_at = datetime('now'),
       updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    data.fmcsa_verified ? 1 : 0,
    data.fmcsa_operating_status,
    data.fmcsa_legal_name,
    carrierContactId
  );
}

export function deleteCarrierDocument(id: number): void {
  const db = getDb();
  const doc = db.prepare('SELECT * FROM carrier_documents WHERE id = ?').get(id) as CarrierDocument | undefined;
  if (!doc) return;

  db.prepare('DELETE FROM carrier_documents WHERE id = ?').run(id);

  // Check if any docs of same type remain, if not clear the flag
  const flagMap: Record<string, string> = { w9: 'w9_on_file', insurance: 'insurance_on_file', authority: 'authority_on_file' };
  if (flagMap[doc.document_type]) {
    const remaining = db.prepare(
      'SELECT COUNT(*) as count FROM carrier_documents WHERE carrier_contact_id = ? AND document_type = ?'
    ).get(doc.carrier_contact_id, doc.document_type) as { count: number };
    if (remaining.count === 0) {
      db.prepare(`UPDATE carrier_contacts SET ${flagMap[doc.document_type]} = 0, updated_at = datetime('now') WHERE id = ?`).run(doc.carrier_contact_id);
    }
  }
}
