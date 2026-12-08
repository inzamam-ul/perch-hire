import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { CandidateActivityType, CandidateStatus } from '@/generated/prisma/enums';
import { prisma } from '@/lib/prisma';

interface EmailRequest {
  type: 'interview' | 'test';
  subject: string;
  body: string;
  testUrl?: string;
}

function isEmailRequest(value: unknown): value is EmailRequest {
  if (!value || typeof value !== 'object') return false;
  const request = value as Record<string, unknown>;
  return (request.type === 'interview' || request.type === 'test')
    && typeof request.subject === 'string'
    && typeof request.body === 'string';
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON' }, { status: 400 });
  }
  if (!isEmailRequest(body)) {
    return NextResponse.json({ error: 'Email type, subject, and message are required' }, { status: 400 });
  }

  const subject = body.subject.trim();
  const message = body.body.trim();
  if (!subject || subject.length > 200 || /[\r\n]/.test(subject)) {
    return NextResponse.json({ error: 'Subject must be 1–200 characters on a single line' }, { status: 400 });
  }
  if (!message || message.length > 5000) {
    return NextResponse.json({ error: 'Message must be 1–5000 characters' }, { status: 400 });
  }

  let testUrl: string | null = null;
  if (body.type === 'test') {
    try {
      const parsed = new URL(body.testUrl ?? '');
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') throw new Error('Invalid protocol');
      testUrl = parsed.toString();
    } catch {
      return NextResponse.json({ error: 'Enter a valid online test URL' }, { status: 400 });
    }
  }

  const candidate = await prisma.candidate.findUnique({
    where: { id },
    select: { id: true, email: true, status: true },
  });
  if (!candidate) return NextResponse.json({ error: 'Candidate not found' }, { status: 404 });
  if (!candidate.email) {
    return NextResponse.json({ error: 'This candidate has no email address on their profile' }, { status: 422 });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    return NextResponse.json(
      { error: 'Email is not configured. Set RESEND_API_KEY and EMAIL_FROM in .env.' },
      { status: 503 },
    );
  }

  const resend = new Resend(apiKey);
  const emailText = body.type === 'test' ? `${message}\n\nOnline test: ${testUrl}` : message;
  let deliveryError: Error | null = null;
  try {
    const result = await resend.emails.send({
      from,
      to: candidate.email,
      subject,
      text: emailText,
    });
    if (result.error) deliveryError = new Error(result.error.message);
  } catch (err) {
    deliveryError = err as Error;
  }
  if (deliveryError) {
    console.error('candidate email delivery failed:', deliveryError.message);
    return NextResponse.json(
      { error: 'Email could not be sent. Check the Resend API key, verified sender, and recipient address.' },
      { status: 502 },
    );
  }

  const activityType = body.type === 'interview'
    ? CandidateActivityType.INTERVIEW_EMAIL_SENT
    : CandidateActivityType.TEST_EMAIL_SENT;
  const nextStatus = body.type === 'interview'
    ? CandidateStatus.INTERVIEW_INVITED
    : CandidateStatus.TEST_SENT;

  const result = await prisma.$transaction(async (tx) => {
    const updated = await tx.candidate.update({
      where: { id },
      data: { status: nextStatus },
      select: { status: true },
    });
    const activity = await tx.candidateActivity.create({
      data: {
        candidateId: id,
        type: activityType,
        fromStatus: candidate.status,
        toStatus: nextStatus,
        recipient: candidate.email,
        subject,
        body: emailText,
        link: testUrl,
      },
    });
    return { status: updated.status, activity };
  });

  return NextResponse.json(result);
}
