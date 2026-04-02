export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getAllCarrierContacts, insertCarrierContact } from '@/lib/db/carrier-contacts';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const activeParam = searchParams.get('active');
    const activeOnly = activeParam === null ? true : activeParam !== 'false';

    const contacts = getAllCarrierContacts(activeOnly);
    return NextResponse.json(contacts);
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to fetch carrier contacts: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { carrier_name, contact_name, email, phone, equipment_types, preferred_lanes, notes } = body;

    if (!carrier_name || !email) {
      return NextResponse.json(
        { error: 'carrier_name and email are required' },
        { status: 400 }
      );
    }

    if (!email.includes('@')) {
      return NextResponse.json(
        { error: 'email must be a valid email address' },
        { status: 400 }
      );
    }

    const id = insertCarrierContact({
      carrier_name,
      contact_name: contact_name ?? null,
      email,
      phone: phone ?? null,
      equipment_types: equipment_types ?? 'dry_van',
      preferred_lanes: preferred_lanes ?? null,
      notes: notes ?? null,
      is_active: 1,
    });

    return NextResponse.json({ id, message: 'Contact created' }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to create carrier contact: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
