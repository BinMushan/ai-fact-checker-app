"use client"

import { useState, useCallback, type ReactNode } from "react"
import { X } from "lucide-react"
import { TopNavbar } from "@/components/top-navbar"
import { SessionHistory } from "@/components/session-history"
import { LivePanel } from "@/components/live-panel"
import { ReportPanel } from "@/components/report-panel"
import type { ListenerState } from "@/components/waveform-ring"
import type { VerdictResult } from "@/components/verdict-card"
import { cn } from "@/lib/utils"
import { useVoiceCapture } from "@/hooks/useVoiceCapture"
import { useSessionHistory } from "@/hooks/useSessionHistory"
import type { FactCheckResponse, HistoryItem } from "@/lib/types"
import { APP_LANGUAGES, getLanguageById, type AppLanguageId } from "@/lib/languages"

export default function TruthLensPage() {
  const [isActive, setIsActive] = useState(false)
  const [languageId, setLanguageId] = useState<AppLanguageId>("en")
  const selectedLanguage = getLanguageById(languageId)
  const [listenerState, setListenerState] = useState<ListenerState>("idle")
  const [liveTranscript, setLiveTranscript] = useState("")
  const [latestVerdict, setLatestVerdict] = useState<VerdictResult | null>(null)
  const [historySheetOpen, setHistorySheetOpen] = useState(false)
  const [reportSheetOpen, setReportSheetOpen] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const {
    conversations,
    selectedConversationId,
    setSelectedConversationId,
    selectedHistory,
    selectedStats,
    addRecord,
    beginConversation,
    endConversation,
  } = useSessionHistory()

  // ── Handle new verdict from AI ──────────────────────────────────────────
  const handleVerdictReady = useCallback(
    (response: FactCheckResponse) => {
      // Map API response to VerdictCard format (exact prop names from V0)
      const verdictResult: VerdictResult = {
        verdict: response.verdict,
        sentence: response.sentence,
        proofPoints: response.proofPoints, // { title, description } — matches V0 exactly
      }
      setLatestVerdict(verdictResult)
      addRecord(response)
    },
    [addRecord]
  )

  const { start, stop } = useVoiceCapture({
    languageId,
    speechLang: selectedLanguage.bcp47,
    languageLabel: selectedLanguage.label,
    onTranscriptPartial: setLiveTranscript,
    onVerdictReady: handleVerdictReady,
    onStateChange: setListenerState,
    onError: (msg) => {
      setErrorMsg(msg)
      setTimeout(() => setErrorMsg(null), 5000)
    },
  })

  // ── Toggle start/stop ───────────────────────────────────────────────────
  const handleToggle = useCallback(() => {
    if (isActive) {
      // #region agent log
      fetch("http://127.0.0.1:7709/ingest/89379ce0-aebe-451e-bff1-940a971838f5", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Debug-Session-Id": "493dd7" },
        body: JSON.stringify({
          sessionId: "493dd7",
          hypothesisId: "H3",
          location: "page.tsx:handleToggle",
          message: "stop_listening",
          data: {},
          timestamp: Date.now(),
        }),
      }).catch(() => {})
      // #endregion
      stop()
      endConversation()
      setIsActive(false)
      setLiveTranscript("")
      setLatestVerdict(null)
    } else {
      // #region agent log
      fetch("http://127.0.0.1:7709/ingest/89379ce0-aebe-451e-bff1-940a971838f5", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Debug-Session-Id": "493dd7" },
        body: JSON.stringify({
          sessionId: "493dd7",
          hypothesisId: "H3",
          location: "page.tsx:handleToggle",
          message: "start_listening",
          data: {},
          timestamp: Date.now(),
        }),
      }).catch(() => {})
      // #endregion
      beginConversation()
      setErrorMsg(null)
      setLiveTranscript("")
      setLatestVerdict(null)
      setIsActive(true)
      void start()
    }
  }, [isActive, start, stop, beginConversation, endConversation])

  // ── TTS — read verdict aloud using browser SpeechSynthesis ─────────────
  const handlePlayTTS = useCallback(() => {
    if (!latestVerdict || typeof window === "undefined") return
    window.speechSynthesis.cancel()

    const utterance = new SpeechSynthesisUtterance(
      `Verdict: ${latestVerdict.verdict}. ${latestVerdict.sentence}`
    )
    utterance.lang = selectedLanguage.bcp47
    utterance.rate = 0.9
    window.speechSynthesis.speak(utterance)
  }, [latestVerdict, selectedLanguage.bcp47])

  const handlePlayHistoryTTS = useCallback((item: HistoryItem) => {
    if (typeof window === "undefined") return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(`Verdict: ${item.verdict}. ${item.sentence}`)
    utterance.lang = item.languageCode || selectedLanguage.bcp47
    utterance.rate = 0.9
    window.speechSynthesis.speak(utterance)
  }, [selectedLanguage.bcp47])

  // ── Export report as JSON ───────────────────────────────────────────────
  const handleExportJson = useCallback(() => {
    const data = {
      generatedAt: new Date().toISOString(),
      stats: selectedStats,
      history: selectedHistory,
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `truthlens-report-${Date.now()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }, [selectedStats, selectedHistory])

  // ── Export report as PDF (opens print dialog in a new tab) ──────────────
  const handleExportPdf = useCallback(() => {
    if (typeof window === "undefined") return
    const win = window.open("", "_blank", "width=820,height=680")
    if (!win) return
    const rows = selectedHistory
      .map(
        (item, i) => `<tr>
          <td>${i + 1}</td>
          <td>${item.timestamp}</td>
          <td>${item.preview}</td>
          <td class="v v-${item.verdict.toLowerCase()}">${item.verdict}</td>
        </tr>`
      )
      .join("")
    win.document.write(`<!DOCTYPE html><html lang="en"><head>
<meta charset="utf-8"/>
<title>TruthLens Report</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:system-ui,sans-serif;padding:32px;color:#111;font-size:13px}
  h1{font-size:22px;font-weight:700;margin-bottom:4px}
  .meta{color:#6b7280;font-size:11px;margin-bottom:24px}
  .stats{display:flex;gap:12px;margin-bottom:28px;flex-wrap:wrap}
  .stat{flex:1;min-width:80px;border:1px solid #e5e7eb;border-radius:8px;padding:12px 16px;text-align:center}
  .stat-label{font-size:10px;color:#6b7280;text-transform:uppercase;letter-spacing:.05em}
  .stat-value{font-size:26px;font-weight:700;margin-top:2px}
  table{width:100%;border-collapse:collapse}
  th{text-align:left;padding:8px 10px;background:#f9fafb;border-bottom:2px solid #e5e7eb;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#374151}
  td{padding:8px 10px;border-bottom:1px solid #f3f4f6;vertical-align:top}
  .v{font-weight:700;font-size:10px;padding:2px 7px;border-radius:99px}
  .v-true{background:#dcfce7;color:#16a34a}
  .v-false{background:#fee2e2;color:#dc2626}
  .v-unverified{background:#fef3c7;color:#d97706}
  @media print{body{padding:16px}}
</style></head><body>
<h1>TruthLens Session Report</h1>
<p class="meta">Generated: ${new Date().toLocaleString()}</p>
<div class="stats">
  <div class="stat"><div class="stat-label">True</div><div class="stat-value" style="color:#16a34a">${selectedStats.trueCount}</div></div>
  <div class="stat"><div class="stat-label">False</div><div class="stat-value" style="color:#dc2626">${selectedStats.falseCount}</div></div>
  <div class="stat"><div class="stat-label">Unverified</div><div class="stat-value" style="color:#d97706">${selectedStats.unverifiedCount}</div></div>
  <div class="stat"><div class="stat-label">Total</div><div class="stat-value">${selectedStats.total}</div></div>
</div>
<table><thead><tr><th>#</th><th>Time</th><th>Statement</th><th>Verdict</th></tr></thead>
<tbody>${rows}</tbody></table>
</body></html>`)
    win.document.close()
    win.focus()
    setTimeout(() => win.print(), 400)
  }, [selectedStats, selectedHistory])

  return (
    <div className="flex flex-col h-screen bg-background text-foreground overflow-hidden">
      {/* Error Banner */}
      {errorMsg && (
        <div className="bg-destructive/90 text-white text-sm px-4 py-2 text-center z-50">
          ⚠️ {errorMsg}
        </div>
      )}

      {/* Navbar */}
      <TopNavbar
        isActive={isActive}
        onOpenHistory={() => setHistorySheetOpen(true)}
        onOpenReport={() => setReportSheetOpen(true)}
      />

      {/* Body */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left Sidebar — desktop */}
        <div className="hidden md:flex w-64 lg:w-72 flex-col min-h-0 shrink-0">
          <SessionHistory
            conversations={conversations}
            selectedConversationId={selectedConversationId}
            onSelectConversation={setSelectedConversationId}
            onGenerateReport={() => setReportSheetOpen(true)}
            onPlayHistoryTTS={handlePlayHistoryTTS}
          />
        </div>

        {/* Center Panel */}
        <LivePanel
          languages={APP_LANGUAGES}
          languageId={languageId}
          onLanguageChange={setLanguageId}
          languageSelectDisabled={isActive}
          listenerState={listenerState}
          isActive={isActive}
          transcript={liveTranscript}
          selectedLanguage={selectedLanguage}
          latestVerdict={latestVerdict}
          onToggle={handleToggle}
          onPlayTTS={handlePlayTTS}
        />

        {/* Right Sidebar — desktop */}
        <div className="hidden md:flex w-64 lg:w-72 flex-col min-h-0 shrink-0">
          <ReportPanel stats={selectedStats} history={selectedHistory} onExportJson={handleExportJson} onExportPdf={handleExportPdf} />
        </div>
      </div>

      {/* Mobile Bottom Sheet — History */}
      <MobileSheet
        open={historySheetOpen}
        onClose={() => setHistorySheetOpen(false)}
        title="Session History"
      >
        <SessionHistory
          conversations={conversations}
          selectedConversationId={selectedConversationId}
          onSelectConversation={setSelectedConversationId}
          onGenerateReport={() => {
            setHistorySheetOpen(false)
            setReportSheetOpen(true)
          }}
          onPlayHistoryTTS={handlePlayHistoryTTS}
        />
      </MobileSheet>

      {/* Mobile Bottom Sheet — Report */}
      <MobileSheet
        open={reportSheetOpen}
        onClose={() => setReportSheetOpen(false)}
        title="Session Report"
      >
        <ReportPanel stats={selectedStats} history={selectedHistory} onExportJson={handleExportJson} onExportPdf={handleExportPdf} />
      </MobileSheet>
    </div>
  )
}

// ─── Mobile Bottom Sheet (keep exactly as V0 had it) ──────────────────────────
interface MobileSheetProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}

function MobileSheet({ open, onClose, title: _title, children }: MobileSheetProps) {
  return (
    <>
      <div
        className={cn(
          "fixed inset-0 bg-black/60 z-40 transition-opacity md:hidden",
          open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        onClick={onClose}
      />
      <div
        className={cn(
          "fixed bottom-0 left-0 right-0 z-50 flex flex-col rounded-t-2xl bg-card border-t border-border transition-transform duration-300 md:hidden",
          open ? "translate-y-0" : "translate-y-full"
        )}
        style={{ maxHeight: "80vh" }}
      >
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full bg-border" />
        </div>
        <button
          onClick={onClose}
          className="absolute top-3 right-4 text-muted-foreground hover:text-foreground"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>
        <div className="flex flex-col flex-1 min-h-0 overflow-hidden">{children}</div>
      </div>
    </>
  )
}
