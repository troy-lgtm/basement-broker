import { getDb } from './index';
import type { LoadDocument } from '@/types';

export function addLoadDocument(doc: {
  load_id: number;
  document_type: LoadDocument['document_type'];
  filename: string;
  storage_path: string;
  source_email_id?: number | null;
}): LoadDocument {
  const db = getDb();
  const result = db.prepare(
    `INSERT INTO load_documents (load_id, document_type, filename, storage_path, source_email_id)
     VALUES (?, ?, ?, ?, ?)`
  ).run(
    doc.load_id,
    doc.document_type,
    doc.filename,
    doc.storage_path,
    doc.source_email_id ?? null,
  );
  return db.prepare('SELECT * FROM load_documents WHERE id = ?').get(result.lastInsertRowid) as LoadDocument;
}

export function getLoadDocuments(loadId: number): LoadDocument[] {
  const db = getDb();
  return db.prepare(
    'SELECT * FROM load_documents WHERE load_id = ? ORDER BY uploaded_at DESC'
  ).all(loadId) as LoadDocument[];
}

export function deleteLoadDocument(id: number): void {
  const db = getDb();
  db.prepare('DELETE FROM load_documents WHERE id = ?').run(id);
}
