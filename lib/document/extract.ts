import { inflateSync } from "node:zlib";
import JSZip from "jszip";

export const SUPPORTED_EXTENSIONS = [
  ".pdf",
  ".docx",
  ".pptx",
  ".txt",
  ".md",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
] as const;

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_ARCHIVE_ENTRIES = 250;
const MAX_ENTRY_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_TOTAL_UNCOMPRESSED_BYTES = 8 * 1024 * 1024; // 8 MB

export interface FileValidationResult {
  valid: boolean;
  error?: string;
  extension?: string;
  isImage?: boolean;
  isPdf?: boolean;
}

export function validateUploadedFile(
  fileName: string,
  fileSize: number
): FileValidationResult {
  const lower = fileName.toLowerCase();
  const ext = SUPPORTED_EXTENSIONS.find((e) => lower.endsWith(e));
  if (!ext) {
    return {
      valid: false,
      error: `Unsupported file type. Supported formats: ${SUPPORTED_EXTENSIONS.join(", ")}.`,
    };
  }

  if (fileSize <= 0) {
    return {
      valid: false,
      error: "The uploaded file is empty.",
    };
  }

  if (fileSize > MAX_UPLOAD_BYTES) {
    return {
      valid: false,
      error: "File exceeds the 5 MB size limit.",
    };
  }

  const isImage = [".png", ".jpg", ".jpeg", ".webp"].includes(ext);
  const isPdf = ext === ".pdf";

  return {
    valid: true,
    extension: ext,
    isImage,
    isPdf,
  };
}

/**
 * Verifies actual file magic bytes against the claimed extension to prevent
 * spoofed uploads (e.g. an executable renamed to .pdf or .png).
 */
export function validateFileSignature(
  buffer: ArrayBuffer,
  extension: string
): { valid: boolean; error?: string } {
  const bytes = new Uint8Array(buffer.slice(0, 12));
  if (bytes.length === 0) {
    return { valid: false, error: "Uploaded file has no readable bytes." };
  }

  switch (extension) {
    case ".pdf": {
      const isPdf =
        bytes.length >= 4 &&
        bytes[0] === 0x25 && // %
        bytes[1] === 0x50 && // P
        bytes[2] === 0x44 && // D
        bytes[3] === 0x46; // F
      return isPdf
        ? { valid: true }
        : { valid: false, error: "File signature does not match a valid PDF." };
    }
    case ".png": {
      const isPng =
        bytes.length >= 4 &&
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47;
      return isPng
        ? { valid: true }
        : { valid: false, error: "File signature does not match a valid PNG." };
    }
    case ".jpg":
    case ".jpeg": {
      const isJpg =
        bytes.length >= 3 &&
        bytes[0] === 0xff &&
        bytes[1] === 0xd8 &&
        bytes[2] === 0xff;
      return isJpg
        ? { valid: true }
        : { valid: false, error: "File signature does not match a valid JPEG." };
    }
    case ".webp": {
      const isWebp =
        bytes.length >= 12 &&
        bytes[0] === 0x52 && // R
        bytes[1] === 0x49 && // I
        bytes[2] === 0x46 && // F
        bytes[3] === 0x46 && // F
        bytes[8] === 0x57 && // W
        bytes[9] === 0x45 && // E
        bytes[10] === 0x42 && // B
        bytes[11] === 0x50; // P
      return isWebp
        ? { valid: true }
        : { valid: false, error: "File signature does not match a valid WebP." };
    }
    case ".docx":
    case ".pptx": {
      const isZip = bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b;
      return isZip
        ? { valid: true }
        : {
            valid: false,
            error: `File signature does not match a valid ${extension.toUpperCase()} archive.`,
          };
    }
    case ".txt":
    case ".md": {
      const sample = new Uint8Array(buffer.slice(0, 512));
      const hasNullByte = sample.some((b) => b === 0x00);
      return hasNullByte
        ? { valid: false, error: "Binary content is not allowed in text files." }
        : { valid: true };
    }
    default:
      return { valid: false, error: "Unsupported file extension." };
  }
}

function decodePdfLiteralString(raw: string): string {
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === "\\" && i + 1 < raw.length) {
      const next = raw[i + 1];
      if (next === "n") {
        out += "\n";
        i++;
      } else if (next === "r") {
        out += "\r";
        i++;
      } else if (next === "t") {
        out += "\t";
        i++;
      } else if (next === "(" || next === ")" || next === "\\") {
        out += next;
        i++;
      } else if (/[0-7]/.test(next)) {
        const oct = raw.slice(i + 1, i + 4).match(/^[0-7]{1,3}/)?.[0] ?? "";
        if (oct) {
          out += String.fromCharCode(parseInt(oct, 8));
          i += oct.length;
        }
      } else {
        out += next;
        i++;
      }
    } else {
      out += ch;
    }
  }
  return out;
}

