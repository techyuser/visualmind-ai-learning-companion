/**
 * Safely strips markdown code fences and parses JSON from LLM output.
 * Falls back to extracting the outermost JSON object or array if surrounded by prose.
 */
export function tryParseJson(raw: string): unknown | null {
  const trimmed = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  if (!trimmed) return null;

  try {
    return JSON.parse(trimmed);
  } catch {
    const firstObj = trimmed.indexOf("{");
    const lastObj = trimmed.lastIndexOf("}");
    const firstArr = trimmed.indexOf("[");
    const lastArr = trimmed.lastIndexOf("]");

    // If an array starts before an object (e.g. "Output: [{...}]"), try array first
    if (
      firstArr !== -1 &&
      lastArr > firstArr &&
      (firstObj === -1 || firstArr < firstObj)
    ) {
      try {
        return JSON.parse(trimmed.slice(firstArr, lastArr + 1));
      } catch {
        // continue to object check
      }
    }

    if (firstObj !== -1 && lastObj > firstObj) {
      try {
        return JSON.parse(trimmed.slice(firstObj, lastObj + 1));
      } catch {
        // continue
      }
    }

    if (firstArr !== -1 && lastArr > firstArr) {
      try {
        return JSON.parse(trimmed.slice(firstArr, lastArr + 1));
      } catch {
        return null;
      }
    }

    return null;
  }
}
