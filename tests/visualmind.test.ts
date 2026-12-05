import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { withTimeout } from "../lib/ai/gemini-client";
import {
  parseProblemUrl,
  stripHtmlToText,
} from "../lib/problem-links/fetch-problem";
import { tryParseJson } from "../lib/ai/json-utils";
import {
  extractOfficeTextFromBuffer,
  extractPdfTextFromBuffer,
  extractSafeTextFromBuffer,
  validateFileSignature,
  validateUploadedFile,
} from "../lib/document/extract";
import { BINARY_SEARCH_LESSON } from "../lib/lessons/binary-search-lesson";
import {
  buildFallbackLesson,
  CodingProblemSchema,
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

  it("extracts compressed text from PDF streams without leaking raw PDF headers", () => {
    const streamContent = "BT /F1 12 Tf (Arrays store elements in contiguous memory.) Tj ET";
    const compressed = deflateSync(Buffer.from(streamContent, "latin1"));
    const header = Buffer.from(
      "%PDF-1.4\n1 0 obj <</Title (Arrays) /Creator (Mozilla/5.0)>> endobj\n2 0 obj <</Filter /FlateDecode>>\nstream\n",
      "latin1"
    );
    const footer = Buffer.from("\nendstream\nendobj\n%%EOF", "latin1");
    const pdfBuf = Buffer.concat([header, compressed, footer]);
    const arrayBuf = pdfBuf.buffer.slice(
      pdfBuf.byteOffset,
      pdfBuf.byteOffset + pdfBuf.byteLength
    );

    const extracted = extractPdfTextFromBuffer(arrayBuf);
    expect(extracted).toBe("Arrays store elements in contiguous memory.");
    expect(extracted).not.toContain("%PDF-1.4");
    expect(extracted).not.toContain("/Creator");
  });

  it("returns empty string instead of raw PDF headers when no text stream is found", () => {
    const rawPdf = new TextEncoder().encode(
      "%PDF-1.4\n1 0 obj <</Title (FOJP-M8) /Creator (Mozilla/5.0)>> endobj\n%%EOF"
    ).buffer;
    expect(extractSafeTextFromBuffer(rawPdf, ".pdf")).toBe("");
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

  it("extracts headings, paragraphs, and tables from genuine DOCX and titles/notes from PPTX", async () => {
    const docxZip = new JSZip();
    docxZip.file("[Content_Types].xml", "<Types></Types>");
    docxZip.file(
      "word/document.xml",
      `<w:document><w:body>
        <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Newton Second Law</w:t></w:r></w:p>
        <w:p><w:r><w:t>Force equals mass times acceleration.</w:t></w:r></w:p>
        <w:tbl><w:tr><w:tc><w:p><w:r><w:t>Symbol</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Meaning</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
      </w:body></w:document>`
    );
    const docxBuf = await docxZip.generateAsync({ type: "arraybuffer" });
    const docxText = await extractOfficeTextFromBuffer(docxBuf, ".docx");
    expect(docxText).toContain("# Newton Second Law");
    expect(docxText).toContain("Force equals mass times acceleration.");
    expect(docxText).toContain("| Symbol | Meaning |");

    const pptxZip = new JSZip();
    pptxZip.file("[Content_Types].xml", "<Types></Types>");
    pptxZip.file("ppt/presentation.xml", "<p:presentation/>");
    pptxZip.file("ppt/_rels/presentation.xml.rels", "<Relationships/>");
    pptxZip.file(
      "ppt/slides/slide1.xml",
      `<p:sld><p:cSld><p:spTree>
        <p:sp><p:nvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>String Pool</a:t></a:r></a:p></p:txBody></p:sp>
        <p:sp><p:txBody><a:p><a:r><a:t>Literals are cached in Heap.</a:t></a:r></a:p></p:txBody></p:sp>
      </p:spTree></p:cSld></p:sld>`
    );
    pptxZip.file(
      "ppt/notesSlides/notesSlide1.xml",
      `<p:notes><a:p><a:r><a:t>Mention intern() behavior.</a:t></a:r></a:p></p:notes>`
    );
    const pptxBuf = await pptxZip.generateAsync({ type: "arraybuffer" });
    const pptxText = await extractOfficeTextFromBuffer(pptxBuf, ".pptx");
    expect(pptxText).toContain("[Slide 1: String Pool]");
    expect(pptxText).toContain("Literals are cached in Heap.");
    expect(pptxText).toContain("[Speaker Notes]: Mention intern() behavior.");
  });

  it("rejects malformed, encrypted, path-traversal, and oversized Office archives", async () => {
    // Missing [Content_Types].xml
    const missingMeta = new JSZip();
    missingMeta.file("word/document.xml", "<w:document/>");
    await expect(
      extractOfficeTextFromBuffer(
        await missingMeta.generateAsync({ type: "arraybuffer" }),
        ".docx"
      )
    ).rejects.toThrow("[Content_Types].xml");

    // Path traversal
    const traversal = new JSZip();
    traversal.file("[Content_Types].xml", "<Types/>");
    traversal.file("../../etc/passwd", "root");
    await expect(
      extractOfficeTextFromBuffer(
        await traversal.generateAsync({ type: "arraybuffer" }),
        ".docx"
      )
    ).rejects.toThrow("Unsafe path");

    // Encrypted archive
    const encrypted = new JSZip();
    encrypted.file("[Content_Types].xml", "<Types/>");
    encrypted.file("EncryptionInfo", "locked");
    await expect(
      extractOfficeTextFromBuffer(
        await encrypted.generateAsync({ type: "arraybuffer" }),
        ".docx"
      )
    ).rejects.toThrow("Encrypted");

    // Missing ppt/presentation.xml in PPTX
    const badPptx = new JSZip();
    badPptx.file("[Content_Types].xml", "<Types/>");
    badPptx.file("ppt/slides/slide1.xml", "<p:sld/>");
    await expect(
      extractOfficeTextFromBuffer(
        await badPptx.generateAsync({ type: "arraybuffer" }),
        ".pptx"
      )
    ).rejects.toThrow("ppt/presentation.xml");
  });
});

describe("coding lab problem generation & normalization", () => {
  it("normalizes case-insensitive difficulty, language, and non-string testCases", () => {
    const parsed = CodingProblemSchema.parse({
      id: "c-norm",
      title: "Two Sum",
      difficulty: "Hard",
      language: "Python 3",
      prompt: "Find two numbers.",
      starterCode: "def solve(nums): pass",
      testCases: [{ input: [1, 2, 3], expectedOutput: 6 }],
      solutionCode: "def solve(nums): return sum(nums)",
    });

    expect(parsed.difficulty).toBe("Challenger");
    expect(parsed.language).toBe("python");
    expect(parsed.testCases[0].input).toBe("[1,2,3]");
    expect(parsed.testCases[0].expectedOutput).toBe("6");
  });

  it("generates fallback coding problems for programming/array notes and skips non-programming notes", () => {
    const arrayLesson = buildFallbackLesson(
      "Arrays in Java\nArrays store elements in contiguous memory.\nint[] arr = new int[5];"
    );
    expect(arrayLesson.codingProblems).toHaveLength(2);
    expect(arrayLesson.codingProblems?.[0].language).toBe("java");

    const bioLesson = buildFallbackLesson(
      "Photosynthesis\nPlants convert sunlight into chemical energy in chloroplasts."
    );
    expect(bioLesson.codingProblems).toEqual([]);
  });
});

describe("problem link URL parsing & HTML stripping", () => {
  it("parses valid LeetCode, HackerRank, and Codeforces problem URLs", () => {
    expect(parseProblemUrl("https://leetcode.com/problems/two-sum/description/")).toEqual({
      platform: "leetcode",
      slug: "two-sum",
      normalizedUrl: "https://leetcode.com/problems/two-sum/",
    });

    expect(parseProblemUrl("https://www.hackerrank.com/challenges/simple-array-sum/problem")).toEqual({
      platform: "hackerrank",
      slug: "simple-array-sum",
      normalizedUrl: "https://www.hackerrank.com/challenges/simple-array-sum/problem",
    });

    expect(parseProblemUrl("https://codeforces.com/problemset/problem/4/A")).toEqual({
      platform: "codeforces",
      slug: "4A",
      contestId: "4",
      problemIndex: "A",
      normalizedUrl: "https://codeforces.com/problemset/problem/4/A",
    });

    expect(parseProblemUrl("https://codeforces.com/contest/1900/problem/b")).toEqual({
      platform: "codeforces",
      slug: "1900B",
      contestId: "1900",
      problemIndex: "B",
      normalizedUrl: "https://codeforces.com/problemset/problem/1900/B",
    });
  });

  it("rejects non-https or non-allowlisted URLs to prevent SSRF", () => {
    expect(parseProblemUrl("http://leetcode.com/problems/two-sum")).toBeNull();
    expect(parseProblemUrl("https://localhost:3000/admin")).toBeNull();
    expect(parseProblemUrl("https://evil.com/problems/two-sum")).toBeNull();
    expect(parseProblemUrl("not-a-url")).toBeNull();
  });

  it("strips HTML tags cleanly for problem statements", () => {
    expect(
      stripHtmlToText("<p>Given an array <code>nums</code> &amp; target.</p>")
    ).toBe("Given an array nums & target.");
  });

  it("builds a rich approach-focused fallback lesson for LeetCode/HackerRank/Codeforces problems", () => {
    const lesson = buildFallbackLesson(
      [
        "Platform: LeetCode",
        "Problem: 912. Sort an Array (Medium)",
        "Topics: Array, Divide and Conquer, Sorting, Merge Sort",
        "URL: https://leetcode.com/problems/sort-an-array/",
        "",
        "Problem Statement:",
        "Given an array of integers nums, sort the array in ascending order in O(nlog(n)) time complexity.",
        "Example 1:",
        "Input: nums = [5,2,3,1]",
        "Output: [1,2,3,5]",
      ].join("\n")
    );

    expect(lesson.title).toBe("912. Sort an Array (Medium)");
    expect(lesson.subject).toContain("LeetCode");
    expect(lesson.concepts).toHaveLength(2);
    expect(lesson.scenes[0].steps).toHaveLength(3);
    expect(lesson.openingQuestion).toContain("912. Sort an Array (Medium)");
    expect(lesson.codingProblems).toHaveLength(2);
    expect(lesson.practiceMcqs).toHaveLength(2);
  });
});
