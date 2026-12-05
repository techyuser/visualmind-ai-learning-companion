import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import {
  extractSafeTextFromBuffer,
  validateUploadedFile,
} from "@/lib/document/extract";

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
      let extractedText = "";

      if (check.extension === ".txt" || check.extension === ".md") {
        extractedText = extractSafeTextFromBuffer(buffer, check.extension);
      } else if (
        (check.isPdf || check.isImage) &&
        process.env.GEMINI_API_KEY
      ) {
        try {
          const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
          const mimeType =
            file.type ||
            (check.isPdf ? "application/pdf" : "image/png");
          const response = await ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents: [
              {
                inlineData: {
                  mimeType,
                  data: Buffer.from(buffer).toString("base64"),
                },
              },
              {
                text: "Extract the readable study text, headings, and key definitions from this document cleanly as plain text.",
              },
            ],
          });
          extractedText = (response.text ?? "").trim();
        } catch {
          extractedText = extractSafeTextFromBuffer(buffer, check.extension);
        }
      } else {
        extractedText = extractSafeTextFromBuffer(buffer, check.extension);
      }

      if (!extractedText) {
        extractedText = `Uploaded file: ${file.name} (${Math.round(
          file.size / 1024
        )} KB)`;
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
      return NextResponse.json({
        ok: true,
        fileName: "pasted-notes.txt",
        fileSize: pastedText.length,
        extension: ".txt",
        extractedText: pastedText.trim().slice(0, 8000),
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
