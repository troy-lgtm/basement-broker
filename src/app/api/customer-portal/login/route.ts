import { NextRequest, NextResponse } from 'next/server';
import { generatePortalToken } from '@/lib/db/customer-portal';
import { getDb } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email } = body;

    if (!email || typeof email !== 'string') {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 });
    }

    // Check if this email has any loads
    const db = getDb();
    const hasLoads = db.prepare(
      "SELECT COUNT(*) as count FROM shipments WHERE customer_email = ? AND status != 'quote'"
    ).get(email) as { count: number };

    if (hasLoads.count === 0) {
      return NextResponse.json({ error: 'No shipments found for this email' }, { status: 404 });
    }

    const token = generatePortalToken(email);
    const link = `/customer/portal/${token}`;

    return NextResponse.json({ token, link });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to generate portal access: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
