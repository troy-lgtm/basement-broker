export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getCarrierContactById, updateCarrierContact, deleteCarrierContact } from '@/lib/db/carrier-contacts';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const contact = getCarrierContactById(parseInt(id));

    if (!contact) {
      return NextResponse.json({ error: 'Carrier contact not found' }, { status: 404 });
    }

    return NextResponse.json(contact);
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to fetch carrier contact: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const contactId = parseInt(id);

    const contact = getCarrierContactById(contactId);
    if (!contact) {
      return NextResponse.json({ error: 'Carrier contact not found' }, { status: 404 });
    }

    let body: Record<string, unknown> = {};
    try {
      body = await req.json();
    } catch {
      // Empty or non-JSON body — treat as no-op update
    }
    updateCarrierContact(contactId, body);

    return NextResponse.json({ message: 'Updated' });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to update carrier contact: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const contactId = parseInt(id);

    const contact = getCarrierContactById(contactId);
    if (!contact) {
      return NextResponse.json({ error: 'Carrier contact not found' }, { status: 404 });
    }

    deleteCarrierContact(contactId);

    return NextResponse.json({ message: 'Deleted' });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to delete carrier contact: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
