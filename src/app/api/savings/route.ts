import { NextResponse } from 'next/server';
import { getSavingsSummary } from '@/lib/db/savings';

export async function GET() {
  try {
    const summary = getSavingsSummary();
    return NextResponse.json(summary);
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
