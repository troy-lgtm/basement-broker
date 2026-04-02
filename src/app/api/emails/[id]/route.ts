import { NextRequest, NextResponse } from 'next/server';
import { getEmailById, updateEmailStatus } from '@/lib/db/emails';
import type { EmailStatus } from '@/types';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const email = getEmailById(parseInt(id));

    if (!email) {
      return NextResponse.json({ error: 'Email not found' }, { status: 404 });
    }

    return NextResponse.json({
      ...email,
      classification: email.classification ? JSON.parse(email.classification) : null,
    });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to fetch email: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const emailId = parseInt(id);

    const email = getEmailById(emailId);
    if (!email) {
      return NextResponse.json({ error: 'Email not found' }, { status: 404 });
    }

    if (body.status) {
      const validStatuses: EmailStatus[] = ['new', 'classified', 'draft_ready', 'approved', 'sent', 'escalated'];
      if (!validStatuses.includes(body.status)) {
        return NextResponse.json({ error: `Invalid status: ${body.status}` }, { status: 400 });
      }
      updateEmailStatus(emailId, body.status);
    }

    const updated = getEmailById(emailId);
    return NextResponse.json({
      ...updated,
      classification: updated?.classification ? JSON.parse(updated.classification) : null,
    });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to update email: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
