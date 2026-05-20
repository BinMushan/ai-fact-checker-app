"use client"

import { useRef, useCallback, useEffect } from "react"
import type { ListenerState, FactCheckResponse } from "@/lib/types"
import type { AppLanguageId } from "@/lib/languages"

/** No voice activity this long ends the audio segment and sends it to Valsea. */
const SILENCE_COMMIT_MS = 5000
/** Hard cap on one MediaRecorder clip length. */
const MAX_SPEECH_SEGMENT_MS = 10000
/** Avoid chopping segments before the mic has warmed up. */
const MIN_SEGMENT_MS = 600
/** Skip near-empty uploads. */
const MIN_TRANSCRIBE_BYTES = 1800
/** RMS at or above this is treated as speech. */
const VOICE_RMS_THRESHOLD = 0.014

interface UseVoiceCaptureOptions {
  languageId: AppLanguageId
  speechLang: string
  languageLabel: string
  onTranscriptPartial: (text: string) => void
  onVerdictReady: (response: FactCheckResponse) => void
  onStateChange: (state: ListenerState) => void
  onError: (msg: string) => void
}

function pickRecorderMimeType(): string {
  const candidates = ["audio/webm;codecs=opus", "audio/webm"]
  if (typeof MediaRecorder !== "undefined") {
    for (const t of candidates) {
      if (MediaRecorder.isTypeSupported(t)) return t
    }
  }
  return "audio/webm"
}

