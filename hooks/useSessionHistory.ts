import { useState, useCallback, useEffect, useMemo, useRef } from "react"
import type { ConversationSession, HistoryItem, FactCheckResponse } from "@/lib/types"

const STORAGE_KEY_V2 = "truthlens_session_v2"
const LEGACY_STORAGE_KEY = "truthlens_session"
const MAX_CONVERSATIONS = 50
const MAX_ITEMS_PER_CONVERSATION = 100

// #region agent log
function dbgLog(hypothesisId: string, location: string, message: string, data: Record<string, unknown>) {
  fetch("http://127.0.0.1:7709/ingest/89379ce0-aebe-451e-bff1-940a971838f5", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Debug-Session-Id": "493dd7" },
    body: JSON.stringify({
      sessionId: "493dd7",
      hypothesisId,
      location,
      message,
      data,
      timestamp: Date.now(),
    }),
  }).catch(() => {})
}
// #endregion

function isHistoryItem(x: unknown): x is HistoryItem {
  if (!x || typeof x !== "object") return false
  const o = x as Record<string, unknown>
  const hasPreview = typeof o.preview === "string"
  const hasSentence = typeof o.sentence === "string"
  return (
    typeof o.id === "string" &&
    typeof o.verdict === "string" &&
    (hasSentence || hasPreview) &&
    Array.isArray(o.proofPoints)
  )
}

function coerceHistoryItem(raw: unknown): HistoryItem | null {
  if (!isHistoryItem(raw)) return null
  const r = raw as Omit<HistoryItem, "sentence"> & { sentence?: string }
  return {
    ...r,
    sentence: r.sentence?.length ? r.sentence : r.preview,
  }
}

function migrateLegacyToConversations(raw: unknown): ConversationSession[] {
  if (!Array.isArray(raw)) return []
  const items = raw
    .map(coerceHistoryItem)
    .filter((x): x is HistoryItem => x != null)
  if (items.length === 0) return []
  const id = crypto.randomUUID()
  const startedAt = new Date().toISOString()
  return [
    {
      id,
      startedAt,
      label: "Imported session",
      items,
    },
  ]
}

function loadConversations(): ConversationSession[] {
  if (typeof window === "undefined") return []
  try {
    const rawV2 = localStorage.getItem(STORAGE_KEY_V2)
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as unknown
      if (Array.isArray(parsed)) {
        const out: ConversationSession[] = []
        for (const c of parsed) {
          if (!c || typeof c !== "object") continue
          const o = c as Record<string, unknown>
          if (typeof o.id !== "string" || typeof o.startedAt !== "string" || typeof o.label !== "string") continue
          const items = Array.isArray(o.items)
            ? o.items.map(coerceHistoryItem).filter((x): x is HistoryItem => x != null)
            : []
          out.push({ id: o.id, startedAt: o.startedAt, label: o.label, items })
        }
        return out
      }
    }
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY)
    if (legacy) {
      const migrated = migrateLegacyToConversations(JSON.parse(legacy))
      if (migrated.length > 0) {
        localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(migrated))
        localStorage.removeItem(LEGACY_STORAGE_KEY)
      }
      return migrated
    }
  } catch {
    /* ignore */
  }
  return []
}

function saveConversations(conversations: ConversationSession[]) {
  try {
    localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(conversations))
  } catch {
    /* quota */
  }
}

function flattenItems(conversations: ConversationSession[]): HistoryItem[] {
  const out: HistoryItem[] = []
  for (const c of conversations) {
    for (const it of c.items) out.push(it)
  }
  return out
}

