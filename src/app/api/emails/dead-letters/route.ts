import { NextRequest, NextResponse } from 'next/server';
import { getDeadLetters, retryDeadLetter } from '@/lib/email/queue';
import { getDb } from '@/lib/db/index';

export async function GET() {
  try {
    const deadLetters = getDeadLetters();
    return NextResponse.json({ deadLetters, total: deadLetters.length });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to fetch dead letters: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, id } = body as { action: string; id: number };

    if (!action || !id) {
      return NextResponse.json(
        { error: 'action and id required' },
        { status: 400 }
      );
    }

    if (action === 'retry') {
      retryDeadLetter(id);
      return NextResponse.json({ message: `Dead letter ${id} queued for retry` });
    }

    if (action === 'resolve') {
      const db = getDb();
      db.prepare('UPDATE email_dead_letters SET resolved = 1 WHERE id = ?').run(id);
      return NextResponse.json({ message: `Dead letter ${id} marked resolved` });
    }

    return NextResponse.json(
      { error: 'action must be retry or resolve' },
      { status: 400 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: `Dead letter operation failed: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
