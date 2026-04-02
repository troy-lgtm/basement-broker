import { NextRequest, NextResponse } from 'next/server';
import { getEmails, getEmailCount, searchEmails, insertEmail } from '@/lib/db/emails';
import type { EmailStatus } from '@/types';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status') as EmailStatus | null;
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = parseInt(searchParams.get('offset') || '0');
    const search = searchParams.get('search');
    const from = searchParams.get('from');
    const dateFrom = searchParams.get('dateFrom');
    const dateTo = searchParams.get('dateTo');
    const intent = searchParams.get('intent');
    const minPriority = searchParams.get('minPriority');

    const hasSearchFilters = search || from || dateFrom || dateTo || intent || minPriority;

    if (hasSearchFilters) {
      const emails = searchEmails({
        search: search || undefined,
        status: status || undefined,
        from: from || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        intent: intent || undefined,
        minPriority: minPriority ? parseInt(minPriority) : undefined,
        limit,
        offset,
      });

      const enriched = emails.map((e) => ({
        ...e,
        classification: e.classification ? JSON.parse(e.classification) : null,
      }));

      return NextResponse.json({ emails: enriched, total: enriched.length, limit, offset });
    }

    const emails = getEmails({
      status: status || undefined,
      limit,
      offset,
    });

    const total = getEmailCount(status || undefined);

    // Parse classification JSON for each email
    const enriched = emails.map((e) => ({
      ...e,
      classification: e.classification ? JSON.parse(e.classification) : null,
    }));

    return NextResponse.json({ emails: enriched, total, limit, offset });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to fetch emails: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    if (body.action === 'process') {
      // Trigger email processing manually
      const { getRunner } = await import('@/lib/cron/scheduler');
      const runner = getRunner('email_processor');
      if (!runner) return NextResponse.json({ error: 'email_processor not available' }, { status: 500 });
      const result = await runner.execute();
      return NextResponse.json(result);
    }

    if (body.action === 'inject') {
      const { from_address, to_address, subject, body_text } = body;
      if (!from_address || !subject) {
        return NextResponse.json({ error: 'from_address and subject required' }, { status: 400 });
      }
      const emailId = insertEmail({
        message_id: `injected-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        from_address,
        to_address: to_address || 'inbox@freight-agent.local',
        subject,
        body_text: body_text || '',
        direction: 'inbound',
      });
      return NextResponse.json({ id: emailId, message: 'Email injected' }, { status: 201 });
    }

    return NextResponse.json(
      { error: 'Unknown action. Use { "action": "process" } or { "action": "inject" }' },
      { status: 400 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to process emails: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
