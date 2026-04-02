import { NextRequest, NextResponse } from 'next/server';
import { getAllShipments, createShipment, getShipmentCount } from '@/lib/db/shipments';
import type { LoadStatus } from '@/types';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status') as LoadStatus | null;
    const limit = parseInt(searchParams.get('limit') || '100');
    const offset = parseInt(searchParams.get('offset') || '0');

    const loads = getAllShipments({ status: status || undefined, limit, offset });
    const total = getShipmentCount(status || undefined);

    return NextResponse.json({ loads, total, limit, offset });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to fetch loads: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const load = createShipment(body);
    return NextResponse.json(load, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to create load: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
