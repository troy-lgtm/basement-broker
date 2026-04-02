export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { setSetting, getSetting } from '@/lib/db/settings';
import { buildOutlookAuthUrl, getMicrosoftClientId } from '@/lib/email/oauth';

export async function GET() {
  const clientId = getMicrosoftClientId();
  if (!clientId) {
    return NextResponse.json(
      { error: 'MICROSOFT_CLIENT_ID not configured. Add it in Settings → Email Connection or set the MICROSOFT_CLIENT_ID environment variable.' },
      { status: 400 }
    );
  }

  const state = crypto.randomUUID();
  setSetting('oauth_state', state);
  setSetting('oauth_state_expires', String(Date.now() + 10 * 60 * 1000));

  const url = buildOutlookAuthUrl(state);
  return NextResponse.redirect(url);
}
