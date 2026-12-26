<div align="center">

# K-Studies AI

**An AI-powered application guide for the Global Korea Scholarship (GKS) and Korean study opportunities.**

Grounded in official Study in Korea & NIIED source materials, served via a stateless Vercel serverless proxy using OpenRouter free models with an automatic offline fallback.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-k--studies--ai.vercel.app-5b8cff?style=flat-square&logo=vercel&logoColor=white)](https://k-studies-ai.vercel.app)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![OpenRouter](https://img.shields.io/badge/Inference-OpenRouter%20Free-111827?style=flat-square)](https://openrouter.ai)

[Live App](https://k-studies-ai.vercel.app) · [API Contract](#api-reference) · [Local Setup](#local-development) · [GKS Source Library](assets/gks/README.md)

</div>

---

## Features

- **GKS-Focused Guidance** — Answers questions on eligibility, Embassy vs. University tracks, required documents, recommendation letters, university selection, funding, deadlines, study plans, and scholarship-linked visa logistics.
- **Official Source Grounding** — Injects curated official GKS extracts from [`assets/gks/`](assets/gks/) into the server-owned system prompt (`server/k-studies-system.ts`) so responses prefer verified guidance over generic model memory.
- **No-Card Free AI Inference** — Calls OpenRouter through a server-side proxy using `OPENROUTER_MODEL` first, then rotates across free fallbacks (`openrouter/free`, `google/gemma-4-31b-it:free`, `nvidia/nemotron-3.5-lightning:free`).
- **Offline Source Fallback** — If OpenRouter is unconfigured, rate-limited, or unreachable, `POST /api/chat` automatically responds using matching passages from the local official GKS source library (`src/lib/gks-offline.ts`).
- **Cameroon-First Context** — Uses Cameroon as the working applicant context when no nationality is specified (and clearly states when country-specific guidance matters), switching immediately if another nationality is named.
- **Minimal Dark Chat UI** — Rotating starter prompt groups, one-click answer copy, clear-chat control, and responsive layout built with React, Tailwind CSS, and shadcn/ui.
- **API Key Isolation** — All AI requests go through `/api/chat`. Keys are server-only and never exposed to the browser bundle.

---

## Architecture

```mermaid
flowchart LR
    U["Browser UI (React + Vite)"] -->|"POST /api/chat"| A["Nitro Serverless Route\nroutes/api/chat.post.ts"]
    A -->|"System Prompt + Official GKS Context"| O["OpenRouter API\n(free model fallback chain)"]
    O -->|"Success (source: openrouter)"| U
    A -.->|"Timeout / error / no key"| F["Local GKS Source Library\nsrc/lib/gks-offline.ts"]
    F -.->|"Fallback (source: offline)"| U
```

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 8, React Router 6 |
| Styling & UI | Tailwind CSS 3, shadcn/ui (Radix UI), Lucide icons |
| Backend / API | Nitro (`preset: "vercel"`) file-based server route |
| AI Inference | OpenRouter Chat Completions API (`:free` fallback chain) |
| Hosting | Vercel |
| E2E Testing | Playwright |

---

## Local Development

### Prerequisites

- Node.js 22+ (Vercel production runs Node 24)
- `pnpm`

### Setup

```bash
git clone https://github.com/anbiabi/k-studies-ai.git
cd k-studies-ai
pnpm install
cp .env.example .env.local
```

Add your OpenRouter key to `.env.local` (free accounts work with `:free` models and require no credit card). If omitted, `/api/chat` runs using the offline GKS source library.

### Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Start the Vite + Nitro dev server on port `8080` |
| `pnpm build` | Build the client and Nitro Vercel serverless output (`.vercel/output/`) |
| `pnpm preview` | Preview the production build locally |
| `pnpm lint` | Run ESLint across the repository |
| `pnpm test` | Run Playwright E2E tests (`playwright-dyad.config.ts`) |

---

## Environment Variables

Configure these server-side only (in `.env.local` locally and in Vercel Project Settings for production). **Never prefix them with `VITE_`.**

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `OPENROUTER_API_KEY` | For live AI | — | Private OpenRouter API key |
| `OPENROUTER_MODEL` | No | `openrouter/free` | Primary model ID tried before fallback free models |
| `OPENROUTER_SITE_URL` | No | — | Optional `HTTP-Referer` header sent to OpenRouter |
| `OPENROUTER_SITE_NAME` | No | `K-Studies AI` | Optional `X-Title` header sent to OpenRouter |

See [`openrouter-protocol.md`](openrouter-protocol.md) for the full proxy protocol and operational notes.

---

## API Reference

### `POST /api/chat`

Accepts up to 20 messages (`role`: `"user"` or `"assistant"`, max 4,000 characters each). The system prompt is owned by the server and prepended on every request.

**Request**

```json
{
  "messages": [
    { "role": "user", "content": "What is the difference between Embassy and University Track?" }
  ]
}
```

**Response (live inference)**

```json
{
  "answer": "Embassy Track means applying through the Korean Embassy in your home country...",
  "source": "openrouter",
  "model": "openrouter/free"
}
```

**Response (offline fallback)**

```json
{
  "answer": "I could not reach the live AI service, so this answer uses matching passages...",
  "source": "offline"
}
```

---

## Deployment

The project is configured for Vercel with Nitro (`vite.config.ts` uses `preset: "vercel"` and `vercel.json` rewrites non-`/api/*` paths to `/index.html`).

```bash
pnpm build
vercel deploy --prebuilt --prod
```

---

## Project Structure

```text
k-studies-ai/
├── assets/gks/               # Official GKS manifests, extracts, and source links (2026 & 2027)
├── e2e-tests/                # Playwright end-to-end tests
├── routes/api/
│   └── chat.post.ts          # Serverless POST /api/chat handler (OpenRouter + offline fallback)
├── server/
│   ├── gks-assets.ts         # Server-side GKS context loader
│   ├── gks-source-extracts.ts# Curated official GKS text extracts
│   └── k-studies-system.ts   # Server-owned system prompt & scope guardrails
├── src/
│   ├── components/ui/        # shadcn/ui components
│   ├── lib/gks-offline.ts    # Offline GKS source library search & fallback answers
│   └── pages/Index.tsx       # Main chat interface
├── .env.example              # Server environment variable template
├── openrouter-protocol.md    # OpenRouter proxy & safety protocol
├── skill.md                  # K-Studies AI domain skill specification
├── system-instructions.md    # Core assistant behavior & grounding rules
├── vercel.json               # SPA rewrite rules (excluding /api/*)
└── vite.config.ts            # Vite + Nitro (Vercel preset) configuration
```

---

## Disclaimer

K-Studies AI is an independent study-preparation assistant and is **not affiliated with NIIED, Study in Korea, any Korean embassy, or any university**. Scholarship eligibility, quotas, deadlines, participating universities, and document requirements change each cycle — always verify final details against the current official GKS recruitment notice.
