import { NextRequest, NextResponse } from 'next/server';
import { getEmailById, approveEmail, updateEmailStatus } from '@/lib/db/emails';
import { sendApprovedEmail } from '@/lib/email/sender';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, ids, approved_by } = body as {
      action: 'approve' | 'escalate' | 'ignore';
      ids: number[];
      approved_by?: string;
    };

    if (!action || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json(
        { error: 'action and ids[] required' },
        { status: 400 }
      );
    }

    if (!['approve', 'escalate', 'ignore'].includes(action)) {
      return NextResponse.json(
        { error: 'action must be approve, escalate, or ignore' },
        { status: 400 }
      );
    }

    let success = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const id of ids) {
      try {
        const email = getEmailById(id);
        if (!email) {
          failed++;
          errors.push(`Email ${id}: not found`);
          continue;
        }

        if (action === 'approve') {
          if (!email.draft_response) {
            failed++;
            errors.push(`Email ${id}: no draft to approve`);
            continue;
          }
          if (email.status === 'sent') {
            failed++;
            errors.push(`Email ${id}: already sent`);
            continue;
          }
          approveEmail(id, approved_by || 'batch');
          await sendApprovedEmail(id);
        } else if (action === 'escalate') {
          updateEmailStatus(id, 'escalated');
        } else if (action === 'ignore') {
          updateEmailStatus(id, 'ignored');
        }

        success++;
      } catch (err) {
        failed++;
        errors.push(`Email ${id}: ${(err as Error).message}`);
      }
    }

    return NextResponse.json({ success, failed, errors });
  } catch (error) {
    return NextResponse.json(
      { error: `Batch operation failed: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
