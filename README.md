# VISUALMIND AI — Don't Just Read It. Watch It Happen.

> **Project Description:** VISUALMIND AI is an interactive visual learning studio that transforms study material into animated, prediction-driven experiences. Rather than dumping paragraphs of text, learners upload their notes, inspect extracted concepts, and watch algorithms and system architectures unfold step-by-step on an interactive canvas with playback controls and prediction checkpoints. Alongside the visual canvas, a Universal Socratic AI Reasoning Engine powered by Gemini evaluates written reasoning, detects misconceptions, and enforces strict challenge limits—three learner turns, two progressive hints, and one neutral clarification—before assigning an evidence-based understanding label and next-step recommendation. Learners can also practise with PSET-level MCQs (up to 50 questions with a 20-question milestone and Challenger Round) and an interactive Coding Lab IDE.

---

## 1. Problem Statement & Solution

### The Problem
Traditional AI learning tools optimize for **instant answer delivery**, encouraging learners to copy solutions instead of building mental models. Static text explanations also fail to show how state, memory, and boundaries evolve over time.

### Our Solution
**VISUALMIND AI** pairs **interactive visual demonstrations** with a **Socratic AI tutor**:
1. **See It Happen:** Concepts are rendered as interactive step-by-step animations (array pointers, nested memory/architecture diagrams like Stack vs. Heap vs. String Constant Pool, and concrete code examples) with **Prediction Checkpoints** before transitions.
2. **Teach, Don't Tell:** A server-enforced Socratic state machine evaluates the learner's reasoning, asks **one focused question at a time**, adapts difficulty, and reveals worked solutions only when requested or after Turn 3.
3. **Upload Any Study Material:** Supports `.pdf`, `.docx`, `.pptx`, `.txt`, `.md`, `.png`, `.jpg`, `.jpeg`, and `.webp` to dynamically extract a `KnowledgeGraph`, deep concept explanations, visual lessons, PSET-calibrated MCQs, and coding problems.

### Target Users
- **Students & Self-Learners** studying programming, algorithms, data structures, or STEM subjects from lecture notes and problem sets.
- **Evaluators & Educators** testing Socratic tutoring guardrails, misconception detection, and visual concept walkthroughs.

---

## 2. Technical Architecture

```text
Uploaded Material (.pdf, .docx, .pptx, .txt, .png, .jpg, .webp)
   │
   ▼
POST /api/upload          ──▶ Safe validation (5 MB max, extension check, no execution)
   │
   ▼
POST /api/lesson          ──▶ Parallel Gemini pipeline:
   │                          1. KnowledgeAnalyzer (KnowledgeGraph: concepts, prerequisites, misconceptions)
   │                          2. Lesson & Visual Scene Builder (nested containers, pointers, checkpoints)
   │                          3. PSET-level MCQs + Coding Lab problems
   ▼
Trusted Renderer Registry ──▶ Interactive React Canvases (no eval, no arbitrary HTML/JS)
   ├── BinarySearchCanvas (array cells, low/mid/high pointers, prediction checkpoints)
   └── ConceptBlocksCanvas (concrete example code, nested containers, reference pointers)
   │
   ▼
Interactive Learning Workspace
   ├── Visual Lesson      ──▶ Play, Pause, Next/Prev, Replay, Reset, Speed (0.5x–2x), Timeline
   ├── Concept Overview   ──▶ Deep Concept Explanations + Collapsible Concept Notes
   ├── Practice           ──▶ Up to 50 MCQs (20-MCQ Milestone + Challenger Round) + Socratic Tutor
   ├── Coding Lab         ──▶ Line-numbered IDE, Run & Test Cases, Step-by-Step Trace, Solution
   └── Understanding Summary ─▶ Evidence-based label + 1 personalized next-step recommendation
```

