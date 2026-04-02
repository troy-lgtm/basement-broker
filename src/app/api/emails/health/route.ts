import { NextResponse } from 'next/server';
import { getQueueDepth, getDeadLetterCount } from '@/lib/email/queue';
import { getClassifierRateLimiter } from '@/lib/email/rate-limiter';
import { getDb } from '@/lib/db/index';

export async function GET() {
  try {
    const db = getDb();

    const lastReceived = db.prepare(
      "SELECT received_at FROM email_messages WHERE direction = 'inbound' ORDER BY received_at DESC LIMIT 1"
    ).get() as { received_at: string } | undefined;

    const lastSent = db.prepare(
      "SELECT sent_at FROM email_messages WHERE status = 'sent' ORDER BY sent_at DESC LIMIT 1"
    ).get() as { sent_at: string } | undefined;

    const queueDepth = getQueueDepth();
    const deadLetterCount = getDeadLetterCount();
    const rateLimitRemaining = getClassifierRateLimiter().remaining;

    let status: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';
    if (deadLetterCount > 10) status = 'degraded';
    if (queueDepth > 100 || deadLetterCount > 50) status = 'unhealthy';

    return NextResponse.json({
      status,
      queue_depth: queueDepth,
      dead_letter_count: deadLetterCount,
      rate_limit_remaining: rateLimitRemaining,
      last_email_received_at: lastReceived?.received_at || null,
      last_email_sent_at: lastSent?.sent_at || null,
    });
  } catch (error) {
    return NextResponse.json(
      { error: `Health check failed: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
