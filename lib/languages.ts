export type AppLanguageId = "en" | "ta" | "si" | "singlish"

export interface AppLanguage {
  id: AppLanguageId
  label: string
  /** BCP-47 tag for Web Speech API + Speech Synthesis */
  bcp47: string
  /**
   * VALSEA `/v1/audio/transcriptions` `language` field (see valsea.ai/docs/api/transcribe).
   */
  valseaTranscribeLanguage: string
}

export const APP_LANGUAGES: AppLanguage[] = [
  { id: "en", label: "English", bcp47: "en-US", valseaTranscribeLanguage: "english" },
  { id: "ta", label: "Tamil", bcp47: "ta-IN", valseaTranscribeLanguage: "tamil" },
  /** If transcription errors, confirm the exact code in VALSEA docs for Sinhala. */
  { id: "si", label: "Sinhala", bcp47: "si-LK", valseaTranscribeLanguage: "sinhala" },
  // Valsea has no "singlish" code — use "english" as the transcription language
  { id: "singlish", label: "Singlish", bcp47: "en-SG", valseaTranscribeLanguage: "english" },
]

export function getLanguageById(id: AppLanguageId): AppLanguage {
  return APP_LANGUAGES.find((l) => l.id === id) ?? APP_LANGUAGES[0]
}
