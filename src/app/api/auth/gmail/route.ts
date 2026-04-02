export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { setSetting, getSetting } from '@/lib/db/settings';
import { buildGmailAuthUrl, getGmailClientId } from '@/lib/email/oauth';

export async function GET() {
  const clientId = getGmailClientId();
  if (!clientId) {
    return NextResponse.json(
      { error: 'GOOGLE_CLIENT_ID not configured. Add it in Settings → Email Connection or set the GOOGLE_CLIENT_ID environment variable.' },
      { status: 400 }
    );
  }

  const state = crypto.randomUUID();
  setSetting('oauth_state', state);
  setSetting('oauth_state_expires', String(Date.now() + 10 * 60 * 1000)); // 10 min

  const url = buildGmailAuthUrl(state);
  return NextResponse.redirect(url);
}
