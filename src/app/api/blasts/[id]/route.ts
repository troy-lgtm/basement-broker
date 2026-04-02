export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getBlastById, getBlastRecipients } from '@/lib/db/blasts';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const blastId = parseInt(id);

    const blast = getBlastById(blastId);
    if (!blast) {
      return NextResponse.json({ error: 'Blast not found' }, { status: 404 });
    }

    const recipients = getBlastRecipients(blastId);

    return NextResponse.json({ blast, recipients });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to fetch blast: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
