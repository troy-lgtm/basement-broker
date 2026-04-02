import { NextRequest, NextResponse } from 'next/server';
import { lookupCarrierByDOT } from '@/lib/fmcsa';
import { getSetting } from '@/lib/db/settings';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ dot: string }> }
) {
  try {
    const { dot } = await params;
    const webKey = getSetting('fmcsa_web_key') || undefined;
    const carrier = await lookupCarrierByDOT(dot, webKey);

    if (!carrier) {
      return NextResponse.json({ error: 'Carrier not found in FMCSA database' }, { status: 404 });
    }

    return NextResponse.json(carrier);
  } catch (error) {
    return NextResponse.json(
      { error: `FMCSA lookup failed: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
