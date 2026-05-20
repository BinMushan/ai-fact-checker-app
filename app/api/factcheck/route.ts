import { NextRequest, NextResponse } from "next/server"
import { GoogleGenerativeAI } from "@google/generative-ai"

const LABEL_TO_CODE: Record<string, string> = {
  English: "en",
  Tamil: "ta",
  Sinhala: "si",
  Singlish: "en",
}

function buildPrompt(transcript: string, outputLanguage: string, languageCodeExpected: string): string {
  return `You are a real-time fact-checker. Analyze the following spoken statement.

Statement: "${transcript}"

The user selected output language: "${outputLanguage}". Write sentence, proof point titles, proof descriptions, and summary in THAT language. Do not infer a different language.

Your tasks:
1. Identify the main factual claim in the statement
2. Determine if it is TRUE, FALSE, or UNVERIFIED
3. Provide 2 to 4 proof points — each with a short title and one-sentence description

Important rules:
- If the statement is not a factual claim such as a question, greeting, or opinion then return verdict UNVERIFIED
- Return ONLY a valid JSON object
- No markdown formatting
- No text outside the JSON object
- No backticks or code fences

Return this exact JSON structure:
{
  "verdict": "TRUE",
  "sentence": "cleaned up version of the spoken claim",
  "language": "${outputLanguage}",
  "languageCode": "${languageCodeExpected}",
  "confidence": 90,
  "proofPoints": [
    {
      "title": "Short reference title here",
      "description": "One sentence explanation of this proof point."
    }
  ],
  "summary": "One sentence explaining why the verdict was given."
}`
}

function stripJsonFences(raw: string): string {
  return raw.replace(/```json/gi, "").replace(/```/g, "").trim()
}

function isRecord(x: unknown): x is Record<string, unknown> {
  return x != null && typeof x === "object" && !Array.isArray(x)
}

/** Parse and validate fact-check JSON from any model. */
function parseFactCheckResponse(
  rawText: string,
  outputLanguage: string,
  languageCodeExpected: string
) {
  const clean = stripJsonFences(rawText)
  let parsed: unknown
  try {
    parsed = JSON.parse(clean)
  } catch {
    console.error("Fact-check model returned non-JSON:", rawText.slice(0, 500))
    throw new Error("INVALID_JSON")
  }

  if (!isRecord(parsed) || !parsed.verdict || !parsed.sentence || !parsed.proofPoints) {
    throw new Error("MISSING_FIELDS")
  }

  const languageCode = LABEL_TO_CODE[outputLanguage] ?? (parsed.languageCode as string) ?? "en"

  return {
    ...parsed,
    language: outputLanguage,
    languageCode,
  }
}

async function factCheckWithOpenAI(apiKey: string, prompt: string): Promise<string> {
  const model = process.env.OPENAI_FACTCHECK_MODEL?.trim() || "gpt-4o-mini"
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "system",
          content:
            "You are a precise fact-checking assistant. Reply with a single valid JSON object only. No markdown or code fences.",
        },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.2,
    }),
  })

  const bodyText = await res.text()

  if (res.status === 429) {
    const err = new Error("OPENAI_RATE_LIMIT") as Error & { status?: number }
    err.status = 429
    throw err
  }

  if (!res.ok) {
    console.error("OpenAI fact-check error:", res.status, bodyText.slice(0, 400))
    throw new Error(`OPENAI_HTTP_${res.status}`)
  }

  let data: unknown
  try {
    data = JSON.parse(bodyText)
  } catch {
    throw new Error("OPENAI_INVALID_RESPONSE")
  }

  if (!isRecord(data)) throw new Error("OPENAI_INVALID_RESPONSE")

  const choices = data.choices
  const first = Array.isArray(choices) ? choices[0] : undefined
  const content =
    first && typeof first === "object" && first !== null && "message" in first
      ? (first.message as Record<string, unknown>)
      : undefined
  const text = typeof content?.content === "string" ? content.content : null
  if (!text?.length) throw new Error("OPENAI_EMPTY_CONTENT")

  return text
}

async function factCheckWithGemini(apiKey: string, prompt: string): Promise<string> {
  const genAI = new GoogleGenerativeAI(apiKey)
  const model = genAI.getGenerativeModel({ model: "gemini-flash-latest" })
  const geminiResult = await model.generateContent(prompt)
  return geminiResult.response.text()
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const transcript = body.transcript
    const languageRaw = typeof body.language === "string" ? body.language.trim() : ""
    const outputLanguage = languageRaw || "English"

    if (!transcript || transcript.trim().length < 3) {
      return NextResponse.json({ error: "Empty transcript" }, { status: 422 })
    }

    const openaiKey = process.env.OPENAI_API_KEY?.trim()
    const geminiKey = process.env.GEMINI_API_KEY?.trim()

    if (!openaiKey && !geminiKey) {
      return NextResponse.json(
        {
          error:
            "No AI keys configured. Set OPENAI_API_KEY and/or GEMINI_API_KEY in .env.local (OpenAI is tried first, then Gemini as fallback).",
        },
        { status: 500 }
      )
    }

    const languageCodeExpected = LABEL_TO_CODE[outputLanguage] ?? "en"
    const prompt = buildPrompt(transcript, outputLanguage, languageCodeExpected)

    let lastRateLimited = false
    const attempted: string[] = []

    /** OpenAI first when configured */
    if (openaiKey) {
      attempted.push("openai")
      try {
        const raw = await factCheckWithOpenAI(openaiKey, prompt)
        const out = parseFactCheckResponse(raw, outputLanguage, languageCodeExpected)
        return NextResponse.json(out)
      } catch (err: unknown) {
        const status =
          typeof err === "object" && err !== null && "status" in err ? (err as { status?: number }).status : undefined
        if (status === 429) lastRateLimited = true
        console.error("Fact-check OpenAI attempt failed:", err)
      }
    }

    if (geminiKey) {
      attempted.push("gemini")
      try {
        const raw = await factCheckWithGemini(geminiKey, prompt)
        const out = parseFactCheckResponse(raw, outputLanguage, languageCodeExpected)
        return NextResponse.json(out)
      } catch (err: unknown) {
        const msg = typeof err === "object" && err !== null && "message" in err ? String((err as Error).message) : ""
        if ((err as { status?: number })?.status === 429 || msg.includes("429")) {
          lastRateLimited = true
        }
        console.error("Fact-check Gemini attempt failed:", err)
      }
    }

    if (lastRateLimited) {
      return NextResponse.json(
        { error: "AI rate limit reached. Please wait a moment and try again." },
        { status: 429 }
      )
    }

    return NextResponse.json(
      {
        error: `Fact-check failed after trying: ${attempted.join(", ") || "none"}. Check server logs and API keys.`,
      },
      { status: 500 }
    )
  } catch (err: unknown) {
    console.error("Factcheck route error:", err)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
