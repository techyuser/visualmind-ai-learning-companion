import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { withTimeout } from "../lib/ai/gemini-client";
import { tryParseJson } from "../lib/ai/json-utils";
import {
  extractOfficeTextFromBuffer,
  extractSafeTextFromBuffer,
  validateFileSignature,
  validateUploadedFile,
} from "../lib/document/extract";
import { BINARY_SEARCH_LESSON } from "../lib/lessons/binary-search-lesson";
import {
  buildFallbackLesson,
  deriveKnowledgeGraphFromLesson,
  GeneratedLessonSchema,
} from "../lib/lessons/lesson-generator";

describe("document upload validation & extraction", () => {
  it("accepts supported file types within size limit", () => {
    expect(validateUploadedFile("notes.pdf", 1024).valid).toBe(true);
    expect(validateUploadedFile("slides.pptx", 2048).valid).toBe(true);
    expect(validateUploadedFile("diagram.webp", 4096).valid).toBe(true);
    expect(validateUploadedFile("study.txt", 100).valid).toBe(true);
  });

  it("rejects unsupported file extensions", () => {
    const res = validateUploadedFile("malware.exe", 500);
    expect(res.valid).toBe(false);
    expect(res.error).toContain("Unsupported file type");
  });

  it("rejects empty or oversized files", () => {
    expect(validateUploadedFile("empty.txt", 0).valid).toBe(false);
    expect(validateUploadedFile("huge.pdf", 10 * 1024 * 1024).valid).toBe(false);
  });

  it("safely extracts text from .txt buffer", () => {
    const buf = new TextEncoder().encode("Binary Search halves the range.").buffer;
    expect(extractSafeTextFromBuffer(buf, ".txt")).toBe(
      "Binary Search halves the range."
    );
  });
});

describe("official Binary Search visual lesson", () => {
  it("matches the official array, target, and 4-step trace", () => {
    const scene = BINARY_SEARCH_LESSON.scenes[0];
    expect(scene.visualType).toBe("binary-search-array");
    expect(scene.steps).toHaveLength(4);

    // Init
    expect(scene.steps[0].visualState.low).toBe(0);
    expect(scene.steps[0].visualState.high).toBe(8);
    expect(scene.steps[0].visualState.mid).toBeNull();

    // Iter 1: mid = 4 (23) -> low = 5
    expect(scene.steps[1].visualState.mid).toBe(4);
    expect(scene.steps[1].visualState.low).toBe(5);

    // Iter 2: mid = 6 (38) -> high = 5
    expect(scene.steps[2].visualState.mid).toBe(6);
    expect(scene.steps[2].visualState.high).toBe(5);

    // Iter 3: mid = 5 (31) -> foundIndex = 5, inspectedCount = 3
    expect(scene.steps[3].visualState.mid).toBe(5);
    expect(scene.steps[3].visualState.foundIndex).toBe(5);
    expect(scene.steps[3].visualState.inspectedCount).toBe(3);
  });
});

describe("shared AI JSON parser", () => {
  it("parses fenced JSON, prose-wrapped objects, and arrays safely", () => {
    expect(tryParseJson('```json\n{"ok":true}\n```')).toEqual({ ok: true });
    expect(tryParseJson('Here is the result: {"a": 1} thanks!')).toEqual({
      a: 1,
    });
    expect(tryParseJson('Output: [{"id": 1}]')).toEqual([{ id: 1 }]);
    expect(tryParseJson("")).toBeNull();
    expect(tryParseJson("not valid json")).toBeNull();
  });
});

