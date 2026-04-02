import { NextResponse } from 'next/server';
import { getCarrierSummaries, computeCarrierScore } from '@/lib/db/carriers';

export async function GET() {
  try {
    const carriers = getCarrierSummaries().map((c) => ({
      ...c,
      on_time_rate: c.total_loads > 0 ? c.on_time_count / c.total_loads : null,
      acceptance_rate: c.total_quotes_requested > 0 ? c.total_quotes_accepted / c.total_quotes_requested : null,
      issue_rate: c.total_loads > 0 ? (c.damage_count + c.invoice_dispute_count) / c.total_loads : null,
      score: computeCarrierScore(c),
    }));

    // Sort by score descending (carriers with no loads last)
    carriers.sort((a, b) => {
      if (a.total_loads === 0 && b.total_loads === 0) return 0;
      if (a.total_loads === 0) return 1;
      if (b.total_loads === 0) return -1;
      return b.score - a.score;
    });

    return NextResponse.json({ carriers, total: carriers.length });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to fetch carrier stats: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