export function useVoiceCapture({
  languageId,
  speechLang: _speechLang,
  languageLabel,
  onTranscriptPartial,
  onVerdictReady,
  onStateChange,
  onError,
}: UseVoiceCaptureOptions) {
  const streamRef = useRef<MediaStream | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const segmentChunksRef = useRef<BlobPart[]>([])
  const segmentMimeRef = useRef<string>("audio/webm")

  const isRunningRef = useRef(false)
  const languageIdRef = useRef(languageId)
  const languageLabelRef = useRef(languageLabel)

  /** 5s after last transcript text: send accumulated transcript to Gemini. */
  const textSilenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** Forces stop on the MediaRecorder instance that created this timer. */
  const segmentCapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const rafRef = useRef<number | null>(null)
  const segmentStartMsRef = useRef(0)
  const lastVoiceMsRef = useRef(0)
  const hadVoiceInSegmentRef = useRef(false)
  const segmentFinalizingRef = useRef(false)

  const bufferRef = useRef("")
  const analyzeChainRef = useRef(Promise.resolve())
  /** Bumped on every start/stop so late transcribe or fact-check never crosses session boundaries. */
  const listeningSessionIdRef = useRef(0)

  useEffect(() => {
    languageIdRef.current = languageId
  }, [languageId])

  useEffect(() => {
    languageLabelRef.current = languageLabel
  }, [languageLabel])

  const clearTextSilenceTimer = useCallback(() => {
    if (textSilenceTimerRef.current) {
      clearTimeout(textSilenceTimerRef.current)
      textSilenceTimerRef.current = null
    }
  }, [])

  const clearSegmentCapTimer = useCallback(() => {
    if (segmentCapTimerRef.current) {
      clearTimeout(segmentCapTimerRef.current)
      segmentCapTimerRef.current = null
    }
  }, [])

  const pushDisplay = useCallback(() => {
    const buf = bufferRef.current.trim()
    onTranscriptPartial(buf)
  }, [onTranscriptPartial])

  const analyzeText = useCallback(
    async (transcript: string) => {
      const sessionAtStart = listeningSessionIdRef.current

      if (!transcript || transcript.trim().length < 3) {
        if (isRunningRef.current) onStateChange("listening")
        return
      }

      onStateChange("analyzing")

      try {
        const res = await fetch("/api/factcheck", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transcript,
            language: languageLabelRef.current,
          }),
        })

        if (!res.ok) {
          let detail = ""
          try {
            const errJson = (await res.json()) as { error?: string }
            if (typeof errJson?.error === "string" && errJson.error.trim()) {
              detail = errJson.error.trim()
            }
          } catch {
            /* non-JSON error body */
          }
          if (!detail) {
            if (res.status === 429) {
              detail = "Too many AI requests. Please wait about a minute and try again."
            } else if (res.status === 422) {
              detail = "Nothing to analyze yet."
            } else if (res.status >= 500) {
              detail = "The fact-check service had a problem."
            } else {
              detail = "Fact-check could not complete."
            }
          }
          if (listeningSessionIdRef.current === sessionAtStart) {
            onError(`${detail} — continuing to listen`)
          }
          return
        }

        const data: FactCheckResponse = await res.json()
        if (listeningSessionIdRef.current !== sessionAtStart) return
        onTranscriptPartial(data.sentence)
        onVerdictReady(data)
      } catch (err) {
        console.error(err)
        if (listeningSessionIdRef.current === sessionAtStart) {
          onError("Analysis failed — continuing to listen")
        }
      } finally {
        if (isRunningRef.current) onStateChange("listening")
      }
    },
    [onTranscriptPartial, onVerdictReady, onStateChange, onError]
  )

  const flushTextBuffer = useCallback(() => {
    const text = bufferRef.current.trim()
    bufferRef.current = ""
    clearTextSilenceTimer()
    if (text.length < 3) return

    analyzeChainRef.current = analyzeChainRef.current
      .then(() => analyzeText(text))
      .catch(() => {})
  }, [analyzeText, clearTextSilenceTimer])

  const scheduleTextSilenceCommit = useCallback(() => {
    if (textSilenceTimerRef.current) clearTimeout(textSilenceTimerRef.current)
    textSilenceTimerRef.current = setTimeout(() => {
      textSilenceTimerRef.current = null
      flushTextBuffer()
    }, SILENCE_COMMIT_MS)
  }, [flushTextBuffer])

  const stopRaf = useCallback(() => {
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }, [])

  const startNewAudioSegment = useCallback(() => {
    const stream = streamRef.current
    if (!stream || !isRunningRef.current) return

    const segmentSession = listeningSessionIdRef.current

    clearSegmentCapTimer()

    const mimeType = pickRecorderMimeType()
    segmentMimeRef.current = mimeType
    segmentChunksRef.current = []
    segmentStartMsRef.current = Date.now()
    lastVoiceMsRef.current = segmentStartMsRef.current
    hadVoiceInSegmentRef.current = false
    segmentFinalizingRef.current = false

    try {
      const recorder = new MediaRecorder(stream, { mimeType })
      mediaRecorderRef.current = recorder

      recorder.addEventListener("dataavailable", (ev) => {
        if (ev.data.size > 0) segmentChunksRef.current.push(ev.data)
      })

      recorder.addEventListener("stop", () => {
        segmentFinalizingRef.current = false

        const blob = new Blob(segmentChunksRef.current, { type: segmentMimeRef.current })
        const running = isRunningRef.current

        if (running) {
          startNewAudioSegment()
        }

        if (blob.size < MIN_TRANSCRIBE_BYTES) {
          return
        }

        void (async () => {
          try {
            const fd = new FormData()
            fd.append("file", blob, blob.type.includes("webm") ? "segment.webm" : "segment.dat")
            fd.append("languageId", languageIdRef.current)
            const res = await fetch("/api/transcribe", { method: "POST", body: fd })
            if (listeningSessionIdRef.current !== segmentSession) return
            if (!res.ok) {
              const err = await res.json().catch(() => ({}))
              const msg =
                typeof (err as { error?: string }).error === "string"
                  ? (err as { error: string }).error
                  : "Transcription failed"
              throw new Error(msg)
            }
            const payload = (await res.json()) as { text?: string }
            if (listeningSessionIdRef.current !== segmentSession) return
            const piece = (payload.text ?? "").trim()
            if (piece.length > 0) {
              bufferRef.current = bufferRef.current ? `${bufferRef.current} ${piece}` : piece
              pushDisplay()
              if (isRunningRef.current) {
                scheduleTextSilenceCommit()
              }
            }
          } catch (e) {
            console.error(e)
            if (listeningSessionIdRef.current === segmentSession && isRunningRef.current) {
              onError(
                e instanceof Error && e.message
                  ? `${e.message} — continuing to listen`
                  : "Transcription failed — continuing to listen"
              )
            }
          }
        })()
      })

      segmentCapTimerRef.current = setTimeout(() => {
        segmentCapTimerRef.current = null
        if (mediaRecorderRef.current === recorder && recorder.state === "recording") {
          try {
            recorder.stop()
          } catch {
            /* ignore */
          }
        }
      }, MAX_SPEECH_SEGMENT_MS)

      recorder.start()
    } catch (e) {
      console.error(e)
      onError("Could not record audio. Try again.")
    }
  }, [clearSegmentCapTimer, onError, pushDisplay, scheduleTextSilenceCommit])

  const maybeCutSegmentForSilence = useCallback(() => {
    const rec = mediaRecorderRef.current
    if (!rec || rec.state !== "recording" || segmentFinalizingRef.current) return

    const now = Date.now()
    const segmentAge = now - segmentStartMsRef.current
    const silentFor = now - lastVoiceMsRef.current

    if (
      hadVoiceInSegmentRef.current &&
      segmentAge >= MIN_SEGMENT_MS &&
      silentFor >= SILENCE_COMMIT_MS
    ) {
      segmentFinalizingRef.current = true
      clearSegmentCapTimer()
      try {
        rec.stop()
      } catch {
        segmentFinalizingRef.current = false
      }
    }
  }, [clearSegmentCapTimer])

  const monitorLoop = useCallback(() => {
    const analyser = analyserRef.current
    if (!analyser || !isRunningRef.current) return

    const fd = new Float32Array(analyser.fftSize)
    analyser.getFloatTimeDomainData(fd)
    let sum = 0
    for (let i = 0; i < fd.length; i++) {
      const s = fd[i]
      sum += s * s
    }
    const rms = Math.sqrt(sum / fd.length)

    const now = Date.now()
    if (rms >= VOICE_RMS_THRESHOLD) {
      lastVoiceMsRef.current = now
      hadVoiceInSegmentRef.current = true
    }

    maybeCutSegmentForSilence()

    rafRef.current = requestAnimationFrame(monitorLoop)
  }, [maybeCutSegmentForSilence])

  const start = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      onError("Microphone not supported in this browser.")
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
        },
      })
      streamRef.current = stream

      const audioContext = new AudioContext()
      audioContextRef.current = audioContext
      const source = audioContext.createMediaStreamSource(stream)
      const analyser = audioContext.createAnalyser()
      analyser.fftSize = 512
      source.connect(analyser)
      analyserRef.current = analyser

      listeningSessionIdRef.current += 1

      bufferRef.current = ""
      onTranscriptPartial("")
      clearTextSilenceTimer()
      clearSegmentCapTimer()

      isRunningRef.current = true
      onStateChange("listening")

      if (audioContext.state === "suspended") {
        await audioContext.resume().catch(() => {})
      }

      startNewAudioSegment()
      monitorLoop()
    } catch (e) {
      console.error(e)
      if (e instanceof DOMException && e.name === "NotAllowedError") {
        onError("Microphone permission denied. Allow mic access and try again.")
      } else {
        onError("Could not access microphone.")
      }
    }
  }, [
    clearSegmentCapTimer,
    clearTextSilenceTimer,
    monitorLoop,
    onError,
    onStateChange,
    onTranscriptPartial,
    startNewAudioSegment,
  ])

  const stop = useCallback(() => {
    listeningSessionIdRef.current += 1
    isRunningRef.current = false
    stopRaf()
    clearTextSilenceTimer()
    clearSegmentCapTimer()

    try {
      mediaRecorderRef.current?.stop()
    } catch {}
    mediaRecorderRef.current = null

    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null

    void audioContextRef.current?.close().catch(() => {})
    audioContextRef.current = null
    analyserRef.current = null

    bufferRef.current = ""
    segmentChunksRef.current = []
    analyzeChainRef.current = Promise.resolve()
    onStateChange("idle")
    onTranscriptPartial("")
  }, [clearSegmentCapTimer, clearTextSilenceTimer, onStateChange, onTranscriptPartial, stopRaf])

  return { start, stop }
}
