export type VerdictType = "TRUE" | "FALSE" | "UNVERIFIED"
export type ListenerState = "idle" | "listening" | "analyzing"

export interface ProofPoint {
  title: string
  description: string
}

export interface VerdictResult {
  verdict: VerdictType
  sentence: string
  proofPoints: ProofPoint[]
}

export interface HistoryItem {
  id: string
  timestamp: string
  /** Full analyzed statement (preview is shortened for lists). */
  sentence: string
  preview: string
  verdict: VerdictType
  // extra fields stored in localStorage but not shown in UI
  language: string
  languageCode: string
  confidence: number
  summary: string
  proofPoints: ProofPoint[]
}

/** One Start listening → Stop listening session; holds all verdicts from that span. */
export interface ConversationSession {
  id: string
  /** ISO timestamp when listening started */
  startedAt: string
  /** Short label for tabs, e.g. "3:45 PM" */
  label: string
  items: HistoryItem[]
}

export interface FactCheckResponse {
  verdict: VerdictType
  sentence: string
  language: string
  languageCode: string
  confidence: number
  proofPoints: ProofPoint[]
  summary: string
}
