import { NextRequest, NextResponse } from 'next/server';
import { getShipmentById } from '@/lib/db/shipments';
import { addLoadDocument, getLoadDocuments, deleteLoadDocument } from '@/lib/db/load-documents';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const loadId = parseInt(id);

    const load = getShipmentById(loadId);
    if (!load) {
      return NextResponse.json({ error: 'Load not found' }, { status: 404 });
    }

    const documents = getLoadDocuments(loadId);
    return NextResponse.json({ documents });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to fetch documents: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const loadId = parseInt(id);
    const body = await req.json();

    const load = getShipmentById(loadId);
    if (!load) {
      return NextResponse.json({ error: 'Load not found' }, { status: 404 });
    }

    const doc = addLoadDocument({
      load_id: loadId,
      document_type: body.document_type || 'other',
      filename: body.filename,
      storage_path: body.storage_path,
      source_email_id: body.source_email_id || null,
    });

    return NextResponse.json(doc, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to add document: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const body = await req.json();
    const { document_id } = body;

    if (!document_id) {
      return NextResponse.json({ error: 'document_id is required' }, { status: 400 });
    }

    deleteLoadDocument(document_id);
    return NextResponse.json({ message: 'Document deleted' });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to delete document: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