### Repository Structure
```text
app/
  page.tsx                    # Entry point rendering VisualMindWorkspace
  layout.tsx                  # Root metadata and Geist typography
  globals.css                 # Warm-white editorial theme and dot-grid stage styles
  api/
    tutor/route.ts            # Server-enforced Socratic tutor & state-machine endpoint
    upload/route.ts           # Safe document upload & text/multimodal extraction
    lesson/route.ts           # Dynamic Lesson + KnowledgeGraph + CodingProblem generator
    mcqs/route.ts             # Parallel 10-question batch MCQ & Challenger Round generator
    code-eval/route.ts        # Safe code test-case simulator & line-by-line tracer
components/
  landing/welcome-screen.tsx  # Editorial hero + animated 3-stage pipeline preview
  upload/upload-step.tsx      # Drag-and-drop upload, preview, 5-stage progress
  concepts/concept-selection.tsx
  workspace/visualmind-workspace.tsx
  visualizations/
    binary-search/binary-search-canvas.tsx
    concept-blocks-canvas.tsx
  practice/mcq-practice.tsx   # 20-MCQ milestone gate, 50-MCQ expansion, Challenger Round
  coding/coding-lab.tsx       # Interactive IDE, test-case runner, step-by-step tracer
  problem-card.tsx
  tutor-chat.tsx
  run-summary.tsx
lib/
  ai/
    gemini-client.ts          # Centralized server-side GoogleGenAI client & model config
    json-utils.ts             # Safe JSON fence stripping & prose-wrapped extraction
    knowledge-analyzer.ts     # Module 1: Dynamic KnowledgeGraph extractor
    socratic-engine.ts        # Modules 2–5: Assessor, Strategist, Question Generator, Visualizer
    socratic-schema.ts        # Zod schemas for KnowledgeGraph, LearnerModel, SocraticResponse
  document/extract.ts         # File type/size validation and safe buffer extraction
  lessons/binary-search-lesson.ts
  renderers/registry.tsx      # Trusted visualType -> React component registry
  concept-card.ts             # Official Binary Search Concept Card & reference trace
  explicit-command.ts         # Prompt-injection, empty-input, and show-solution pre-checks
  fallback.ts                 # Clearly labelled deterministic fallback
  gemini.ts                   # Binary Search Gemini evaluator with 1-retry repair
  run-state.ts                # Pure server-enforced state machine
  tutor-prompt.ts             # Immutable system prompt & bounded context builder
  tutor-schema.ts             # Zod schemas for RunState and API contracts
tests/
  run-state.test.ts           # 11 tests for official challenge state machine
  visualmind.test.ts          # 6 tests for upload validation, Binary Search scene, JSON parser
  socratic-engine.test.ts     # 5 tests across 7 diverse academic subjects
docs/
  QUALITY_REPORT.md           # Code quality, security, accessibility, and test evidence
```

---

## 3. Official Challenge Alignment (Binary Search Mode)

Clicking **Explore a Demo** on the Welcome screen launches the validated **Binary Search** experience aligned with the official Concept Card:
- **Array:** `[3, 8, 12, 17, 23, 31, 38, 42, 56]` | **Target:** `31`
- **Reference Trace:** `low=0, high=8 → mid=4 (23) → low=5 → mid=6 (38) → high=5 → mid=5 (31)` (index `5`, `3` middle elements inspected).
- **Server-Enforced Limits (`lib/run-state.ts`):**
  - Maximum **3 learner turns** (every submission consumes 1 turn, including empty, off-topic, and prompt-injection messages).
  - Maximum **2 progressive hints** (`Hint 1`, `Hint 2`).
  - Maximum **1 neutral clarification** (Turn 1 only; if used, only Hint 1 may be issued thereafter, with no label penalty).
  - Explicit **Show Solution** ends the run immediately as `Getting Started`.
  - **Understanding Labels:** `Demonstrated Understanding` (correct before any hint), `Developing` (correct after hints), `Getting Started` (worked solution required).
  - Exactly **1 evidence-based next-step recommendation** per completed run.
  - **Start New Run** resets all counters, messages, `learnerModel`, and completion state.

---

## 4. Universal Socratic AI Engine & Practice Features

- **Dynamic KnowledgeGraph (`lib/ai/knowledge-analyzer.ts`):** Extracts subject, topic, concepts, prerequisites, misconceptions, relationships, and learning objectives from any uploaded material.
- **Adaptive Socratic Reasoning (`lib/ai/socratic-engine.ts`):** Follows `ASK → LISTEN → ASSESS → IDENTIFY GAP → GUIDE → QUESTION AGAIN → VERIFY UNDERSTANDING`, selecting among 10 teaching actions and 8 question strategies while asking **one focused question at a time** and tracking `LearnerModel`.
- **PSET-Calibrated 50-MCQ & Challenger Round (`components/practice/mcq-practice.tsx`):**
  - Generates concrete multi-step tracing and application MCQs.
  - Provides a **20-MCQ Milestone Gate** with options to **End Practice & View Summary** or **Continue to 50 MCQs (+30 more)**.
  - Offers a **Challenger Round (5 Hard MCQs)** on the same topic after completion.
