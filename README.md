# TruthLens — AI Fact Checker

A real-time AI-powered fact-checking app that listens to speech, transcribes it, and instantly verifies claims using Google Gemini or OpenAI.

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue?logo=typescript)
![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-4-38bdf8?logo=tailwindcss)
![License](https://img.shields.io/badge/License-MIT-green)

---

## Features

- **Live Voice Capture** — records microphone input using the browser's Web Speech API
- **Speech-to-Text** — transcribes spoken words via the Valsea API
- **AI Fact-Checking** — verifies claims with OpenAI (GPT-4o-mini) as the primary engine, falling back to Google Gemini
- **Verdict Cards** — displays `TRUE`, `FALSE`, or `UNVERIFIED` with supporting proof points
- **Text-to-Speech** — reads verdicts aloud using the browser's SpeechSynthesis API
- **Session History** — tracks all fact-checks across multiple conversations
- **Report Panel** — shows session stats (true/false/unverified counts)
- **Export Reports** — download session data as JSON or print as PDF
- **Multi-language Support** — supports multiple BCP-47 language codes for transcription
- **Responsive UI** — desktop sidebar layout + mobile bottom-sheet navigation
- **Dark / Light Mode** — theme toggle via `next-themes`

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript 5.7 |
| Styling | Tailwind CSS 4 + shadcn/ui |
| AI — Fact Check | OpenAI GPT-4o-mini / Google Gemini |
| AI — Transcription | Valsea Speech-to-Text API |
| State | React hooks (`useState`, `useCallback`) |
| Components | Radix UI primitives via shadcn/ui |
| Icons | Lucide React |

---

## Getting Started

### Prerequisites

- Node.js 18+
- npm or pnpm
- API keys (see [Environment Variables](#environment-variables))

### Installation

```bash
# Clone the repository
git clone https://github.com/BinMushan/ai-fact-checker-app.git
cd ai-fact-checker-app

# Install dependencies
npm install
# or
pnpm install
```

### Environment Variables

Copy `.env.example` to `.env.local` and fill in your API keys:

```bash
cp .env.example .env.local
```

```env
# Valsea — Speech-to-Text (https://valsea.ai)
VALSEA_API_KEY=your_valsea_key

# OpenAI — Primary fact-checker (https://platform.openai.com/api-keys)
OPENAI_API_KEY=your_openai_key
# OPENAI_FACTCHECK_MODEL=gpt-4o-mini   # optional, defaults to gpt-4o-mini

# Google Gemini — Fallback fact-checker (https://aistudio.google.com)
GEMINI_API_KEY=your_gemini_key
```

> **Note:** You need at least one of `OPENAI_API_KEY` or `GEMINI_API_KEY`. OpenAI is used first; Gemini is the fallback.

### Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Project Structure

```
ai-fact-checker-app/
├── app/
│   ├── api/
│   │   ├── factcheck/route.ts   # AI fact-checking endpoint (OpenAI → Gemini fallback)
│   │   └── transcribe/route.ts  # Valsea speech-to-text endpoint
│   ├── layout.tsx
│   ├── page.tsx                 # Main TruthLens page
│   └── globals.css
├── components/
│   ├── live-panel.tsx           # Center panel with waveform and verdict
│   ├── report-panel.tsx         # Session stats and export controls
│   ├── session-history.tsx      # Left sidebar conversation list
│   ├── top-navbar.tsx           # Navigation bar
│   ├── verdict-card.tsx         # TRUE / FALSE / UNVERIFIED card
│   ├── waveform-ring.tsx        # Animated microphone waveform
│   └── ui/                      # shadcn/ui component library
├── hooks/
│   ├── useVoiceCapture.ts       # Microphone capture + transcription logic
│   └── useSessionHistory.ts     # Conversation and history state management
├── lib/
│   ├── languages.ts             # Supported language definitions
│   ├── types.ts                 # Shared TypeScript types
│   └── utils.ts                 # Utility helpers
├── public/                      # Static assets
├── .env.example                 # Environment variable template
└── next.config.mjs
```

---

## API Routes

### `POST /api/transcribe`
Sends audio data to the Valsea API and returns a transcript.

### `POST /api/factcheck`
Accepts a text statement and returns a JSON verdict:
```json
{
  "verdict": "TRUE" | "FALSE" | "UNVERIFIED",
  "sentence": "Brief explanation of the verdict.",
  "proofPoints": [
    { "title": "Point title", "description": "Supporting detail." }
  ]
}
```
Uses OpenAI GPT-4o-mini as the primary model, with Google Gemini as the automatic fallback.

---

## Deployment

Deploy to Vercel in one click:

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/BinMushan/ai-fact-checker-app)

Remember to add your environment variables in the Vercel project settings.

---

## License

This project is licensed under the [MIT License](LICENSE).
