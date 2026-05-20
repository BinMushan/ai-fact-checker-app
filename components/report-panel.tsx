"use client"

import { BarChart2, Download, FileJson, FileText, CheckCircle2, XCircle, HelpCircle, MessageSquare, ChevronUp } from "lucide-react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import type { HistoryItem, VerdictType } from "@/components/session-history"

interface ReportStats {
  trueCount: number
  falseCount: number
  unverifiedCount: number
  total: number
}

interface ReportPanelProps {
  stats: ReportStats
  history: HistoryItem[]
  onExportJson: () => void
  onExportPdf: () => void
}

const statCards = [
  {
    verdict: "TRUE" as VerdictType,
    label: "True Statements",
    icon: CheckCircle2,
    colorClass: "text-verdict-true",
    bgClass: "bg-verdict-true/10 border-verdict-true/20",
    key: "trueCount" as keyof ReportStats,
  },
  {
    verdict: "FALSE" as VerdictType,
    label: "False Statements",
    icon: XCircle,
    colorClass: "text-verdict-false",
    bgClass: "bg-verdict-false/10 border-verdict-false/20",
    key: "falseCount" as keyof ReportStats,
  },
  {
    verdict: "UNVERIFIED" as VerdictType,
    label: "Unverified",
    icon: HelpCircle,
    colorClass: "text-verdict-unverified",
    bgClass: "bg-verdict-unverified/10 border-verdict-unverified/20",
    key: "unverifiedCount" as keyof ReportStats,
  },
]

export function ReportPanel({ stats, history, onExportJson, onExportPdf }: ReportPanelProps) {
  const { trueCount, falseCount, unverifiedCount, total } = stats
  const hasData = total > 0

  const truePercent = hasData ? Math.round((trueCount / total) * 100) : 0
  const falsePercent = hasData ? Math.round((falseCount / total) * 100) : 0
  const unverifiedPercent = hasData ? Math.round((unverifiedCount / total) * 100) : 0

  // Top 3 key claims from history
  const keyClaims = history.slice(0, 3)

  return (
    <aside className="flex flex-col flex-1 min-h-0 bg-card border-l border-border">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-4 border-b border-border shrink-0">
        <BarChart2 className="w-4 h-4 text-muted-foreground" />
        <h2 className="text-sm font-semibold text-foreground tracking-wide uppercase">
          Session Report
        </h2>
      </div>

      {!hasData ? (
        <div className="flex-1 flex items-center justify-center px-4">
          <p className="text-xs text-muted-foreground text-center leading-relaxed">
            Report will appear here after the first verdict is returned.
          </p>
        </div>
      ) : (
        <ScrollArea className="flex-1 min-h-0 px-3 py-4">
          <div className="flex flex-col gap-4">
            {/* Stats tiles */}
            <div className="flex flex-col gap-2">
              {statCards.map((card) => {
                const count = stats[card.key] as number
                const pct = hasData ? Math.round((count / total) * 100) : 0
                const Icon = card.icon
                return (
                  <div
                    key={card.verdict}
                    className={cn(
                      "flex items-center justify-between rounded-lg border px-3 py-2.5",
                      card.bgClass
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <Icon className={cn("w-4 h-4 shrink-0", card.colorClass)} />
                      <span className="text-xs text-foreground/80">{card.label}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className={cn("text-sm font-bold", card.colorClass)}>{count}</span>
                      <span className="text-xs text-muted-foreground">({pct}%)</span>
                    </div>
                  </div>
                )
              })}

              {/* Total segments */}
              <div className="flex items-center justify-between rounded-lg border border-border bg-secondary/40 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-muted-foreground shrink-0" />
                  <span className="text-xs text-foreground/80">Total Analyzed</span>
                </div>
                <span className="text-sm font-bold text-foreground">{total}</span>
              </div>
            </div>

            {/* Stacked bar chart */}
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                Distribution
              </p>
              <div className="h-4 rounded-full overflow-hidden flex bg-secondary">
                {truePercent > 0 && (
                  <div
                    className="bg-verdict-true h-full transition-all duration-500"
                    style={{ width: `${truePercent}%` }}
                    title={`TRUE: ${truePercent}%`}
                  />
                )}
                {falsePercent > 0 && (
                  <div
                    className="bg-verdict-false h-full transition-all duration-500"
                    style={{ width: `${falsePercent}%` }}
                    title={`FALSE: ${falsePercent}%`}
                  />
                )}
                {unverifiedPercent > 0 && (
                  <div
                    className="bg-verdict-unverified h-full transition-all duration-500"
                    style={{ width: `${unverifiedPercent}%` }}
                    title={`UNVERIFIED: ${unverifiedPercent}%`}
                  />
                )}
              </div>
              <div className="flex justify-between mt-1">
                <span className="text-[10px] text-verdict-true">{truePercent}% True</span>
                <span className="text-[10px] text-verdict-false">{falsePercent}% False</span>
                <span className="text-[10px] text-verdict-unverified">{unverifiedPercent}% Unverified</span>
              </div>
            </div>

            {/* Key Claims */}
            {keyClaims.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                  Key Claims
                </p>
                <ul className="flex flex-col gap-2">
                  {keyClaims.map((item) => (
                    <li key={item.id} className="flex gap-2 items-start">
                      <span
                        className={cn(
                          "text-[9px] font-bold px-1.5 py-0.5 rounded-full leading-none mt-0.5 shrink-0",
                          item.verdict === "TRUE"
                            ? "bg-verdict-true/15 text-verdict-true border border-verdict-true/30"
                            : item.verdict === "FALSE"
                            ? "bg-verdict-false/15 text-verdict-false border border-verdict-false/30"
                            : "bg-verdict-unverified/15 text-verdict-unverified border border-verdict-unverified/30"
                        )}
                      >
                        {item.verdict}
                      </span>
                      <p className="text-xs text-foreground/70 leading-snug">{item.preview}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </ScrollArea>
      )}

      {/* Export button */}
      <div className="px-3 py-3 border-t border-border shrink-0">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              className="w-full text-xs gap-2 bg-primary hover:bg-primary/90 text-primary-foreground"
              disabled={!hasData}
            >
              <Download className="w-3.5 h-3.5" />
              Export Report
              <ChevronUp className="w-3 h-3 ml-auto" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="end" className="w-44">
            <DropdownMenuItem onClick={onExportPdf} className="gap-2 text-xs cursor-pointer">
              <FileText className="w-3.5 h-3.5" />
              Export as PDF
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onExportJson} className="gap-2 text-xs cursor-pointer">
              <FileJson className="w-3.5 h-3.5" />
              Export as JSON
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </aside>
  )
}
