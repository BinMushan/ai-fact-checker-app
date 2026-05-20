"use client"

import { cn } from "@/lib/utils"

export type ListenerState = "idle" | "listening" | "analyzing"

interface WaveformRingProps {
  state: ListenerState
}

const stateConfig = {
  idle: {
    label: "Ready to Listen",
    ringClass: "border-ring-idle",
    textClass: "text-muted-foreground",
    dotClass: "bg-muted-foreground",
    shadow: "",
    animation: "",
  },
  listening: {
    label: "Listening...",
    ringClass: "border-ring-listening",
    textClass: "text-[#3B82F6]",
    dotClass: "bg-[#3B82F6]",
    shadow: "shadow-[0_0_32px_4px_rgba(59,130,246,0.35)]",
    animation: "animate-pulse-ring",
  },
  analyzing: {
    label: "Analyzing...",
    ringClass: "border-[#A855F7]",
    textClass: "text-[#A855F7]",
    dotClass: "bg-[#A855F7]",
    shadow: "shadow-[0_0_32px_4px_rgba(168,85,247,0.35)]",
    animation: "animate-spin-ring",
  },
}

export function WaveformRing({ state }: WaveformRingProps) {
  const cfg = stateConfig[state]

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Outer halo */}
      <div className="relative flex items-center justify-center">
        {/* Halo ring */}
        <div
          className={cn(
            "absolute w-36 h-36 rounded-full border-2 opacity-25",
            cfg.ringClass,
            state !== "idle" ? "scale-110" : ""
          )}
        />
        {/* Main ring */}
        <div
          className={cn(
            "w-28 h-28 rounded-full border-4 flex items-center justify-center",
            cfg.ringClass,
            cfg.shadow,
            state === "analyzing" ? "animate-spin-ring" : state === "listening" ? "animate-pulse-ring" : ""
          )}
        >
          {/* Inner waveform bars */}
          <div className="flex items-center gap-1">
            {[0, 1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className={cn(
                  "w-1 rounded-full",
                  cfg.dotClass,
                  state !== "idle" ? "animate-waveform-bar" : "opacity-40"
                )}
                style={{
                  height: state === "idle" ? "12px" : "20px",
                  animationDelay: `${i * 120}ms`,
                  animationDuration: state === "analyzing" ? "0.6s" : "0.9s",
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* State label */}
      <div className="flex items-center gap-2">
        <div
          className={cn(
            "w-2 h-2 rounded-full",
            cfg.dotClass,
            state === "listening" ? "animate-pulse" : state === "analyzing" ? "animate-ping" : "opacity-50"
          )}
        />
        <span className={cn("text-sm font-medium tracking-wide", cfg.textClass)}>
          {cfg.label}
        </span>
      </div>
    </div>
  )
}
