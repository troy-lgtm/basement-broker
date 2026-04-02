import { NextRequest, NextResponse } from 'next/server';
import { validateOnboardingToken, deleteCarrierDocument } from '@/lib/db/carrier-onboarding';

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string; docId: string }> }
) {
  try {
    const { token, docId } = await params;
    const carrier = validateOnboardingToken(token);
    if (!carrier) {
      return NextResponse.json({ error: 'Invalid or expired token' }, { status: 401 });
    }

    deleteCarrierDocument(parseInt(docId));
    return NextResponse.json({ message: 'Document deleted' });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to delete document: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
