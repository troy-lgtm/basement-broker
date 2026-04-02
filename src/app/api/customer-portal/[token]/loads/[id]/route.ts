import { NextRequest, NextResponse } from 'next/server';
import { validatePortalToken, sanitizeLoadForCustomer } from '@/lib/db/customer-portal';
import { getShipmentById, getShipmentEvents } from '@/lib/db/shipments';
import { getLoadDocuments } from '@/lib/db/load-documents';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string; id: string }> }
) {
  try {
    const { token, id } = await params;
    const customer = validatePortalToken(token);
    if (!customer) {
      return NextResponse.json({ error: 'Invalid or expired token' }, { status: 401 });
    }

    const loadId = parseInt(id);
    const load = getShipmentById(loadId);
    if (!load) {
      return NextResponse.json({ error: 'Load not found' }, { status: 404 });
    }

    // Verify customer owns this load
    if (load.customer_email !== customer.email_address) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    const events = getShipmentEvents(loadId);
    const documents = getLoadDocuments(loadId);

    return NextResponse.json({
      load: sanitizeLoadForCustomer(load),
      events: events.map(e => ({
        id: e.id,
        event_type: e.event_type,
        event_data: e.event_data,
        source: e.source,
        created_at: e.created_at,
      })),
      documents,
    });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to fetch load: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
