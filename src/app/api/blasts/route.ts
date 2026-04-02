export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import {
  getAllBlasts,
  recordCarrierResponse,
  createQuoteFollowUp,
  updateBlastStatus,
} from '@/lib/db/blasts';
import { getDb } from '@/lib/db';
import { createLoadFromBlast } from '@/lib/loads/create-from-blast';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status') || undefined;
    const emailIdParam = searchParams.get('email_id');

    let blasts = getAllBlasts(status);

    if (emailIdParam !== null) {
      const emailId = parseInt(emailIdParam);
      blasts = blasts.filter(blast => blast.email_id === emailId);
    }

    return NextResponse.json(blasts);
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to fetch blasts: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action } = body;

    if (action === 'respond') {
      const { blast_id, carrier_contact_id, rate_quoted, available, response_notes } = body;

      if (!blast_id || carrier_contact_id === undefined) {
        return NextResponse.json(
          { error: 'blast_id and carrier_contact_id are required' },
          { status: 400 }
        );
      }

      recordCarrierResponse(blast_id, carrier_contact_id, {
        rate_quoted: rate_quoted ?? null,
        available: available ?? null,
        response_notes: response_notes ?? null,
      });

      return NextResponse.json({ message: 'Response recorded' });
    }

    if (action === 'quote_sent') {
      const { blast_id, shipper_email, quote_amount } = body;

      if (!blast_id || !shipper_email) {
        return NextResponse.json(
          { error: 'blast_id and shipper_email are required' },
          { status: 400 }
        );
      }

      updateBlastStatus(blast_id, 'quote_sent');

      createQuoteFollowUp({
        blast_id,
        shipper_email,
        quote_amount: quote_amount ?? null,
        quote_sent_at: new Date().toISOString(),
      });

      return NextResponse.json({ message: 'Quote follow-up created' });
    }

    if (action === 'close') {
      const { blast_id, outcome } = body;

      if (!blast_id || !outcome) {
        return NextResponse.json(
          { error: 'blast_id and outcome are required' },
          { status: 400 }
        );
      }

      if (outcome !== 'won' && outcome !== 'lost') {
        return NextResponse.json(
          { error: 'outcome must be "won" or "lost"' },
          { status: 400 }
        );
      }

      updateBlastStatus(blast_id, outcome);

      // Also close any open quote follow-ups for this blast
      getDb().prepare(
        `UPDATE quote_follow_ups SET status = ? WHERE blast_id = ? AND status = 'pending'`
      ).run(outcome, blast_id);

      // Auto-create a Load when blast is won
      let newLoad = null;
      if (outcome === 'won') {
        try {
          newLoad = createLoadFromBlast(blast_id);
        } catch (err) {
          console.error(`[blasts] Failed to auto-create load from blast ${blast_id}:`, (err as Error).message);
        }
      }

      return NextResponse.json({
        message: 'Blast closed',
        ...(newLoad ? { load_id: newLoad.id, load: newLoad } : {}),
      });
    }

    return NextResponse.json(
      { error: 'Unknown action. Use "respond", "quote_sent", or "close"' },
      { status: 400 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to process blast action: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
