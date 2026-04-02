import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { generateOnboardingToken } from '@/lib/db/carrier-onboarding';

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const carrierId = parseInt(id);

    const db = getDb();
    const carrier = db.prepare('SELECT id, carrier_name, email FROM carrier_contacts WHERE id = ?').get(carrierId);
    if (!carrier) {
      return NextResponse.json({ error: 'Carrier not found' }, { status: 404 });
    }

    const token = generateOnboardingToken(carrierId);
    const link = `/carrier/onboarding/${token}`;

    return NextResponse.json({ token, link });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to generate invite: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
