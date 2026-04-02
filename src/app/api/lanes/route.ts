import { NextRequest, NextResponse } from 'next/server';
import { getLanes, createLane, deleteLane } from '@/lib/db/lanes';
import { getLatestQuotesForLane, getPreviousBestRate } from '@/lib/db/quotes';

export async function GET() {
  try {
    const lanes = getLanes(true);

    // Enrich with latest rate data
    const enriched = lanes.map((lane) => {
      const latestQuotes = getLatestQuotesForLane(lane.id);
      const previousBest = getPreviousBestRate(lane.id);
      const bestQuote = latestQuotes[0] || null;

      return {
        ...lane,
        latestRate: bestQuote?.rate || null,
        latestCarrier: bestQuote?.carrier_name || null,
        previousRate: previousBest?.rate || null,
        rateDelta: bestQuote && previousBest ? bestQuote.rate - previousBest.rate : null,
        quoteCount: latestQuotes.length,
      };
    });

    return NextResponse.json(enriched);
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { origin_zip, origin_city, dest_zip, dest_city, shipment_type, vehicle_type, default_items } = body;

    if (!origin_zip || !origin_city || !dest_zip || !dest_city) {
      return NextResponse.json({ error: 'Origin and destination required' }, { status: 400 });
    }

    const lane = createLane({
      origin_zip,
      origin_city,
      dest_zip,
      dest_city,
      shipment_type: shipment_type || 'LTL',
      vehicle_type,
      default_items: default_items ? JSON.stringify(default_items) : undefined,
    });

    return NextResponse.json(lane, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Lane id required' }, { status: 400 });
    }

    deleteLane(parseInt(id));
    return NextResponse.json({ success: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
