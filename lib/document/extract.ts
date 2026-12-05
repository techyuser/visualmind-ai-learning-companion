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
  // For binary formats (PDF/DOCX/PPTX/Images), return a clean summary or let Gemini multimodal handle PDF/images
  const raw = new TextDecoder("utf-8", { fatal: false }).decode(buffer);
  const printable = raw.replace(/[^\x20-\x7E\n\r\t]/g, " ").replace(/\s+/g, " ").trim();
  return printable.slice(0, 4000);
}
