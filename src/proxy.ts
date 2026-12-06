import { NextRequest, NextResponse } from 'next/server';
import { AUTH_COOKIE, hashSessionToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

function isPublicPath(pathname: string) {
  return pathname === '/careers'
    || pathname.startsWith('/careers/')
    || pathname === '/apply'
    || pathname.startsWith('/apply/')
    || pathname === '/api/health'
    || pathname === '/api/auth/login'
    || /^\/api\/jobs\/[^/]+\/apply$/.test(pathname);
}

function clearSessionCookie(response: NextResponse) {
  response.cookies.set(AUTH_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}

function continueWithIdentity(request: NextRequest, identity?: { name: string; email: string }) {
  const headers = new Headers(request.headers);
  headers.delete('x-perch-hire-name');
  headers.delete('x-perch-hire-email');
  if (identity) {
    headers.set('x-perch-hire-name', identity.name);
    headers.set('x-perch-hire-email', identity.email);
  }
  return NextResponse.next({ request: { headers } });
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(AUTH_COOKIE)?.value;
  const session = token
    ? await prisma.recruiterSession.findUnique({
        where: { tokenHash: hashSessionToken(token) },
      select: {
        expiresAt: true,
        user: { select: { name: true, email: true } },
      },
      })
    : null;
  const authenticated = Boolean(session && session.expiresAt > new Date());

  if (pathname === '/login') {
    if (authenticated) return NextResponse.redirect(new URL('/', request.url));
    const response = continueWithIdentity(request);
    return token ? clearSessionCookie(response) : response;
  }
  if (isPublicPath(pathname)) {
    const response = continueWithIdentity(request, authenticated ? session?.user : undefined);
    return token && !authenticated ? clearSessionCookie(response) : response;
  }
  if (authenticated) return continueWithIdentity(request, session?.user);

  if (pathname.startsWith('/api/')) {
    return clearSessionCookie(NextResponse.json({ error: 'Authentication required' }, { status: 401 }));
  }

  const loginUrl = new URL('/login', request.url);
  loginUrl.searchParams.set('callbackUrl', `${pathname}${request.nextUrl.search}`);
  return clearSessionCookie(NextResponse.redirect(loginUrl));
}

export const config = {
  matcher: ['/((?!_next/|favicon.ico|robots.txt).*)'],
};
