import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { AUTH_COOKIE, createSessionToken, hashSessionToken, SESSION_DURATION_MS, verifyPassword } from '@/lib/auth';

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
};

export async function POST(request: NextRequest) {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || !('email' in body) || !('password' in body)
    || typeof body.email !== 'string' || typeof body.password !== 'string'
    || body.email.length > 254 || body.password.length > 256) {
    return NextResponse.json({ error: 'Enter a valid email and password' }, { status: 400 });
  }

  const email = body.email.trim().toLowerCase();
  const user = await prisma.recruiterUser.findUnique({ where: { email } });
  const validPassword = user ? await verifyPassword(body.password, user.passwordHash) : false;
  if (!user || !validPassword) {
    return NextResponse.json({ error: 'Email or password is incorrect' }, { status: 401 });
  }

  const token = createSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
  await prisma.recruiterSession.create({
    data: { tokenHash: hashSessionToken(token), userId: user.id, expiresAt },
  });

  const response = NextResponse.json({ success: true, email: user.email, name: user.name });
  response.cookies.set(AUTH_COOKIE, token, {
    ...cookieOptions,
    expires: expiresAt,
    maxAge: Math.floor(SESSION_DURATION_MS / 1000),
  });
  return response;
}

export const runtime = 'nodejs';
