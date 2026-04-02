import { NextRequest, NextResponse } from 'next/server';

// Routes that don't require auth
const PUBLIC_PATHS = [
  '/track',
  '/carrier/onboarding',
  '/customer',
  '/login',
  '/api/auth',
  '/api/track',
  '/api/carrier-onboarding',
  '/api/customer-portal',
  '/_next',
  '/favicon.ico',
];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Skip auth for public paths
  if (PUBLIC_PATHS.some(p => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  // Check for session cookie
  const token = req.cookies.get('freight_session')?.value;

  if (!token) {
    // Allow settings API through (needed during first-run setup before password is set)
    if (pathname === '/api/settings') {
      return NextResponse.next();
    }

    // Redirect to login for page requests
    if (!pathname.startsWith('/api/')) {
      const url = req.nextUrl.clone();
      url.pathname = '/login';
      return NextResponse.redirect(url);
    }

    // Block API requests without auth
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Validate token format and expiry
  try {
    const parsed = JSON.parse(Buffer.from(token, 'base64').toString());
    const payload = JSON.parse(parsed.data);
    if (payload.exp && payload.exp < Date.now()) {
      // Expired token
      if (!pathname.startsWith('/api/')) {
        const url = req.nextUrl.clone();
        url.pathname = '/login';
        const response = NextResponse.redirect(url);
        response.cookies.set('freight_session', '', { maxAge: 0, path: '/' });
        return response;
      }
      return NextResponse.json({ error: 'Session expired' }, { status: 401 });
    }
  } catch {
    // Invalid token
    if (!pathname.startsWith('/api/')) {
      const url = req.nextUrl.clone();
      url.pathname = '/login';
      const response = NextResponse.redirect(url);
      response.cookies.set('freight_session', '', { maxAge: 0, path: '/' });
      return response;
    }
    return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