- **Coding Lab IDE (`components/coding/coding-lab.tsx`):** Line-numbered code editor with Tab support, **Run & Test** against sample test cases, **Step Trace** (line-by-line variable states), and **Reference Solution**.

---

## 5. Security & Privacy Design

- **Server-Side API Key:** `GEMINI_API_KEY` is accessed exclusively on the server via `lib/ai/gemini-client.ts`; `.env.local` is excluded in `.gitignore`.
- **No Code Execution:** Uploaded files and Coding Lab submissions are never executed via `eval`, `Function`, or shell `exec`.
- **Prompt-Injection Defense:** Learner inputs and uploaded documents are treated as untrusted data; injection attempts are caught by `precheckLearnerInput()` (`lib/explicit-command.ts`) and redirected without leaking system prompts.
- **HTTP Security Headers (`next.config.ts`):** Sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, and `Permissions-Policy`.
- **No Student PII / No Database:** Session state lives in-memory on the client and is validated server-side per request.
- **Dependency Health:** `npm audit --omit=dev` reports **0 vulnerabilities**.

---

## 6. Accessibility Design

- **Skip Navigation:** Includes a `Skip to main content` link (`#main-content`).
- **Semantic Landmarks & ARIA:** Uses `<header>`, `<nav>`, `<main>`, `<aside>`, `role="tablist"`, `role="tab"`, `aria-selected`, `aria-expanded`, and `role="alert"` for error states.
- **Keyboard & Motion:** Full keyboard navigation, `focus-visible` outlines, and `motion-reduce:transition-none` support for `prefers-reduced-motion`.

---

## 7. Local Setup & Environment Variables

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   ```bash
   cp .env.example .env.local
   ```
   Set your Gemini API key in `.env.local`:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```
3. **Run development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

---

## 8. Testing & Verification

Run the full verification suite:
```bash
npx vitest run        # Unit & multi-subject tests
npx tsc --noEmit      # Strict TypeScript check
npm run lint          # ESLint check
npm run build         # Production Next.js build
npm audit --omit=dev  # Production dependency audit
```

**Verified Results:**
- **Vitest:** `22/22` tests passed across 3 suites (`tests/run-state.test.ts`, `tests/visualmind.test.ts`, `tests/socratic-engine.test.ts`).
- **TypeScript & ESLint:** `0` errors.
- **Production Build:** Compiled cleanly (`/`, `/api/code-eval`, `/api/lesson`, `/api/mcqs`, `/api/tutor`, `/api/upload`).

---

## 9. Deployment

Because VISUALMIND AI uses server-side Next.js API routes to protect `GEMINI_API_KEY`, deploy to a full-stack Next.js host (such as **Netlify** with `@netlify/plugin-nextjs` via `netlify.toml`, or **Vercel**):

### Deploy via Netlify CLI
```bash
netlify login
netlify init
netlify env:set GEMINI_API_KEY "your_gemini_api_key_here"
netlify deploy --build --prod
```

### Deploy via Vercel
Import the GitHub repository on [vercel.com](https://vercel.com), add `GEMINI_API_KEY` under **Project Settings → Environment Variables**, and deploy.

---

## 10. Known Limitations & Roadmap

- **Known Limitations:**
  - **Hacks/No Database:** Run history and uploaded notes exist only for the active browser session and are not persisted to a database.
  - **Code Lab Simulation:** `POST /api/code-eval` uses AI-simulated execution and line-by-line tracing rather than a containerized OS compiler sandbox.
  - **Domain Renderers:** The official demo uses the dedicated `BinarySearchCanvas`, while uploaded topics render via the general `ConceptBlocksCanvas` (nested containers, pointers, and concrete code examples).
- **Roadmap:**
  - Add dedicated interactive renderers for graphs/trees, sorting bar charts, and physics/circuit simulations via `lib/renderers/registry.tsx`.
  - Add optional containerized WebAssembly (WASM) execution for JavaScript/Python in Coding Lab.
