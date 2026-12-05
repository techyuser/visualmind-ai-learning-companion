import { NextResponse } from "next/server";
import {
  GEMINI_MODEL,
  getGeminiClient,
  withTimeout,
} from "@/lib/ai/gemini-client";
import {
  extractOfficeTextFromBuffer,
  extractPdfTextFromBuffer,
  extractSafeTextFromBuffer,
  validateFileSignature,
  validateUploadedFile,
} from "@/lib/document/extract";
import {
  fetchProblemFromUrl,
  parseProblemUrl,
} from "@/lib/problem-links/fetch-problem";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const pastedText = formData.get("notesText");

    if (file instanceof File) {
      const check = validateUploadedFile(file.name, file.size);
      if (!check.valid || !check.extension) {
        return NextResponse.json(
          { ok: false, error: check.error ?? "Invalid file." },
          { status: 400 }
        );
      }

      const buffer = await file.arrayBuffer();
      const sigCheck = validateFileSignature(buffer, check.extension);
      if (!sigCheck.valid) {
        return NextResponse.json(
          { ok: false, error: sigCheck.error ?? "Invalid file signature." },
          { status: 400 }
        );
      }

      let extractedText = "";

      const ai = check.isPdf || check.isImage ? getGeminiClient() : null;
      if (check.extension === ".txt" || check.extension === ".md") {
        extractedText = extractSafeTextFromBuffer(buffer, check.extension);
      } else if (
        check.extension === ".docx" ||
        check.extension === ".pptx"
      ) {
        try {
          extractedText = await extractOfficeTextFromBuffer(
            buffer,
            check.extension
          );
        } catch {
          return NextResponse.json(
            {
              ok: false,
              error: `Could not safely parse ${check.extension.toUpperCase()} document.`,
            },
            { status: 400 }
          );
        }
      } else if (ai) {
        try {
          const mimeType =
            file.type ||
            (check.isPdf ? "application/pdf" : "image/png");
          const response = await withTimeout(
            ai.models.generateContent({
              model: GEMINI_MODEL,
              contents: [
                {
                  inlineData: {
                    mimeType,
                    data: Buffer.from(buffer).toString("base64"),
                  },
                },
                {
                  text: "Extract the readable study text, headings, and key definitions from this document cleanly as plain text. Include [Page N] markers for multi-page PDFs.",
                },
              ],
            }),
            undefined,
            "Document extraction"
          );
          extractedText = (response.text ?? "").trim();
        } catch {
          extractedText = check.isPdf ? extractPdfTextFromBuffer(buffer) : "";
        }
      } else if (check.isPdf) {
        extractedText = extractPdfTextFromBuffer(buffer);
      }

      if (!extractedText && (check.isPdf || check.isImage)) {
        return NextResponse.json(
          {
            ok: false,
            error: check.isPdf
              ? "Could not extract readable text from this PDF. If it is scanned or uses custom font encoding, ensure GEMINI_API_KEY is configured or paste your notes directly."
              : "Could not extract readable text from this image. Ensure GEMINI_API_KEY is configured or paste your notes directly.",
          },
          { status: 422 }
        );
      }

      if (!extractedText) {
        return NextResponse.json(
          {
            ok: false,
            error: "No readable text found in the uploaded file.",
          },
          { status: 422 }
        );
      }

      return NextResponse.json({
        ok: true,
        fileName: file.name,
        fileSize: file.size,
        extension: check.extension,
        extractedText: extractedText.slice(0, 8000),
      });
    }

    if (typeof pastedText === "string" && pastedText.trim().length > 0) {
      const trimmed = pastedText.trim();
      if (parseProblemUrl(trimmed)) {
        const fetched = await fetchProblemFromUrl(trimmed);
        if (!fetched.ok || !fetched.extractedText) {
          return NextResponse.json(
            {
              ok: false,
              error:
                fetched.error ?? "Failed to fetch problem from the provided link.",
            },
            { status: 422 }
          );
        }
        return NextResponse.json({
          ok: true,
          fileName: `${fetched.platform ?? "problem"}-link.txt`,
          fileSize: fetched.extractedText.length,
          extension: ".txt",
          extractedText: fetched.extractedText.slice(0, 8000),
        });
      }

      return NextResponse.json({
        ok: true,
        fileName: "pasted-notes.txt",
        fileSize: trimmed.length,
        extension: ".txt",
        extractedText: trimmed.slice(0, 8000),
      });
    }

    return NextResponse.json(
      { ok: false, error: "Please upload a supported file or paste notes." },
      { status: 400 }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Failed to process uploaded file safely." },
      { status: 500 }
    );
  }
}
