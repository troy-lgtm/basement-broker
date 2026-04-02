import { NextRequest, NextResponse } from 'next/server';
import { getShipmentById, getShipmentEvents, addShipmentEvent } from '@/lib/db/shipments';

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

    const events = getShipmentEvents(loadId);
    return NextResponse.json({ events });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to fetch events: ${(error as Error).message}` },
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

    addShipmentEvent({
      shipment_id: loadId,
      event_type: body.event_type || 'note',
      event_data: body.event_data || body.note || null,
      source: 'manual',
    });

    const events = getShipmentEvents(loadId);
    return NextResponse.json({ events });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to add event: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
