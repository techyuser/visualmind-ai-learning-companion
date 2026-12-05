import { describe, expect, it } from "vitest";
import { tryParseJson } from "../lib/ai/json-utils";
import {
  extractSafeTextFromBuffer,
  validateUploadedFile,
} from "../lib/document/extract";
import { BINARY_SEARCH_LESSON } from "../lib/lessons/binary-search-lesson";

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
