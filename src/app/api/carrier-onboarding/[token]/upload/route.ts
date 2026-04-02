import { NextRequest, NextResponse } from 'next/server';
import { validateOnboardingToken, addCarrierDocument } from '@/lib/db/carrier-onboarding';
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const carrier = validateOnboardingToken(token);
    if (!carrier) {
      return NextResponse.json({ error: 'Invalid or expired token' }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const documentType = formData.get('document_type') as string || 'other';

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const dir = join('./data/carrier-docs', String(carrier.id));
    mkdirSync(dir, { recursive: true });
    const storagePath = join(dir, `${documentType}-${Date.now()}-${safeName}`);
    writeFileSync(storagePath, buffer);

    const doc = addCarrierDocument(carrier.id, documentType, file.name, storagePath);

    return NextResponse.json({ document: doc }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to upload document: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
