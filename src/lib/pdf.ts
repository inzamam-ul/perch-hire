import { PDFParse } from 'pdf-parse';

/** Extract plain text from a PDF buffer (pdf-parse v2 class API). */
export async function extractPdfText(buffer: Buffer): Promise<string> {
  const parser = new PDFParse({ data: new Uint8Array(buffer) });
  try {
    const result = await parser.getText();
    return result.text.trim();
  } finally {
    await parser.destroy();
  }
}