function extractTextOperatorsFromPdfStream(streamText: string): string[] {
  const chunks: string[] = [];
  const btBlocks = streamText.match(/BT[\s\S]*?ET/g) ?? [streamText];

  for (const block of btBlocks) {
    // Match parenthesized PDF literal strings followed by Tj, ', ", or inside [...] TJ
    const literalRegex = /\(((?:\\.|[^\\()])*)\)/g;
    let match: RegExpExecArray | null;
    const blockParts: string[] = [];
    while ((match = literalRegex.exec(block)) !== null) {
      const decoded = decodePdfLiteralString(match[1]);
      if (decoded) {
        blockParts.push(decoded);
      }
    }
    const joined = blockParts.join("").replace(/[ \t]+/g, " ").trim();
    if (joined && /[a-zA-Z0-9]/.test(joined)) {
      chunks.push(joined);
    }
  }
  return chunks;
}

/**
 * Extracts readable text from PDF content streams (including FlateDecode
 * compressed streams) without ever returning raw PDF header/object syntax.
 */
export function extractPdfTextFromBuffer(buffer: ArrayBuffer): string {
  const rawBytes = Buffer.from(buffer);
  const rawLatin1 = rawBytes.toString("latin1");
  const extractedChunks: string[] = [];

  const streamRegex = /stream\r?\n([\s\S]*?)\r?\n?endstream/g;
  let match: RegExpExecArray | null;
  let totalDecompressed = 0;

  while ((match = streamRegex.exec(rawLatin1)) !== null) {
    if (totalDecompressed > MAX_TOTAL_UNCOMPRESSED_BYTES) break;

    const streamSlice = Buffer.from(match[1], "latin1");
    let decodedStream = "";

    try {
      const inflated = inflateSync(streamSlice);
      totalDecompressed += inflated.byteLength;
      if (totalDecompressed <= MAX_TOTAL_UNCOMPRESSED_BYTES) {
        decodedStream = inflated.toString("latin1");
      }
    } catch {
      // Not FlateDecode compressed — inspect as plain PDF stream
      decodedStream = match[1];
    }

    if (decodedStream && decodedStream.includes("BT")) {
      extractedChunks.push(...extractTextOperatorsFromPdfStream(decodedStream));
    }
  }

  const combined = extractedChunks
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return combined.slice(0, 8000);
}

/**
 * Safely extracts plain readable text from buffer for text-based formats
 * without executing any scripts or macros.
 */