export function useSessionHistory() {
  const [conversations, setConversations] = useState<ConversationSession[]>([])
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null)
  const activeConversationIdRef = useRef<string | null>(null)

  useEffect(() => {
    const loaded = loadConversations()
    setConversations(loaded)
    if (loaded.length > 0 && !selectedConversationId) {
      setSelectedConversationId(loaded[0].id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hydrate once; avoid overwriting user selection
  }, [])

  const history = useMemo(() => flattenItems(conversations), [conversations])

  const stats = useMemo(
    () => ({
      trueCount: history.filter((h) => h.verdict === "TRUE").length,
      falseCount: history.filter((h) => h.verdict === "FALSE").length,
      unverifiedCount: history.filter((h) => h.verdict === "UNVERIFIED").length,
      total: history.length,
    }),
    [history]
  )

  const selectedConversation = useMemo(() => {
    if (!selectedConversationId) return null
    return conversations.find((c) => c.id === selectedConversationId) ?? null
  }, [conversations, selectedConversationId])

  const selectedHistory = useMemo(
    () => selectedConversation?.items ?? [],
    [selectedConversation]
  )

  const selectedStats = useMemo(
    () => ({
      trueCount: selectedHistory.filter((h) => h.verdict === "TRUE").length,
      falseCount: selectedHistory.filter((h) => h.verdict === "FALSE").length,
      unverifiedCount: selectedHistory.filter((h) => h.verdict === "UNVERIFIED").length,
      total: selectedHistory.length,
    }),
    [selectedHistory]
  )

  /** Call when user starts listening (synchronous target for addRecord). */
  const beginConversation = useCallback(() => {
    const id = crypto.randomUUID()
    const startedAt = new Date().toISOString()
    const label = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    activeConversationIdRef.current = id
    // #region agent log
    dbgLog("H1", "useSessionHistory.ts:beginConversation", "new_conversation", {
      conversationId: id,
      label,
    })
    // #endregion
    setConversations((prev) => {
      const next = [{ id, startedAt, label, items: [] as HistoryItem[] }, ...prev].slice(0, MAX_CONVERSATIONS)
      saveConversations(next)
      return next
    })
    setSelectedConversationId(id)
  }, [])

  /** Call when user stops listening. */
  const endConversation = useCallback(() => {
    const prevId = activeConversationIdRef.current
    activeConversationIdRef.current = null
    // #region agent log
    dbgLog("H1", "useSessionHistory.ts:endConversation", "cleared_active", { hadActiveId: prevId != null, prevId })
    // #endregion
  }, [])

  const addRecord = useCallback((response: FactCheckResponse) => {
    const newItem: HistoryItem = {
      id: crypto.randomUUID(),
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      sentence: response.sentence,
      preview: response.sentence.slice(0, 60) + (response.sentence.length > 60 ? "..." : ""),
      verdict: response.verdict,
      language: response.language,
      languageCode: response.languageCode,
      confidence: response.confidence,
      summary: response.summary,
      proofPoints: response.proofPoints,
    }

    const targetId = activeConversationIdRef.current
    // #region agent log
    dbgLog("H2", "useSessionHistory.ts:addRecord", "route_record", {
      targetId,
      hasTarget: targetId != null,
      verdict: response.verdict,
    })
    // #endregion

    if (!targetId) {
      // #region agent log
      dbgLog("H2", "useSessionHistory.ts:addRecord", "no_active_conversation_skip", {})
      // #endregion
      return newItem
    }

    setConversations((prev) => {
      let found = false
      const next = prev.map((c) => {
        if (c.id !== targetId) return c
        found = true
        const items = [newItem, ...c.items].slice(0, MAX_ITEMS_PER_CONVERSATION)
        return { ...c, items }
      })
      if (!found) {
        // #region agent log
        dbgLog("H2", "useSessionHistory.ts:addRecord", "target_id_missing_in_state", { targetId })
        // #endregion
        return prev
      }
      saveConversations(next)
      return next
    })

    return newItem
  }, [])

  const clearHistory = useCallback(() => {
    setConversations([])
    setSelectedConversationId(null)
    activeConversationIdRef.current = null
    localStorage.removeItem(STORAGE_KEY_V2)
    localStorage.removeItem(LEGACY_STORAGE_KEY)
  }, [])

  // #region agent log
  useEffect(() => {
    dbgLog("H4", "useSessionHistory.ts:selection", "selection_sync", {
      selectedConversationId,
      tabCount: conversations.length,
      selectedItemCount: selectedConversation?.items.length ?? 0,
    })
  }, [selectedConversationId, conversations.length, selectedConversation?.items.length])
  // #endregion

  return {
    conversations,
    selectedConversationId,
    setSelectedConversationId,
    selectedConversation,
    history,
    stats,
    selectedHistory,
    selectedStats,
    addRecord,
    clearHistory,
    beginConversation,
    endConversation,
  }
}
