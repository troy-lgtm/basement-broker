import { NextRequest, NextResponse } from 'next/server';
import { getShipmentById, updateShipment, updateShipmentStatus, addShipmentEvent } from '@/lib/db/shipments';
import type { LoadStatus } from '@/types';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const load = getShipmentById(parseInt(id));
    if (!load) {
      return NextResponse.json({ error: 'Load not found' }, { status: 404 });
    }
    return NextResponse.json(load);
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to fetch load: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}

export async function PATCH(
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

    if (body.status && body.status !== load.status) {
      updateShipmentStatus(loadId, body.status as LoadStatus, body);

      addShipmentEvent({
        shipment_id: loadId,
        event_type: 'note',
        event_data: { status_change: `${load.status} -> ${body.status}`, note: body.note },
        source: 'manual',
      });
    } else {
      updateShipment(loadId, body);
    }

    const updated = getShipmentById(loadId);
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to update load: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
