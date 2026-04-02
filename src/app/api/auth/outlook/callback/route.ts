import { NextRequest, NextResponse } from 'next/server';
import { setSetting, getSetting } from '@/lib/db/settings';
import { exchangeOutlookCode, getBaseUrl } from '@/lib/email/oauth';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');

  if (error) {
    return NextResponse.redirect(`${getBaseUrl()}/?oauth_error=${encodeURIComponent(error)}`);
  }

  if (!code) {
    return NextResponse.redirect(`${getBaseUrl()}/?oauth_error=no_code`);
  }

  const savedState = getSetting('oauth_state');
  const stateExpires = parseInt(getSetting('oauth_state_expires') || '0');
  if (state !== savedState || Date.now() > stateExpires) {
    return NextResponse.redirect(`${getBaseUrl()}/?oauth_error=invalid_state`);
  }

  try {
    const tokens = await exchangeOutlookCode(code);

    // Get user email from the id_token claims (it's a JWT)
    let email = '';
    try {
      const payload = JSON.parse(Buffer.from(tokens.access_token.split('.')[1], 'base64').toString());
      email = payload.email || payload.preferred_username || payload.upn || '';
    } catch { /* ignore */ }

    setSetting('outlook_access_token', tokens.access_token);
    setSetting('outlook_refresh_token', tokens.refresh_token || getSetting('outlook_refresh_token') || '');
    setSetting('outlook_email', email);
    setSetting('email_provider', 'outlook');
    setSetting('imap_host', 'outlook.office365.com');
    setSetting('imap_port', '993');
    setSetting('imap_user', email);
    setSetting('imap_pass', '');
    setSetting('email_agent_enabled', 'true');
    setSetting('oauth_state', '');

    return NextResponse.redirect(`${getBaseUrl()}/?oauth_success=outlook`);
  } catch (err) {
    console.error('[outlook-oauth] Callback failed:', err);
    return NextResponse.redirect(
      `${getBaseUrl()}/?oauth_error=${encodeURIComponent((err as Error).message)}`
    );
  }
}
