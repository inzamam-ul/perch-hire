import OpenAI from 'openai';

/**
 * Provider-agnostic AI client — same pattern as DocMind and TaskPilot.
 * Ollama, Gemini (free tier) and OpenAI all expose an OpenAI-compatible API,
 * so switching providers is just .env values — no code changes.
 */
export const ai = new OpenAI({
  baseURL: process.env.AI_BASE_URL || 'http://localhost:11436/v1',
  apiKey: process.env.AI_API_KEY || 'ollama',
  timeout: 180_000, // CV analysis can be slow on a local model
  maxRetries: 1,
});

export const CHAT_MODEL = process.env.CHAT_MODEL || 'llama3.1:8b';
const usesGemini = (process.env.AI_BASE_URL || '').includes('generativelanguage.googleapis.com');
export const EMBED_MODEL = process.env.EMBED_MODEL || (usesGemini ? 'gemini-embedding-2' : 'nomic-embed-text');

/** Embed text for semantic candidate search (pgvector, cosine). */
export async function embed(text: string): Promise<number[]> {
  const res = await ai.embeddings.create({
    model: EMBED_MODEL,
    input: text.slice(0, 6000),
    ...(usesGemini ? { dimensions: 768 } : {}),
  });
  const embedding = res.data[0]?.embedding;
  if (!embedding) throw new Error('The embedding provider returned no vector');
  if (embedding.length !== 768) {
    throw new Error(`Embedding dimension mismatch: expected 768, received ${embedding.length}`);
  }
  return embedding;
}

/** pgvector literal: [0.1,0.2,...] — used with ::vector casts in raw SQL. */
export function toVectorLiteral(embedding: number[]): string {
  return `[${embedding.join(',')}]`;
}

/**
 * Chat completion that must return a JSON object.
 * Tolerant of markdown fences / extra prose — extracts the first {...} block.
 * Returns null instead of throwing: callers decide the fallback.
 */
export async function chatJson<T>(system: string, user: string, maxTokens = 900): Promise<T | null> {
  const completion = await ai.chat.completions.create({
    model: CHAT_MODEL,
    temperature: 0.2,
    max_tokens: maxTokens,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
  });
  const raw = completion.choices[0]?.message?.content ?? '';
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]) as T;
  } catch {
    return null;
  }
}
