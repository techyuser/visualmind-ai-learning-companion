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

/**
 * Safely extracts plain readable text from buffer for text/xml-based formats
 * without executing any scripts or macros.
 */
export function extractSafeTextFromBuffer(
  buffer: ArrayBuffer,
  extension: string
): string {
  if (extension === ".txt" || extension === ".md") {
    return new TextDecoder("utf-8", { fatal: false }).decode(buffer).trim();
  }
  const raw = new TextDecoder("utf-8", { fatal: false }).decode(buffer);
  const printable = raw
    .replace(/[^\x20-\x7E\n\r\t]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return printable.slice(0, 4000);
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

/**
 * Safely extracts readable text from .docx and .pptx ZIP-XML archives
 * with a decompression cap to protect against ZIP bombs.
 */
export async function extractOfficeTextFromBuffer(
  buffer: ArrayBuffer,
  extension: ".docx" | ".pptx"
): Promise<string> {
  const MAX_XML_BYTES = 2 * 1024 * 1024;
  const zip = await JSZip.loadAsync(buffer);

  if (extension === ".docx") {
    const docEntry = zip.file("word/document.xml");
    if (!docEntry) {
      throw new Error("Invalid DOCX archive: missing word/document.xml.");
    }
    const xml = await docEntry.async("string");
    if (xml.length > MAX_XML_BYTES) {
      throw new Error("DOCX content exceeds safe parsing size.");
    }
    const text = decodeXmlEntities(
      xml
        .replace(/<\/w:p>/g, "\n")
        .replace(/<[^>]+>/g, " ")
        .replace(/[ \t]+/g, " ")
        .replace(/\n\s+/g, "\n")
        .trim()
    );
    return text.slice(0, 12000);
  }

  // .pptx: extract slides in numerical order with [Slide N] markers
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
  let totalChars = 0;

  for (const slide of slideEntries.slice(0, 40)) {
    const entry = zip.file(slide.name);
    if (!entry) continue;
    const xml = await entry.async("string");
    totalChars += xml.length;
    if (totalChars > MAX_XML_BYTES) break;

    const slideText = decodeXmlEntities(
      xml
        .replace(/<\/a:p>/g, "\n")
        .replace(/<[^>]+>/g, " ")
        .replace(/[ \t]+/g, " ")
        .replace(/\n\s+/g, "\n")
        .trim()
    );
    if (slideText) {
      parts.push(`[Slide ${slide.num}]\n${slideText}`);
    }
  }

  return parts.join("\n\n").slice(0, 12000);
}
