import { NextRequest, NextResponse } from 'next/server';
import { validateSessionToken, isPasswordSet } from '@/lib/auth';

export async function GET(req: NextRequest) {
  // If no password set, auth is disabled (first-run)
  if (!isPasswordSet()) {
    return NextResponse.json({ authenticated: true, passwordSet: false });
  }

  const token = req.cookies.get('freight_session')?.value;
  if (!token || !validateSessionToken(token)) {
    return NextResponse.json({ authenticated: false, passwordSet: true }, { status: 401 });
  }

  return NextResponse.json({ authenticated: true, passwordSet: true });
}
