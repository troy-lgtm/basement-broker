import { NextRequest, NextResponse } from 'next/server';
import { getShipmentById } from '@/lib/db/shipments';
import { addLoadDocument } from '@/lib/db/load-documents';
import { getAllSettings, getSetting, setSetting } from '@/lib/db/settings';
import { generateRateConfirmation } from '@/lib/pdf/rate-confirmation';
import { generateInvoice } from '@/lib/pdf/invoice';
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const loadId = parseInt(id);
    const body = await req.json();
    const { type } = body;

    if (!type || !['rate_con', 'invoice'].includes(type)) {
      return NextResponse.json(
        { error: 'type must be "rate_con" or "invoice"' },
        { status: 400 }
      );
    }

    const load = getShipmentById(loadId);
    if (!load) {
      return NextResponse.json({ error: 'Load not found' }, { status: 404 });
    }

    const settings = getAllSettings();
    let pdfBuffer: Buffer;
    let filename: string;
    let invoiceNumber: string | undefined;

    if (type === 'rate_con') {
      pdfBuffer = await generateRateConfirmation(load, settings);
      filename = `rate-confirmation-${loadId}-${Date.now()}.pdf`;
    } else {
      // Increment invoice number
      const currentSeq = parseInt(getSetting('invoice_number_sequence') || '1000');
      invoiceNumber = String(currentSeq);
      setSetting('invoice_number_sequence', String(currentSeq + 1));

      pdfBuffer = await generateInvoice(load, settings, invoiceNumber);
      filename = `invoice-INV-${invoiceNumber}-${Date.now()}.pdf`;
    }

    // Save to disk
    const dir = join('./data/load-documents', String(loadId));
    mkdirSync(dir, { recursive: true });
    const storagePath = join(dir, filename);
    writeFileSync(storagePath, pdfBuffer);

    // Create DB record
    const doc = addLoadDocument({
      load_id: loadId,
      document_type: type as 'rate_con' | 'invoice',
      filename,
      storage_path: storagePath,
    });

    return NextResponse.json({
      document: doc,
      download_url: `/api/documents/${doc.id}`,
      ...(invoiceNumber ? { invoice_number: `INV-${invoiceNumber}` } : {}),
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to generate document: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
