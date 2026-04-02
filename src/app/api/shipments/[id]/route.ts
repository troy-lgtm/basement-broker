import { NextRequest, NextResponse } from 'next/server';
import { getShipmentById, updateShipment, updateShipmentStatus, addShipmentEvent } from '@/lib/db/shipments';
import type { ShipmentStatus } from '@/types';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const shipment = getShipmentById(parseInt(id));
    if (!shipment) {
      return NextResponse.json({ error: 'Shipment not found' }, { status: 404 });
    }
    return NextResponse.json(shipment);
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to fetch shipment: ${(error as Error).message}` },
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
    const shipmentId = parseInt(id);
    const body = await req.json();

    const shipment = getShipmentById(shipmentId);
    if (!shipment) {
      return NextResponse.json({ error: 'Shipment not found' }, { status: 404 });
    }

    if (body.status && body.status !== shipment.status) {
      updateShipmentStatus(shipmentId, body.status as ShipmentStatus, body);

      addShipmentEvent({
        shipment_id: shipmentId,
        event_type: 'note',
        event_data: { status_change: `${shipment.status} → ${body.status}`, note: body.note },
        source: 'manual',
      });
    } else {
      updateShipment(shipmentId, body);
    }

    const updated = getShipmentById(shipmentId);
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to update shipment: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