describe("lesson generator helpers", () => {
  it("builds a valid fallback lesson with openingQuestion and MCQs from notes", () => {
    const lesson = buildFallbackLesson(
      "Java String Immutability\nString literals live in SCP.\nConcat creates a new String."
    );
    expect(lesson.title).toBe("Java String Immutability");
    expect(lesson.openingQuestion).toContain("Java String Immutability");
    expect(lesson.scenes[0].steps.length).toBeGreaterThanOrEqual(2);
    expect(lesson.practiceMcqs?.length).toBeGreaterThan(0);
  });

  it("derives a KnowledgeGraph from a generated lesson without extra AI calls", () => {
    const parsed = GeneratedLessonSchema.parse({
      title: "HTTP Caching",
      subject: "Networking",
      concepts: [
        {
          id: "c1",
          title: "Cache-Control",
          description: "Controls browser and CDN caching directives.",
          learningObjectives: ["Explain max-age"],
          sourceEvidence: ["Cache-Control: max-age=3600"],
        },
      ],
      scenes: [
        {
          title: "Cache Flow",
          steps: [
            {
              action: "Request",
              caption: "Browser checks cache",
              visualState: {
                blocks: [{ label: "Cache", value: "HIT", state: "highlight" }],
              },
              explanation: "Valid entry served locally.",
            },
            {
              action: "Response",
              caption: "Returns cached payload",
              visualState: {
                blocks: [{ label: "Client", value: "200 OK", state: "active" }],
              },
              explanation: "Avoids origin round-trip.",
            },
          ],
        },
      ],
      practiceProblem: {
        title: "Practice: HTTP Caching",
        objective: "Explain max-age",
        notes: ["Cache-Control: max-age=3600"],
        requiredElements: ["Cache hit check", "Expiration"],
        referenceSolutionText: "Browser serves cached response until max-age expires.",
      },
    });

    const graph = deriveKnowledgeGraphFromLesson(parsed, "Cache-Control notes");
    expect(graph.subject).toBe("Networking");
    expect(graph.topic).toBe("HTTP Caching");
    expect(graph.concepts[0].name).toBe("Cache-Control");
    expect(graph.learningObjectives[0].description).toBe("Explain max-age");
  });
});

describe("file signature validation & timeout resilience", () => {
  it("accepts valid PDF/PNG/TXT signatures and rejects spoofed or binary payloads", () => {
    const validPdf = new TextEncoder().encode("%PDF-1.7 sample").buffer;
    expect(validateFileSignature(validPdf, ".pdf").valid).toBe(true);

    const spoofedPdf = new TextEncoder().encode("MZ_FAKE_EXE").buffer;
    expect(validateFileSignature(spoofedPdf, ".pdf").valid).toBe(false);

    const validPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]).buffer;
    expect(validateFileSignature(validPng, ".png").valid).toBe(true);

    const binaryTxt = new Uint8Array([0x41, 0x00, 0x42]).buffer;
    expect(validateFileSignature(binaryTxt, ".txt").valid).toBe(false);
  });

  it("rejects hung promises cleanly via withTimeout", async () => {
    await expect(
      withTimeout(new Promise(() => {}), 20, "Test AI call")
    ).rejects.toThrow("Test AI call timed out after 20ms");

    await expect(withTimeout(Promise.resolve("ok"), 100)).resolves.toBe("ok");
  });

  it("extracts readable text from DOCX and slide-marked PPTX archives", async () => {
    const docxZip = new JSZip();
    docxZip.file(
      "word/document.xml",
      "<w:document><w:body><w:p><w:r><w:t>Newton Second Law</w:t></w:r></w:p><w:p><w:r><w:t>F = m * a</w:t></w:r></w:p></w:body></w:document>"
    );
    const docxBuf = await docxZip.generateAsync({ type: "arraybuffer" });
    const docxText = await extractOfficeTextFromBuffer(docxBuf, ".docx");
    expect(docxText).toContain("Newton Second Law");
    expect(docxText).toContain("F = m * a");

    const pptxZip = new JSZip();
    pptxZip.file(
      "ppt/slides/slide1.xml",
      "<p:sld><a:p><a:t>Slide One: String Pool</a:t></a:p></p:sld>"
    );
    pptxZip.file(
      "ppt/slides/slide2.xml",
      "<p:sld><a:p><a:t>Slide Two: Heap Memory</a:t></a:p></p:sld>"
    );
    const pptxBuf = await pptxZip.generateAsync({ type: "arraybuffer" });
    const pptxText = await extractOfficeTextFromBuffer(pptxBuf, ".pptx");
    expect(pptxText).toContain("[Slide 1]");
    expect(pptxText).toContain("[Slide 2]");
    expect(pptxText).toContain("String Pool");
  });
});
