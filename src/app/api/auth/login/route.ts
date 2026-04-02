import { NextRequest, NextResponse } from 'next/server';
import { verifyPassword, isPasswordSet, createSessionToken, setAppPassword } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { password } = body;

    if (!password || typeof password !== 'string') {
      return NextResponse.json({ error: 'Password is required' }, { status: 400 });
    }

    // If no password set yet, this becomes the initial setup
    if (!isPasswordSet()) {
      setAppPassword(password);
    } else if (!verifyPassword(password)) {
      return NextResponse.json({ error: 'Invalid password' }, { status: 401 });
    }

    const token = createSessionToken();
    const response = NextResponse.json({ success: true });
    response.cookies.set('freight_session', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60,
      path: '/',
    });

    return response;
  } catch (error) {
    return NextResponse.json(
      { error: `Login failed: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
