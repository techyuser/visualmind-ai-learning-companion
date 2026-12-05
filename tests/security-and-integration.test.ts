import JSZip from "jszip";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as evalLabPost } from "../app/api/eval-lab/route";
import { extractOfficeTextFromBuffer } from "../lib/document/extract";

describe("Office macro & script rejection", () => {
  it("rejects macro-enabled DOCX containing vbaProject.bin", async () => {
    const zip = new JSZip();
    zip.file("[Content_Types].xml", "<Types/>");
    zip.file("word/document.xml", "<w:document/>");
    zip.file("word/vbaProject.bin", "fake-macro-binary");

    await expect(
      extractOfficeTextFromBuffer(
        await zip.generateAsync({ type: "arraybuffer" }),
        ".docx"
      )
    ).rejects.toThrow("Macro-enabled");
  });
});

describe("/api/eval-lab server-side authorization", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("blocks unauthenticated requests in production when EVAL_LAB_TOKEN is unset", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("EVAL_LAB_TOKEN", "");

    const req = new Request("http://localhost/api/eval-lab", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ suiteId: "cs-java-scp" }),
    });

    const res = await evalLabPost(req);
    expect(res.status).toBe(403);
  });

  it("rejects invalid developer token with 401", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("EVAL_LAB_TOKEN", "secret-dev-token");

    const req = new Request("http://localhost/api/eval-lab", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-eval-token": "wrong-token",
      },
      body: JSON.stringify({ suiteId: "cs-java-scp" }),
    });

    const res = await evalLabPost(req);
    expect(res.status).toBe(401);
  });

  it("allows authorized developer requests with valid token", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("EVAL_LAB_TOKEN", "secret-dev-token");
    vi.stubEnv("GEMINI_API_KEY", "");

    const req = new Request("http://localhost/api/eval-lab", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-eval-token": "secret-dev-token",
      },
      body: JSON.stringify({ suiteId: "cs-java-scp" }),
    });

    const res = await evalLabPost(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.totalSuites).toBe(1);
  });
});
