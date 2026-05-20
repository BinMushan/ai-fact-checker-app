import { NextRequest, NextResponse } from "next/server"
import { getLanguageById, type AppLanguageId } from "@/lib/languages"

const VALSEA_TRANSCRIBE_URL = "https://api.valsea.ai/v1/audio/transcriptions"

const APP_IDS: AppLanguageId[] = ["en", "ta", "si", "singlish"]

function isAppLanguageId(v: string): v is AppLanguageId {
  return APP_IDS.includes(v as AppLanguageId)
}

export async function POST(req: NextRequest) {
  const key = process.env.VALSEA_API_KEY
  if (!key) {
    return NextResponse.json(
      { error: "VALSEA_API_KEY is missing from environment" },
      { status: 500 }
    )
  }

  try {
    const formData = await req.formData()
    const file = formData.get("file")
    const languageIdRaw = formData.get("languageId")

    if (!(file instanceof Blob) || file.size < 32) {
      return NextResponse.json({ error: "Audio file required" }, { status: 422 })
    }

    const languageId =
      typeof languageIdRaw === "string" && isAppLanguageId(languageIdRaw)
        ? languageIdRaw
        : "en"

    const valseaLanguage = getLanguageById(languageId).valseaTranscribeLanguage

    const upstream = new FormData()
    const ext = file.type.includes("webm") ? "webm" : "audio"
    upstream.append("file", file, `segment.${ext}`)
    upstream.append("model", "valsea-transcribe")
    upstream.append("language", valseaLanguage)
    upstream.append("response_format", "json")

    const res = await fetch(VALSEA_TRANSCRIBE_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
      },
      body: upstream,
    })

    if (!res.ok) {
      const detail = (await res.text()).slice(0, 500)
      console.error("VALSEA transcribe error:", res.status, detail)
      if (res.status === 429) {
        return NextResponse.json(
          { error: "Transcription rate limited. Wait a moment and try again." },
          { status: 429 }
        )
      }
      if (res.status === 401 || res.status === 403) {
        return NextResponse.json({ error: "Invalid VALSEA API key" }, { status: 502 })
      }
      return NextResponse.json(
        { error: "Transcription service error" },
        { status: 502 }
      )
    }

    const data = (await res.json()) as { text?: string }
    const text = typeof data.text === "string" ? data.text.trim() : ""

    return NextResponse.json({ text })
  } catch (err) {
    console.error("Transcribe route error:", err)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
