/**
 * OAuth2 token management for Gmail and Outlook IMAP connections.
 * Uses raw fetch — no googleapis or msal dependency needed.
 */

import { getSetting, setSetting } from '@/lib/db/settings';

export function getBaseUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || 'http://localhost:3000';
}

// --- Gmail ---

export function getGmailClientId(): string {
  return process.env.GOOGLE_CLIENT_ID || getSetting('google_client_id') || '';
}

export function getGmailClientSecret(): string {
  return process.env.GOOGLE_CLIENT_SECRET || getSetting('google_client_secret') || '';
}

export function buildGmailAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: getGmailClientId(),
    redirect_uri: `${getBaseUrl()}/api/auth/gmail/callback`,
    response_type: 'code',
    scope: 'https://mail.google.com/ openid email profile',
    access_type: 'offline',
    prompt: 'consent',
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

export async function exchangeGmailCode(code: string): Promise<{
  access_token: string;
  refresh_token: string;
  expires_in: number;
}> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: getGmailClientId(),
      client_secret: getGmailClientSecret(),
      redirect_uri: `${getBaseUrl()}/api/auth/gmail/callback`,
      grant_type: 'authorization_code',
    }),
  });
  const data = await res.json();
  if (!data.access_token) throw new Error(data.error_description || 'Gmail token exchange failed');
  return data;
}

export async function refreshGmailToken(): Promise<string | null> {
  const refreshToken = getSetting('gmail_refresh_token');
  if (!refreshToken) return null;

  try {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        refresh_token: refreshToken,
        client_id: getGmailClientId(),
        client_secret: getGmailClientSecret(),
        grant_type: 'refresh_token',
      }),
    });
    const data = await res.json();
    if (!data.access_token) return null;
    setSetting('gmail_access_token', data.access_token);
    return data.access_token;
  } catch {
    return null;
  }
}

export async function getGmailUserInfo(accessToken: string): Promise<{ email: string; name?: string }> {
  const res = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return res.json();
}

// --- Outlook ---

export function getMicrosoftClientId(): string {
  return process.env.MICROSOFT_CLIENT_ID || getSetting('microsoft_client_id') || '';
}

export function getMicrosoftClientSecret(): string {
  return process.env.MICROSOFT_CLIENT_SECRET || getSetting('microsoft_client_secret') || '';
}

export function buildOutlookAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: getMicrosoftClientId(),
    redirect_uri: `${getBaseUrl()}/api/auth/outlook/callback`,
    response_type: 'code',
    scope: 'https://outlook.office.com/IMAP.AccessAsUser.All offline_access openid email profile',
    state,
  });
  return `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?${params}`;
}

export async function exchangeOutlookCode(code: string): Promise<{
  access_token: string;
  refresh_token: string;
  expires_in: number;
}> {
  const res = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: getMicrosoftClientId(),
      client_secret: getMicrosoftClientSecret(),
      redirect_uri: `${getBaseUrl()}/api/auth/outlook/callback`,
      grant_type: 'authorization_code',
    }),
  });
  const data = await res.json();
  if (!data.access_token) throw new Error(data.error_description || 'Outlook token exchange failed');
  return data;
}

export async function refreshOutlookToken(): Promise<string | null> {
  const refreshToken = getSetting('outlook_refresh_token');
  if (!refreshToken) return null;

  try {
    const res = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        refresh_token: refreshToken,
        client_id: getMicrosoftClientId(),
        client_secret: getMicrosoftClientSecret(),
        grant_type: 'refresh_token',
      }),
    });
    const data = await res.json();
    if (!data.access_token) return null;
    setSetting('outlook_access_token', data.access_token);
    return data.access_token;
  } catch {
    return null;
  }
}

// --- Shared ---

export type EmailProvider = 'gmail' | 'outlook' | 'imap';

export async function getValidAccessToken(provider: EmailProvider): Promise<string | null> {
  if (provider === 'gmail') {
    const token = getSetting('gmail_access_token');
    if (token) return token;
    return refreshGmailToken();
  }
  if (provider === 'outlook') {
    const token = getSetting('outlook_access_token');
    if (token) return token;
    return refreshOutlookToken();
  }
  return null;
}

export function getProviderImapConfig(provider: EmailProvider): { host: string; port: number } {
  if (provider === 'gmail') return { host: 'imap.gmail.com', port: 993 };
  if (provider === 'outlook') return { host: 'outlook.office365.com', port: 993 };
  return {
    host: getSetting('imap_host') || '',
    port: parseInt(getSetting('imap_port') || '993'),
  };
}
