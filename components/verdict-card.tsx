"use client"

import { Volume2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import type { VerdictType } from "@/components/session-history"

export interface VerdictResult {
  verdict: VerdictType
  sentence: string
  proofPoints: { title: string; description: string }[]
}

interface VerdictCardProps {
  result: VerdictResult
  onPlayTTS: () => void
}

const verdictStyles: Record<
  VerdictType,
  { border: string; badge: string; label: string }
> = {
  TRUE: {
    border: "border-l-verdict-true",
    badge: "bg-verdict-true/15 text-verdict-true border border-verdict-true/40",
    label: "TRUE",
  },
  FALSE: {
    border: "border-l-verdict-false",
    badge: "bg-verdict-false/15 text-verdict-false border border-verdict-false/40",
    label: "FALSE",
  },
  UNVERIFIED: {
    border: "border-l-verdict-unverified",
    badge: "bg-verdict-unverified/15 text-verdict-unverified border border-verdict-unverified/40",
    label: "UNVERIFIED",
  },
}

export function VerdictCard({ result, onPlayTTS }: VerdictCardProps) {
  const style = verdictStyles[result.verdict]

  return (
    <div
      className={cn(
        "animate-slide-up-fade rounded-lg bg-card border border-border border-l-4 p-4",
        style.border
      )}
    >
      {/* Top row: verdict badge + TTS button */}
      <div className="flex items-start justify-between mb-3">
        <span
          className={cn(
            "text-base font-extrabold px-3 py-1 rounded-full tracking-widest uppercase",
            style.badge
          )}
        >
          {style.label}
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="w-8 h-8 text-muted-foreground hover:text-foreground shrink-0"
          onClick={onPlayTTS}
          aria-label="Play verdict aloud"
        >
          <Volume2 className="w-4 h-4" />
        </Button>
      </div>

      {/* Spoken sentence */}
      <p className="text-sm italic text-foreground/70 mb-4 leading-relaxed">
        &ldquo;{result.sentence}&rdquo;
      </p>

      {/* Proof Points */}
      <div>
        <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
          Proof Points
        </h4>
        <ul className="flex flex-col gap-2">
          {result.proofPoints.map((point, i) => (
            <li key={i} className="flex gap-2">
              <span className="text-primary mt-0.5 shrink-0 text-xs">&#9658;</span>
              <div>
                <p className="text-xs font-semibold text-foreground leading-snug">
                  {point.title}
                </p>
                <p className="text-xs text-muted-foreground leading-snug">
                  {point.description}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