export function extractSafeTextFromBuffer(
  buffer: ArrayBuffer,
  extension: string
): string {
  if (extension === ".txt" || extension === ".md") {
    return new TextDecoder("utf-8", { fatal: false }).decode(buffer).trim();
  }
  if (extension === ".pdf") {
    return extractPdfTextFromBuffer(buffer);
  }
  return "";
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function stripTags(xml: string): string {
  return decodeXmlEntities(
    xml.replace(/<[^>]+>/g, " ").replace(/[ \t]+/g, " ").trim()
  );
}

async function readZipEntrySafe(
  zip: JSZip,
  entryName: string,
  budget: { remaining: number }
): Promise<string> {
  const entry = zip.file(entryName);
  if (!entry) {
    throw new Error(`Missing required Office entry: ${entryName}`);
  }
  const bytes = await entry.async("uint8array");
  if (bytes.byteLength > MAX_ENTRY_BYTES) {
    throw new Error(`Office entry ${entryName} exceeds 2 MB limit.`);
  }
  budget.remaining -= bytes.byteLength;
  if (budget.remaining < 0) {
    throw new Error("Office archive exceeds maximum uncompressed size limit.");
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

function validateOfficeArchiveSafety(zip: JSZip): void {
  const names = Object.keys(zip.files);
  if (names.length === 0) {
    throw new Error("Empty Office archive.");
  }
  if (names.length > MAX_ARCHIVE_ENTRIES) {
    throw new Error("Office archive exceeds maximum entry count.");
  }
  for (const name of names) {
    if (name.includes("..") || name.startsWith("/") || name.includes("\\")) {
      throw new Error("Unsafe path detected inside Office archive.");
    }
    const lower = name.toLowerCase();
    if (lower === "encryptioninfo" || lower === "encryptedpackage") {
      throw new Error("Encrypted Office documents are not supported.");
    }
    if (
      lower.includes("vbaproject") ||
      lower.endsWith(".bin") ||
      lower.endsWith(".exe") ||
      lower.endsWith(".vbs") ||
      lower.endsWith(".js") ||
      lower.includes("activex")
    ) {
      throw new Error(
        "Macro-enabled or embedded binary/script Office archives are not permitted."
      );
    }
  }
  if (!zip.file("[Content_Types].xml")) {
    throw new Error("Invalid Office package: missing [Content_Types].xml.");
  }
}

function parseDocxXml(xml: string): string {
  const blocks: string[] = [];
  // Match top-level tables and paragraphs in document order
  const tokenRegex = /<w:tbl\b[\s\S]*?<\/w:tbl>|<w:p\b[\s\S]*?<\/w:p>/g;
  const matches = xml.match(tokenRegex) ?? [];

  for (const token of matches) {
    if (token.startsWith("<w:tbl")) {
      const rows = token.match(/<w:tr\b[\s\S]*?<\/w:tr>/g) ?? [];
      for (const row of rows) {
        const cells = row.match(/<w:tc\b[\s\S]*?<\/w:tc>/g) ?? [];
        const cellTexts = cells.map((c) => stripTags(c)).filter(Boolean);
        if (cellTexts.length > 0) {
          blocks.push(`| ${cellTexts.join(" | ")} |`);
        }
      }
    } else {
      const styleMatch = /<w:pStyle\s+w:val="([^"]+)"/i.exec(token);
      const styleVal = styleMatch?.[1] ?? "";
      const text = stripTags(token);
      if (!text) continue;

      if (/^(Heading|Title)/i.test(styleVal)) {
        const level = styleVal.includes("2") ? "##" : "#";
        blocks.push(`${level} ${text}`);
      } else {
        blocks.push(text);
      }
    }
  }

  return blocks.join("\n").trim();
}

function parsePptxSlideXml(slideXml: string): {
  title: string | null;
  body: string;
} {
  let title: string | null = null;
  const bodyLines: string[] = [];

  const shapes = slideXml.match(/<p:sp\b[\s\S]*?<\/p:sp>/g) ?? [];
  for (const sp of shapes) {
    const isTitle = /type="(?:title|ctrTitle)"/i.test(sp);
    const paragraphs = sp.match(/<a:p\b[\s\S]*?<\/a:p>/g) ?? [];
    const lines = paragraphs.map((p) => stripTags(p)).filter(Boolean);
    if (lines.length === 0) continue;

    if (isTitle && !title) {
      title = lines.join(" ");
    } else {
      bodyLines.push(...lines);
    }
  }

  // Fallback if slide has text outside standard <p:sp> shapes
  if (!title && bodyLines.length === 0) {
    const fallbackParagraphs = slideXml.match(/<a:p\b[\s\S]*?<\/a:p>/g) ?? [];
    bodyLines.push(
      ...fallbackParagraphs.map((p) => stripTags(p)).filter(Boolean)
    );
  }

  return { title, body: bodyLines.join("\n") };
}

/**
 * Safely validates and extracts structured text from .docx and .pptx archives
 * with ZIP-bomb, path-traversal, encryption, and package-metadata checks.
 */
export async function extractOfficeTextFromBuffer(
  buffer: ArrayBuffer,
  extension: ".docx" | ".pptx"
): Promise<string> {
  if (buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error("Office file exceeds 5 MB limit.");
  }

  const zip = await JSZip.loadAsync(buffer);
  validateOfficeArchiveSafety(zip);
  const budget = { remaining: MAX_TOTAL_UNCOMPRESSED_BYTES };

  if (extension === ".docx") {
    const xml = await readZipEntrySafe(zip, "word/document.xml", budget);
    const parsed = parseDocxXml(xml);
    if (!parsed) {
      throw new Error("No readable text found in DOCX document.");
    }
    return parsed.slice(0, 12000);
  }

  // PPTX: verify presentation.xml and presentation.xml.rels
  await readZipEntrySafe(zip, "ppt/presentation.xml", budget);
  await readZipEntrySafe(zip, "ppt/_rels/presentation.xml.rels", budget);

  const slideEntries = Object.keys(zip.files)
    .map((name) => {
      const match = /^ppt\/slides\/slide(\d+)\.xml$/.exec(name);
      return match ? { name, num: Number(match[1]) } : null;
    })
    .filter((x): x is { name: string; num: number } => x !== null)
    .sort((a, b) => a.num - b.num);

  if (slideEntries.length === 0) {
    throw new Error("Invalid PPTX archive: no slides found.");
  }

  const parts: string[] = [];
  for (const slide of slideEntries.slice(0, 40)) {
    const slideXml = await readZipEntrySafe(zip, slide.name, budget);
    const { title, body } = parsePptxSlideXml(slideXml);

    let notesText = "";
    const notesName = `ppt/notesSlides/notesSlide${slide.num}.xml`;
    if (zip.file(notesName)) {
      const notesXml = await readZipEntrySafe(zip, notesName, budget);
      const notesParagraphs = notesXml.match(/<a:p\b[\s\S]*?<\/a:p>/g) ?? [];
      notesText = notesParagraphs
        .map((p) => stripTags(p))
        .filter((t) => t && !/^\d+$/.test(t))
        .join(" ");
    }

    const header = title
      ? `[Slide ${slide.num}: ${title}]`
      : `[Slide ${slide.num}]`;
    const section = [
      header,
      body,
      notesText ? `[Speaker Notes]: ${notesText}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    if (section.trim()) {
      parts.push(section);
    }
  }

  const combined = parts.join("\n\n").trim();
  if (!combined) {
    throw new Error("No readable text found in PPTX presentation.");
  }
  return combined.slice(0, 12000);
}
