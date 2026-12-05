export type ProblemPlatform = "leetcode" | "hackerrank" | "codeforces";

export interface ParsedProblemUrl {
  platform: ProblemPlatform;
  slug: string;
  contestId?: string;
  problemIndex?: string;
  normalizedUrl: string;
}

export interface FetchedProblemResult {
  ok: boolean;
  platform?: ProblemPlatform;
  title?: string;
  extractedText?: string;
  error?: string;
}

const FETCH_TIMEOUT_MS = 8000;

export function stripHtmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|pre|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

/**
 * Strictly validates and parses problem URLs from allowlisted competitive
 * programming platforms (LeetCode, HackerRank, Codeforces) to prevent SSRF.
 */
export function parseProblemUrl(rawUrl: string): ParsedProblemUrl | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:") {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname;

  if (host === "leetcode.com" || host === "www.leetcode.com") {
    const match = /^\/problems\/([a-z0-9-]+)(?:\/.*)?$/i.exec(path);
    if (!match) return null;
    const slug = match[1].toLowerCase();
    return {
      platform: "leetcode",
      slug,
      normalizedUrl: `https://leetcode.com/problems/${slug}/`,
    };
  }

  if (host === "hackerrank.com" || host === "www.hackerrank.com") {
    const match = /^\/challenges\/([a-z0-9-]+)(?:\/.*)?$/i.exec(path);
    if (!match) return null;
    const slug = match[1].toLowerCase();
    return {
      platform: "hackerrank",
      slug,
      normalizedUrl: `https://www.hackerrank.com/challenges/${slug}/problem`,
    };
  }

  if (host === "codeforces.com" || host === "www.codeforces.com") {
    const problemsetMatch =
      /^\/problemset\/problem\/(\d+)\/([a-z0-9]+)\/?$/i.exec(path);
    const contestMatch =
      /^\/contest\/(\d+)\/problem\/([a-z0-9]+)\/?$/i.exec(path);
    const match = problemsetMatch ?? contestMatch;
    if (!match) return null;
    const contestId = match[1];
    const problemIndex = match[2].toUpperCase();
    return {
      platform: "codeforces",
      slug: `${contestId}${problemIndex}`,
      contestId,
      problemIndex,
      normalizedUrl: `https://codeforces.com/problemset/problem/${contestId}/${problemIndex}`,
    };
  }

  return null;
}

async function fetchWithTimeout(
  url: string,
  init?: RequestInit
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLeetCodeProblem(
  parsed: ParsedProblemUrl
): Promise<FetchedProblemResult> {
  const query = `
    query questionData($titleSlug: String!) {
      question(titleSlug: $titleSlug) {
        questionFrontendId
        title
        difficulty
        content
        exampleTestcases
        topicTags {
          name
        }
        codeSnippets {
          lang
          langSlug
          code
        }
      }
    }
  `;

  const res = await fetchWithTimeout("https://leetcode.com/graphql", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Referer: parsed.normalizedUrl,
      "User-Agent": "Mozilla/5.0 (compatible; VisualMindAI/1.0)",
    },
    body: JSON.stringify({
      query,
      variables: { titleSlug: parsed.slug },
    }),
  });

  if (!res.ok) {
    return {
      ok: false,
      error: `LeetCode returned status ${res.status}. You can paste the problem statement directly instead.`,
    };
  }

  const json = (await res.json()) as {
    data?: {
      question?: {
        questionFrontendId?: string;
        title?: string;
        difficulty?: string;
        content?: string | null;
        exampleTestcases?: string;
        topicTags?: Array<{ name: string }>;
        codeSnippets?: Array<{ lang: string; langSlug: string; code: string }>;
      } | null;
    };
  };

  const q = json.data?.question;
  if (!q || !q.title) {
    return {
      ok: false,
      error:
        "Could not find that LeetCode problem (it may be premium-only or invalid).",
    };
  }

  if (!q.content) {
    return {
      ok: false,
      error: `LeetCode problem "${q.title}" appears to be premium-only. Paste the problem description directly instead.`,
    };
  }

  const tags = (q.topicTags ?? []).map((t) => t.name).join(", ");
  const body = stripHtmlToText(q.content);
  const preferredSnippet =
    q.codeSnippets?.find((s) => s.langSlug === "python3") ??
    q.codeSnippets?.find((s) => s.langSlug === "java") ??
    q.codeSnippets?.find((s) => s.langSlug === "javascript");

  const sections = [
    `Platform: LeetCode`,
    `Problem: ${q.questionFrontendId ? `${q.questionFrontendId}. ` : ""}${q.title} (${q.difficulty ?? "Medium"})`,
    tags ? `Topics: ${tags}` : "",
    `URL: ${parsed.normalizedUrl}`,
    "",
    "Problem Statement:",
    body,
    q.exampleTestcases
      ? `\nExample Testcases:\n${q.exampleTestcases}`
      : "",
    preferredSnippet
      ? `\nStarter Signature (${preferredSnippet.lang}):\n${preferredSnippet.code}`
      : "",
  ]
    .filter((line) => line !== "")
    .join("\n");

  return {
    ok: true,
    platform: "leetcode",
    title: q.title,
    extractedText: sections.slice(0, 8000),
  };
}

