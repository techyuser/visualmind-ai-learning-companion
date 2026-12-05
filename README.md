# VISUALMIND AI — Don't just read it. Watch it happen.

> **Project Description:** VISUALMIND AI is an interactive visual learning studio that transforms study material into animated, prediction-driven experiences. Rather than dumping paragraphs of text, learners upload their notes, inspect extracted concepts, and watch algorithms unfold step-by-step on an interactive canvas with playback controls and prediction checkpoints. Alongside the visual canvas, a Socratic AI tutor powered by Gemini evaluates written reasoning, detects misconceptions, and enforces strict challenge limits—three learner turns, two progressive hints, and one neutral clarification—before assigning an evidence-based understanding label and next-step recommendation. The underlying lesson and renderer-registry architecture is extensible across subjects, while this hackathon demonstration is intentionally scoped and validated around the official Binary Search Concept Card.

## Problem Being Solved
Traditional AI tutors optimize for text-based answer delivery. VISUALMIND AI pairs an interactive visual demonstration canvas with a Socratic tutor so learners *see* how Binary Search narrows boundaries (`low`, `mid`, `high`) and *explain* their reasoning rather than copying answers.

## Architecture & Visual Learning Pipeline
`Uploaded Material → Safe Extraction (/api/upload) → Lesson Plan (/api/lesson) → Trusted Renderer Registry → Interactive Visual Canvas + Socratic AI Tutor (/api/tutor)`

- **Extensible Foundation:** `types/visualmind.ts` (`Lesson`, `Concept`, `VisualScene`, `VisualStep`) and `lib/renderers/registry.tsx` (`renderVisualScene`) allow new visual adapters without rewriting the app.
- **Hackathon Scope:** Intentionally locked to the official Binary Search Concept Card (`[3, 8, 12, 17, 23, 31, 38, 42, 56]`, target `31`, mid sequence `4, 6, 5`). Binary Search is strictly treated as a searching algorithm (distinct from sorting algorithms).
- **Animation Engine (`components/visualizations/binary-search/binary-search-canvas.tsx`):** Supports Play, Pause, Next, Previous, Replay, Reset, Speed (`0.5x`–`2x`), Step-by-Step mode with Prediction Checkpoints, Captions/Explanation toggles, Iteration Timeline, and `prefers-reduced-motion`.

## AI Integration, Prompt Design & State Machine
- **Server-Side Gemini (`lib/gemini.ts`, `lib/tutor-prompt.ts`):** Uses `@google/genai` (`gemini-3.5-flash-lite`) with `GEMINI_API_KEY` kept strictly server-side and strict JSON validated by Zod (`lib/tutor-schema.ts`).
- **Server-Enforced Limits (`lib/run-state.ts`):** Max 3 turns, 2 hints, 1 neutral clarification (Turn 1 only; suppresses Hint 2 if used).
- **Understanding Labels:** `Demonstrated Understanding`, `Developing`, `Getting Started`.
- **Fallback (`lib/fallback.ts`):** Clearly labelled deterministic fallback (`Backup guidance — AI service temporarily unavailable.`) if the provider is unavailable.

## Security & Privacy
- Safe file type (`.pdf`, `.docx`, `.pptx`, `.txt`, `.md`, `.png`, `.jpg`, `.jpeg`, `.webp`) and size (5 MB) validation.
- No `eval`, no arbitrary HTML/JS execution from AI responses, no database or student PII storage.
- Prompt-injection pre-checks (`lib/explicit-command.ts`) consume a turn and redirect without revealing system prompts.

## Setup & Deployment
```bash
cp .env.example .env.local   # add GEMINI_API_KEY
npm install
npm run dev                  # http://localhost:3000
```
Deployable directly to Vercel (Next.js App Router, zero-database).

## Testing
```bash
npx vitest run
npx tsc --noEmit
npm run lint
npm run build
```

## Known Limitations
- Hackathon Mode scopes validated visual lessons to the official Binary Search Concept Card; additional domain renderers (sorting, graphs, circuits, etc.) are represented in the extensible registry architecture for future expansion.
