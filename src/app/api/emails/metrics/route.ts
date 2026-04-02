import { NextRequest, NextResponse } from 'next/server';
import { getMetricsRange, getTodayMetrics } from '@/lib/email/metrics';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const days = parseInt(searchParams.get('days') || '7');

    const metrics = getMetricsRange(days);
    const today = getTodayMetrics();

    // Compute aggregate stats
    const totals = metrics.reduce(
      (acc, m) => ({
        received: acc.received + m.emails_received,
        classified: acc.classified + m.emails_classified,
        autoResponded: acc.autoResponded + m.emails_auto_responded,
        escalated: acc.escalated + m.emails_escalated,
      }),
      { received: 0, classified: 0, autoResponded: 0, escalated: 0 }
    );

    const autoResolvedRate = totals.classified > 0
      ? totals.autoResponded / totals.classified
      : 0;

    return NextResponse.json({
      today,
      history: metrics,
      summary: {
        days,
        ...totals,
        autoResolvedRate: Math.round(autoResolvedRate * 100),
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to fetch metrics: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
