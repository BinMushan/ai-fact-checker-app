"use client"

import { Mic, Square } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { WaveformRing, type ListenerState } from "@/components/waveform-ring"
import { VerdictCard, type VerdictResult } from "@/components/verdict-card"
import { cn } from "@/lib/utils"
import type { AppLanguage, AppLanguageId } from "@/lib/languages"

const LANGUAGE_FLAGS: Record<string, string> = {
  English: "🇬🇧",
  Sinhala: "🇱🇰",
  Tamil: "🇮🇳",
  Singlish: "🇸🇬",
}

interface LivePanelProps {
  languages: AppLanguage[]
  languageId: AppLanguageId
  onLanguageChange: (id: AppLanguageId) => void
  languageSelectDisabled: boolean
  listenerState: ListenerState
  isActive: boolean
  transcript: string
  selectedLanguage: AppLanguage
  latestVerdict: VerdictResult | null
  onToggle: () => void
  onPlayTTS: () => void
}

export function LivePanel({
  languages,
  languageId,
  onLanguageChange,
  languageSelectDisabled,
  listenerState,
  isActive,
  transcript,
  selectedLanguage,
  latestVerdict,
  onToggle,
  onPlayTTS,
}: LivePanelProps) {
  const flag = LANGUAGE_FLAGS[selectedLanguage.label] ?? "🌐"

  return (
    <main className="flex flex-col flex-1 min-h-0 overflow-y-auto px-4 md:px-6 py-6 gap-6">
      {/* Status Section */}
      <section className="flex flex-col items-center gap-4">
        <WaveformRing state={listenerState} />

        <div className="flex flex-col items-center gap-2 w-full max-w-sm">
          <label
            htmlFor="truthlens-lang"
            className="text-xs font-medium text-muted-foreground self-start"
          >
            Language
          </label>
          <Select
            value={languageId}
            onValueChange={(v) => onLanguageChange(v as AppLanguageId)}
            disabled={languageSelectDisabled}
          >
            <SelectTrigger id="truthlens-lang" className="w-full" aria-label="Speech and output language">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {languages.map((lang) => (
                <SelectItem key={lang.id} value={lang.id}>
                  {lang.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <span className="inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full bg-secondary border border-border text-foreground/70">
          <span>{flag}</span>
          <span className="font-medium">{selectedLanguage.label}</span>
        </span>
      </section>

      {/* Live Transcript */}
      <section>
        <div className="rounded-xl bg-card border border-border p-4">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
            Live Transcript
          </p>
          <div className="min-h-[64px] flex items-start">
            {transcript ? (
              <p className="text-sm text-foreground leading-relaxed">
                {transcript}
                <span className="inline-block w-0.5 h-4 bg-primary ml-0.5 animate-blink-cursor align-middle" />
              </p>
            ) : (
              <p className="text-sm text-muted-foreground/50 italic">
                Start speaking — your words will appear here...
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Latest Verdict */}
      {latestVerdict && (
        <section>
          <VerdictCard result={latestVerdict} onPlayTTS={onPlayTTS} />
        </section>
      )}

      {/* Spacer to push control bar down */}
      <div className="flex-1" />

      {/* Control Bar */}
      <section className="flex flex-col items-center gap-2 pb-2">
        <Button
          size="lg"
          className={cn(
            "h-14 px-10 rounded-full text-base font-semibold gap-3 transition-all shadow-lg",
            isActive
              ? "bg-verdict-false hover:bg-verdict-false/90 text-white shadow-[0_0_24px_rgba(239,68,68,0.4)]"
              : "bg-verdict-true hover:bg-verdict-true/90 text-white shadow-[0_0_24px_rgba(34,197,94,0.35)]"
          )}
          onClick={onToggle}
          aria-label={isActive ? "Stop listening" : "Start listening"}
        >
          {isActive ? (
            <>
              <Square className="w-5 h-5 fill-current" />
              Stop
            </>
          ) : (
            <>
              <Mic className="w-5 h-5" />
              Start Listening
            </>
          )}
        </Button>
        <p className="text-xs text-muted-foreground text-center max-w-md">
          Audio is transcribed with VALSEA using your selected language. After ~5 seconds without speech (or up to ~10
          seconds of continuous talking), the text is sent to Gemini for fact-checking.
        </p>
      </section>
    </main>
  )
}
