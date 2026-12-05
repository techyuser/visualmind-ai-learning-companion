import { GoogleGenAI } from "@google/genai";

export const GEMINI_MODEL = "gemini-3.5-flash-lite";
export const GEMINI_TIMEOUT_MS = 25_000;

/**
 * Returns a server-side GoogleGenAI client if GEMINI_API_KEY is configured,
 * or null when running in offline/fallback mode.
 */
export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === "") {
    return null;
  }
  return new GoogleGenAI({ apiKey });
}

/**
 * Races an async provider call against a bounded timeout so hung upstream
 * requests cleanly trigger fallbacks or error responses.
 */
export async function withTimeout<T>(
  promise: Promise<T>,
  ms = GEMINI_TIMEOUT_MS,
  label = "AI request"
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(`${label} timed out after ${ms}ms`)),
          ms
        );
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
