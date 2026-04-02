import { NextRequest, NextResponse } from 'next/server';
import { findShipmentByReference, getShipmentEvents } from '@/lib/db/shipments';
import { getSetting } from '@/lib/db/settings';
import type { SafeTrackingLoad } from '@/types';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ ref: string }> }
) {
  try {
    const { ref } = await params;

    if (!ref || ref.length < 3) {
      return NextResponse.json({ error: 'Invalid reference' }, { status: 400 });
    }

    const load = findShipmentByReference(ref);
    if (!load) {
      return NextResponse.json({ error: 'Shipment not found' }, { status: 404 });
    }

    // Strip sensitive fields — no rates, carrier email, blast info
    const safeLoad: SafeTrackingLoad = {
      id: load.id,
      status: load.status,
      pro_number: load.pro_number,
      bol_number: load.bol_number,
      load_number: load.load_number,
      customer_name: load.customer_name,
      carrier_name: load.carrier_name,
      equipment_type: load.equipment_type,
      commodity: load.commodity,
      pickup_address: load.pickup_address,
      delivery_address: load.delivery_address,
      scheduled_pickup: load.scheduled_pickup,
      scheduled_delivery: load.scheduled_delivery,
      actual_pickup: load.actual_pickup,
      actual_delivery: load.actual_delivery,
      exception_reason: load.exception_reason,
      created_at: load.created_at,
    };

    const events = getShipmentEvents(load.id);

    // Strip email source details from events for public view
    const safeEvents = events.map(e => ({
      id: e.id,
      event_type: e.event_type,
      event_data: e.event_data,
      source: e.source,
      created_at: e.created_at,
    }));

    // Include company branding
    const company = {
      name: getSetting('email_signature_company') || '',
      phone: getSetting('email_signature_phone') || '',
      logo_url: getSetting('email_signature_logo_url') || '',
    };

    return NextResponse.json({ load: safeLoad, events: safeEvents, company });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to fetch tracking data: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