async function fetchHackerRankProblem(
  parsed: ParsedProblemUrl
): Promise<FetchedProblemResult> {
  const apiUrl = `https://www.hackerrank.com/rest/contests/master/challenges/${encodeURIComponent(
    parsed.slug
  )}`;
  const res = await fetchWithTimeout(apiUrl, {
    headers: {
      Accept: "application/json",
      "User-Agent": "Mozilla/5.0 (compatible; VisualMindAI/1.0)",
    },
  });

  if (!res.ok) {
    return {
      ok: false,
      error: `HackerRank returned status ${res.status}. Paste the problem statement directly instead.`,
    };
  }

  const json = (await res.json()) as {
    model?: {
      name?: string;
      difficulty_name?: string;
      preview?: string;
      problem_statement?: string;
      input_format?: string;
      constraints?: string;
      output_format?: string;
      body_html?: string;
    };
  };

  const m = json.model;
  if (!m || !m.name) {
    return {
      ok: false,
      error: "Could not find that HackerRank challenge.",
    };
  }

  const statementParts = [
    m.problem_statement ? stripHtmlToText(m.problem_statement) : "",
    m.input_format ? `Input Format:\n${stripHtmlToText(m.input_format)}` : "",
    m.constraints ? `Constraints:\n${stripHtmlToText(m.constraints)}` : "",
    m.output_format ? `Output Format:\n${stripHtmlToText(m.output_format)}` : "",
  ].filter(Boolean);

  const fallbackBody =
    statementParts.length > 0
      ? statementParts.join("\n\n")
      : stripHtmlToText(m.body_html ?? m.preview ?? "");

  if (!fallbackBody) {
    return {
      ok: false,
      error:
        "HackerRank challenge details could not be extracted. Paste the problem text directly instead.",
    };
  }

  const sections = [
    `Platform: HackerRank`,
    `Problem: ${m.name}${m.difficulty_name ? ` (${m.difficulty_name})` : ""}`,
    `URL: ${parsed.normalizedUrl}`,
    "",
    fallbackBody,
  ].join("\n");

  return {
    ok: true,
    platform: "hackerrank",
    title: m.name,
    extractedText: sections.slice(0, 8000),
  };
}

async function fetchCodeforcesProblem(
  parsed: ParsedProblemUrl
): Promise<FetchedProblemResult> {
  const res = await fetchWithTimeout(parsed.normalizedUrl, {
    headers: {
      Accept: "text/html",
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    },
  });

  if (res.ok) {
    const html = await res.text();
    const statementIdx = html.indexOf('<div class="problem-statement">');
    if (statementIdx !== -1) {
      const slice = html.slice(statementIdx, statementIdx + 30000);
      const titleMatch = /<div class="title">([^<]+)<\/div>/i.exec(slice);
      const title = titleMatch
        ? stripHtmlToText(titleMatch[1])
        : `Codeforces ${parsed.contestId}${parsed.problemIndex}`;
      const text = stripHtmlToText(slice);
      if (text.length > 40) {
        return {
          ok: true,
          platform: "codeforces",
          title,
          extractedText: [
            `Platform: Codeforces`,
            `Problem: ${title} (Contest ${parsed.contestId}, Problem ${parsed.problemIndex})`,
            `URL: ${parsed.normalizedUrl}`,
            "",
            text,
          ]
            .join("\n")
            .slice(0, 8000),
        };
      }
    }
  }

  return {
    ok: false,
    error:
      "Codeforces blocked automated fetching for this problem. Please copy and paste the problem statement directly into the notes box.",
  };
}

export async function fetchProblemFromUrl(
  rawUrl: string
): Promise<FetchedProblemResult> {
  const parsed = parseProblemUrl(rawUrl);
  if (!parsed) {
    return {
      ok: false,
      error:
        "Please enter a valid https:// link to a LeetCode, HackerRank, or Codeforces problem.",
    };
  }

  try {
    if (parsed.platform === "leetcode") {
      return await fetchLeetCodeProblem(parsed);
    }
    if (parsed.platform === "hackerrank") {
      return await fetchHackerRankProblem(parsed);
    }
    return await fetchCodeforcesProblem(parsed);
  } catch {
    return {
      ok: false,
      error: `Timed out or failed while fetching from ${parsed.platform}. You can paste the problem statement directly instead.`,
    };
  }
}
