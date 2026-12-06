import { chatJson } from '@/lib/ai';

export interface ExtractedProfile {
  name?: string | null;
  email?: string | null;
  skills?: string[];
  yearsExp?: number | null;
  education?: string | null;
}

const EXTRACT_PROMPT = `You are a resume parser. Extract a structured profile from the CV text.
Return ONLY a JSON object: {"name": string|null, "email": string|null, "skills": string[], "yearsExp": number|null, "education": string|null}
- skills: up to 12 most relevant technical skills
- yearsExp: total professional experience in years (best estimate, null if unclear)
- education: highest degree + institution, one short line`;

export async function extractCvProfile(text: string): Promise<ExtractedProfile> {
  return (await chatJson<ExtractedProfile>(EXTRACT_PROMPT, text.slice(0, 6000))) ?? {};
}
