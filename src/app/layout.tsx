import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { AppSidebar } from '@/components/AppSidebar';
import { RecruiterAssistant } from '@/components/RecruiterAssistant';
import './globals.css';

export const metadata: Metadata = {
  title: 'PerchHire — AI Resume Screening',
  description: 'Upload CVs, score candidates against the job description, rank them with AI.',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const requestHeaders = await headers();
  const recruiterName = requestHeaders.get('x-perch-hire-name') || 'Recruiter';
  const recruiterEmail = requestHeaders.get('x-perch-hire-email') || '';

  return (
    <html lang="en">
      <body>
        <div className="app-shell">
          <AppSidebar recruiterName={recruiterName} recruiterEmail={recruiterEmail} />
          <main className="main-content">{children}</main>
          <RecruiterAssistant />
        </div>
      </body>
    </html>
  );
}
