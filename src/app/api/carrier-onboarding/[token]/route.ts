import { NextRequest, NextResponse } from 'next/server';
import { validateOnboardingToken, updateCarrierOnboarding, updateFMCSAStatus, getCarrierDocuments } from '@/lib/db/carrier-onboarding';
import { getSetting } from '@/lib/db/settings';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const carrier = validateOnboardingToken(token);
    if (!carrier) {
      return NextResponse.json({ error: 'Invalid or expired token' }, { status: 401 });
    }

    const documents = getCarrierDocuments(carrier.id);
    const company = {
      name: getSetting('email_signature_company') || '',
      phone: getSetting('email_signature_phone') || '',
    };

    return NextResponse.json({ carrier, documents, company });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to fetch onboarding data: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    const carrier = validateOnboardingToken(token);
    if (!carrier) {
      return NextResponse.json({ error: 'Invalid or expired token' }, { status: 401 });
    }

    const body = await req.json();

    // Handle FMCSA verification update
    if (body.fmcsa_verified !== undefined) {
      updateFMCSAStatus(carrier.id, {
        fmcsa_verified: body.fmcsa_verified,
        fmcsa_operating_status: body.fmcsa_operating_status || '',
        fmcsa_legal_name: body.fmcsa_legal_name || '',
      });
    }

    updateCarrierOnboarding(carrier.id, body);

    const updated = validateOnboardingToken(token);
    return NextResponse.json({ carrier: updated });
  } catch (error) {
    return NextResponse.json(
      { error: `Failed to update onboarding: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
