import { getDb } from '@/lib/db/index';
import { getSetting } from '@/lib/db/settings';
import type { EmailAttachment } from '@/types';
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';

export interface AttachmentMeta {
  partNumber: string;
  filename: string;
  contentType: string;
  size: number;
}

export async function storeAttachment(
  emailId: number,
  filename: string,
  contentType: string,
  data: Buffer
): Promise<number> {
  const basePath = getSetting('attachment_storage_path') || './data/attachments';
  const dir = join(basePath, String(emailId));
  mkdirSync(dir, { recursive: true });

  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  const filePath = join(dir, safeName);
  writeFileSync(filePath, data);

  const db = getDb();
  const result = db.prepare(
    `INSERT INTO email_attachments (email_id, filename, content_type, size_bytes, storage_path)
     VALUES (?, ?, ?, ?, ?)`
  ).run(emailId, filename, contentType, data.length, filePath);

  // Update has_attachments flag
  db.prepare('UPDATE email_messages SET has_attachments = 1 WHERE id = ?').run(emailId);

  return Number(result.lastInsertRowid);
}

export function getAttachmentsForEmail(emailId: number): EmailAttachment[] {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM email_attachments WHERE email_id = ? ORDER BY created_at ASC'
  ).all(emailId) as EmailAttachment[];
}

export function getAttachmentById(id: number): EmailAttachment | undefined {
  const db = getDb();
  return db.prepare('SELECT * FROM email_attachments WHERE id = ?').get(id) as EmailAttachment | undefined;
}
