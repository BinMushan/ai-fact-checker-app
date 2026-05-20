"use client"

import { useState, useEffect, useCallback } from "react"
import { Clock, FileText, MessageSquare } from "lucide-react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { VerdictCard } from "@/components/verdict-card"
import type { ConversationSession, HistoryItem } from "@/lib/types"

export type { VerdictType, HistoryItem } from "@/lib/types"

const verdictColors = {
  TRUE: "bg-verdict-true/15 text-verdict-true border border-verdict-true/30",
  FALSE: "bg-verdict-false/15 text-verdict-false border border-verdict-false/30",
  UNVERIFIED: "bg-verdict-unverified/15 text-verdict-unverified border border-verdict-unverified/30",
} as const

interface SessionHistoryProps {
  conversations: ConversationSession[]
  selectedConversationId: string | null
  onSelectConversation: (id: string) => void
  onGenerateReport: () => void
  onPlayHistoryTTS: (item: HistoryItem) => void
}

export function SessionHistory({
  conversations,
  selectedConversationId,
  onSelectConversation,
  onGenerateReport,
  onPlayHistoryTTS,
}: SessionHistoryProps) {
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null)

  const selectedConv = conversations.find((c) => c.id === selectedConversationId) ?? null
  const items = selectedConv?.items ?? []
  const selectedItem = items.find((i) => i.id === selectedItemId) ?? null

  // Reset selected item whenever the active conversation changes
  useEffect(() => {
    setSelectedItemId(null)
  }, [selectedConversationId])

  const verdictResult = selectedItem
    ? {
        verdict: selectedItem.verdict,
        sentence: selectedItem.sentence,
        proofPoints: selectedItem.proofPoints,
      }
    : null

  const playTtsForCard = useCallback(() => {
    if (selectedItem) onPlayHistoryTTS(selectedItem)
  }, [selectedItem, onPlayHistoryTTS])

  const handleItemClick = useCallback((id: string) => {
    setSelectedItemId((prev) => (prev === id ? null : id))
  }, [])

  return (
    <aside className="flex flex-col flex-1 min-h-0 bg-card border-r border-border">
      <div className="flex items-center gap-2 px-4 py-4 border-b border-border shrink-0">
        <Clock className="w-4 h-4 text-muted-foreground" />
        <h2 className="text-sm font-semibold text-foreground tracking-wide uppercase">
          Session History
        </h2>
      </div>

      {/* Conversation tabs — one per Start → Stop listening */}
      {conversations.length > 0 && (
        <div className="shrink-0 border-b border-border px-2 py-2">
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider px-1 mb-1.5">
            Conversations
          </p>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {conversations.map((c, idx) => {
              const isSel = c.id === selectedConversationId
              const count = c.items.length
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectConversation(c.id)}
                  className={cn(
                    "shrink-0 rounded-lg border px-2.5 py-1.5 text-left transition-colors min-w-22 max-w-36",
                    isSel
                      ? "bg-primary/15 border-primary text-foreground"
                      : "bg-secondary/50 border-border text-muted-foreground hover:bg-secondary hover:text-foreground"
                  )}
                >
                  <span className="block text-[10px] font-semibold leading-tight truncate">
                    #{conversations.length - idx}
                  </span>
                  <span className="block text-[9px] opacity-80 truncate">{c.label}</span>
                  <span className="inline-flex items-center gap-0.5 mt-0.5 text-[9px] text-muted-foreground">
                    <MessageSquare className="w-2.5 h-2.5 shrink-0" />
                    {count}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* key resets scroll position to top whenever the selected conversation changes */}
      <ScrollArea key={selectedConversationId ?? "none"} className="flex-1 min-h-0">
        {conversations.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center mt-8 px-4 pb-3 leading-relaxed">
            No history yet. Start listening to create a conversation and analyze statements.
          </p>
        ) : !selectedConv ? (
          <p className="text-xs text-muted-foreground text-center mt-6 px-4">Select a conversation tab above.</p>
        ) : items.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center mt-6 px-4 leading-relaxed">
            No verdicts in this conversation yet. It will fill as claims are analyzed during that listen session.
          </p>
        ) : (
          <div key={selectedConversationId} className="flex flex-col gap-2 px-3 py-3">
            <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider px-0.5">
              Statements in this session
            </p>
            {items.map((item, index) => (
              <div key={item.id} className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => handleItemClick(item.id)}
                  className={cn(
                    "text-left rounded-lg border p-3 transition-colors w-full animate-slide-in-left",
                    item.id === selectedItemId
                      ? "bg-primary/10 border-primary ring-1 ring-primary/20"
                      : "bg-secondary/60 border-border hover:bg-secondary"
                  )}
                  style={{ animationDelay: `${index * 40}ms` }}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs text-muted-foreground">{item.timestamp}</span>
                    <span
                      className={cn(
                        "text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none",
                        verdictColors[item.verdict]
                      )}
                    >
                      {item.verdict}
                    </span>
                  </div>
                  <p className="text-xs text-foreground/80 leading-relaxed line-clamp-2">{item.preview}</p>
                </button>

                {/* Inline verdict detail — expands directly below the clicked item */}
                {item.id === selectedItemId && verdictResult && (
                  <div className="rounded-lg border border-primary/25 bg-primary/5 overflow-hidden">
                    <VerdictCard result={verdictResult} onPlayTTS={playTtsForCard} />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </ScrollArea>

      <div className="px-3 py-3 border-t border-border shrink-0">
        <Button
          variant="outline"
          className="w-full text-xs gap-2 border-border text-muted-foreground hover:text-foreground hover:bg-secondary"
          onClick={onGenerateReport}
          disabled={conversations.every((c) => c.items.length === 0)}
        >
          <FileText className="w-3.5 h-3.5" />
          Generate Report
        </Button>
      </div>
    </aside>
  )
}
