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
