import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { prisma } from '@/lib/prisma';
import { extractPdfText } from '@/lib/pdf';
import { uploadCv } from '@/lib/storage';

const MAX_FILE_SIZE = 10 * 1024 * 1024;

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: jobId } = await params;
  const job = await prisma.job.findUnique({ where: { id: jobId }, select: { id: true } });
  if (!job) return NextResponse.json({ error: 'Job not found' }, { status: 404 });

  const form = await req.formData();
  const name = form.get('name');
  const email = form.get('email');
  const file = form.get('cv');
  if (typeof name !== 'string' || !name.trim()) {
    return NextResponse.json({ error: 'Name is required' }, { status: 400 });
  }
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return NextResponse.json({ error: 'Enter a valid email address' }, { status: 400 });
  }
  if (form.get('consent') !== 'true') {
    return NextResponse.json({ error: 'Consent is required to submit an application' }, { status: 400 });
  }
  if (!(file instanceof File) || !file.name.toLowerCase().endsWith('.pdf')) {
    return NextResponse.json({ error: 'Upload a PDF CV' }, { status: 400 });
  }
  if (file.size === 0 || file.size > MAX_FILE_SIZE) {
    return NextResponse.json({ error: 'CV must be smaller than 10 MB' }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.subarray(0, 5).toString() !== '%PDF-') {
    return NextResponse.json({ error: 'The uploaded file is not a valid PDF' }, { status: 400 });
  }
  let rawText: string;
  try {
    rawText = await extractPdfText(buffer);
  } catch {
    return NextResponse.json({ error: 'Could not read this PDF. Please upload a valid text-based CV.' }, { status: 422 });
  }
  if (rawText.length < 100) {
    return NextResponse.json({ error: 'Could not extract text from this PDF. Please upload a text-based CV.' }, { status: 422 });
  }

  const fileKey = `applications/${jobId}/${randomUUID()}.pdf`;
  try {
    await uploadCv(fileKey, buffer);
  } catch (err) {
    console.error('applicant CV storage failed:', (err as Error).message);
    return NextResponse.json(
      { error: 'CV storage is unavailable. Check S3_ENDPOINT and the storage credentials.' },
      { status: 503 },
    );
  }
  const application = await prisma.jobApplication.create({
    data: {
      jobId,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      fileName: file.name,
      fileKey,
      rawText,
    },
    select: { id: true },
  });

  return NextResponse.json({ id: application.id, message: 'Application submitted' }, { status: 201 });
}
