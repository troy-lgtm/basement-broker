import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { readFileSync } from 'fs';
import type { LoadDocument } from '@/types';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const docId = parseInt(id);

    const db = getDb();
    const doc = db.prepare('SELECT * FROM load_documents WHERE id = ?').get(docId) as LoadDocument | undefined;
    if (!doc) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    let data: Buffer;
    try {
      data = readFileSync(doc.storage_path);
    } catch {
      return NextResponse.json(
        { error: 'Document file not found on disk' },
        { status: 404 }
      );
    }

    // Determine content type from filename
    const contentType = doc.filename.endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream';

    return new NextResponse(data as unknown as BodyInit, {
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${doc.filename}"`,
        'Content-Length': String(data.length),
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to download document: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
