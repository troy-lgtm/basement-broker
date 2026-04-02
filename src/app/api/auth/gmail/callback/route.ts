import { NextRequest, NextResponse } from 'next/server';
import { setSetting, getSetting } from '@/lib/db/settings';
import { exchangeGmailCode, getGmailUserInfo, getBaseUrl } from '@/lib/email/oauth';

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

  // Verify state (CSRF protection)
  const savedState = getSetting('oauth_state');
  const stateExpires = parseInt(getSetting('oauth_state_expires') || '0');
  if (state !== savedState || Date.now() > stateExpires) {
    return NextResponse.redirect(`${getBaseUrl()}/?oauth_error=invalid_state`);
  }

  try {
    const tokens = await exchangeGmailCode(code);
    const userInfo = await getGmailUserInfo(tokens.access_token);

    // Store tokens and configure Gmail IMAP
    setSetting('gmail_access_token', tokens.access_token);
    setSetting('gmail_refresh_token', tokens.refresh_token || getSetting('gmail_refresh_token') || '');
    setSetting('gmail_email', userInfo.email);
    setSetting('email_provider', 'gmail');
    setSetting('imap_host', 'imap.gmail.com');
    setSetting('imap_port', '993');
    setSetting('imap_user', userInfo.email);
    setSetting('imap_pass', ''); // Not used with OAuth
    setSetting('email_agent_enabled', 'true');

    // Pre-fill signature name if not already set
    if (!getSetting('email_signature_name') && userInfo.name) {
      setSetting('email_signature_name', userInfo.name);
    }

    // Clear used state
    setSetting('oauth_state', '');

    return NextResponse.redirect(`${getBaseUrl()}/?oauth_success=gmail`);
  } catch (err) {
    console.error('[gmail-oauth] Callback failed:', err);
    return NextResponse.redirect(
      `${getBaseUrl()}/?oauth_error=${encodeURIComponent((err as Error).message)}`
    );
  }
}
