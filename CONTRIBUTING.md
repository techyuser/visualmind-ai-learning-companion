# Contributing to VisualMind AI

Contributions, bug reports, and pull requests are welcome!

## Local Setup

```bash
git clone https://github.com/techyuser/visualmind-ai-learning-companion.git
cd visualmind-ai-learning-companion
npm install
cp .env.example .env.local
npm run dev
```

## Checks Before Opening a PR

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Guidelines

- Never expose `GEMINI_API_KEY` or `EVAL_LAB_TOKEN` to the client or commit `.env.local`.
- Add or update Vitest unit tests when changing core logic or parsing utilities.
- Keep PRs focused and describe how you verified your changes.
