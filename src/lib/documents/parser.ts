import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import type { MaterialChunk } from "@/types/database";

const CODE_EXTENSIONS = new Set([
  "py", "js", "ts", "tsx", "jsx", "c", "cpp", "h", "hpp", "java", "go", "rs", "sh", "sql",
]);

export const ALLOWED_EXTENSIONS = new Set([
  "pdf", "docx", "txt", "md", "pptx", "csv",
  ...CODE_EXTENSIONS,
]);

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "document.txt";
}

export function isCodeFile(fileName: string): boolean {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  return CODE_EXTENSIONS.has(ext);
}

/**
 * Clean up extracted text and reject unreadable binary gibberish.
 */
function cleanExtractedText(raw: string): string {
  return raw
    .replace(/\u0000/g, "")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Real PDF extraction using unpdf (PDF.js) — properly decompresses FlateDecode
 * streams, CID fonts, and preserves exact per-page boundaries.
 */
async function extractRealPdfText(buffer: Buffer): Promise<string> {
  try {
    const uint8 = new Uint8Array(buffer);
    const pdf = await getDocumentProxy(uint8);
    const { text: pages } = await extractText(pdf, { mergePages: false });

    const pageStrings = Array.isArray(pages) ? pages : [String(pages || "")];
    const formatted = pageStrings
      .map((pageText, idx) => {
        const cleaned = cleanExtractedText(pageText);
        if (!cleaned) return "";
        return `--- Page ${idx + 1} ---\n${cleaned}`;
      })
      .filter(Boolean)
      .join("\n\n");

    if (formatted.length >= 25) {
      return formatted;
    }

    return "This PDF appears to contain scanned images without an embedded text layer. Please paste the key text/notes in the text box below so AI Quiz and Viva generation can index it accurately.";
  } catch (err) {
    console.error("PDF extraction error:", err);
    return "Could not extract text from this PDF (it may be encrypted or image-only). Please paste the text content in the text box below.";
  }
}

/**
 * Extract plain text from an uploaded Buffer (PDF, DOCX, TXT, MD, or Code files).
 */
export async function extractTextFromFile(
  fileName: string,
  buffer: Buffer
): Promise<{ text: string; isCode: boolean }> {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "txt";
  const isCode = CODE_EXTENSIONS.has(ext);

  if (ext === "docx") {
    try {
      const result = await mammoth.extractRawText({ buffer });
      return { text: cleanExtractedText(result.value), isCode: false };
    } catch {
      return {
        text: "Could not parse DOCX file. Please paste the text content directly.",
        isCode: false,
      };
    }
  }

  if (ext === "pdf") {
    const text = await extractRealPdfText(buffer);
    return { text, isCode: false };
  }

  return {
    text: cleanExtractedText(buffer.toString("utf8")),
    isCode,
  };
}

/**
 * Trim a topic hint cleanly on word boundaries without cutting mid-word.
 */
function cleanTopicHint(text: string, fallback: string): string {
  const firstLine = text.split("\n")[0]?.replace(/^#+\s*/, "").trim() || fallback;
  if (firstLine.length <= 44) return firstLine;
  const trimmed = firstLine.slice(0, 44);
  const lastSpace = trimmed.lastIndexOf(" ");
  return (lastSpace > 18 ? trimmed.slice(0, lastSpace) : trimmed).replace(/[,:;\-]+$/, "");
}

/**
 * Split lecture or document raw text into page/slide-grounded MaterialChunks.
 */
export function chunkMaterialText(
  materialId: string,
  rawText: string
): MaterialChunk[] {
  const explicitParts = rawText
    .split(/(?=(?:---\s*(?:Page|Slide)\s+\d+\s*---|\[(?:Page|Slide)\s+\d+\]))/i)
    .filter((p) => p.trim().length > 0);

  if (explicitParts.length > 1) {
    return explicitParts.map((part, idx) => {
      const refMatch = part.match(/(?:Page|Slide)\s+\d+/i);
      const pageRef = refMatch ? refMatch[0] : `Page ${idx + 1}`;
      const cleaned = part
        .replace(/^---\s*(?:Page|Slide)\s+\d+\s*---\s*/i, "")
        .replace(/^\[(?:Page|Slide)\s+\d+\]\s*/i, "")
        .trim();
      return {
        id: `chunk-${materialId}-${idx + 1}`,
        material_id: materialId,
        chunk_index: idx,
        page_ref: pageRef,
        content: cleaned,
        topic_hint: cleanTopicHint(cleaned, `Section ${idx + 1}`),
      };
    });
  }

  const paragraphs = rawText.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const chunks: MaterialChunk[] = [];
  let buffer = "";
  let chunkIdx = 0;

  for (const para of paragraphs) {
    if (buffer.length + para.length > 750 && buffer.length > 0) {
      chunks.push({
        id: `chunk-${materialId}-${chunkIdx + 1}`,
        material_id: materialId,
        chunk_index: chunkIdx,
        page_ref: `Page ${chunkIdx + 1}`,
        content: buffer.trim(),
        topic_hint: cleanTopicHint(buffer, `Section ${chunkIdx + 1}`),
      });
      chunkIdx++;
      buffer = para;
    } else {
      buffer = buffer ? `${buffer}\n\n${para}` : para;
    }
  }

  if (buffer.trim()) {
    chunks.push({
      id: `chunk-${materialId}-${chunkIdx + 1}`,
      material_id: materialId,
      chunk_index: chunkIdx,
      page_ref: `Page ${chunkIdx + 1}`,
      content: buffer.trim(),
      topic_hint: cleanTopicHint(buffer, `Section ${chunkIdx + 1}`),
    });
  }

  return chunks;
}
