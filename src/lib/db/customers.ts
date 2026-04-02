import { getDb } from './index';
import type { CustomerPreference } from '@/types';

export function getCustomerPreference(emailAddress: string): CustomerPreference | null {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM customer_preferences WHERE email_address = ?'
  ).get(emailAddress) as CustomerPreference | undefined ?? null;
}

export function upsertCustomerPreference(pref: {
  email_address: string;
  name?: string;
  company?: string;
  preferred_carrier?: string;
  preferred_service?: string;
  notes?: string;
}): void {
  const db = getDb();
  const existing = getCustomerPreference(pref.email_address);

  if (existing) {
    const updates: string[] = [];
    const values: unknown[] = [];

    if (pref.name !== undefined) { updates.push('name = ?'); values.push(pref.name); }
    if (pref.company !== undefined) { updates.push('company = ?'); values.push(pref.company); }
    if (pref.preferred_carrier !== undefined) { updates.push('preferred_carrier = ?'); values.push(pref.preferred_carrier); }
    if (pref.preferred_service !== undefined) { updates.push('preferred_service = ?'); values.push(pref.preferred_service); }
    if (pref.notes !== undefined) { updates.push('notes = ?'); values.push(pref.notes); }

    if (updates.length > 0) {
      values.push(pref.email_address);
      db.prepare(`UPDATE customer_preferences SET ${updates.join(', ')} WHERE email_address = ?`).run(...values);
    }
  } else {
    db.prepare(
      'INSERT INTO customer_preferences (email_address, name, company, preferred_carrier, preferred_service, notes) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      pref.email_address,
      pref.name ?? null,
      pref.company ?? null,
      pref.preferred_carrier ?? null,
      pref.preferred_service ?? null,
      pref.notes ?? null
    );
  }
}

export function updateCustomerInteraction(emailAddress: string, intent: string): void {
  const db = getDb();
  const existing = getCustomerPreference(emailAddress);

  if (existing) {
    db.prepare(
      "UPDATE customer_preferences SET interaction_count = interaction_count + 1, last_interaction = datetime('now') WHERE email_address = ?"
    ).run(emailAddress);
  } else {
    db.prepare(
      "INSERT INTO customer_preferences (email_address, interaction_count, last_interaction) VALUES (?, 1, datetime('now'))"
    ).run(emailAddress);
  }
}

export function recordCustomerChoice(emailAddress: string, chosenCarrier: string, chosenService: string): void {
  const db = getDb();
  db.prepare(
    "UPDATE customer_preferences SET preferred_carrier = ?, preferred_service = ?, last_interaction = datetime('now') WHERE email_address = ?"
  ).run(chosenCarrier, chosenService, emailAddress);
}

export function getAllCustomers(limit: number = 100): CustomerPreference[] {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM customer_preferences ORDER BY interaction_count DESC LIMIT ?'
  ).all(limit) as CustomerPreference[];
}
