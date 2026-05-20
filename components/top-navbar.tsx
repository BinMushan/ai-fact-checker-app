"use client"

import { Search, Clock, BarChart2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface TopNavbarProps {
  isActive: boolean
  onOpenHistory: () => void
  onOpenReport: () => void
}

export function TopNavbar({ isActive, onOpenHistory, onOpenReport }: TopNavbarProps) {
  return (
    <header className="h-14 flex items-center justify-between px-4 md:px-6 border-b border-border bg-card/80 backdrop-blur-sm shrink-0 z-10">
      {/* Logo */}
      <div className="flex items-center gap-2">
        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary/20 border border-primary/30">
          <Search className="w-4 h-4 text-primary" />
        </div>
        <span className="text-base font-bold text-foreground tracking-tight">
          TruthLens
        </span>
        {/* Active indicator */}
        <div className="flex items-center gap-1.5 ml-2">
          <span
            className={cn(
              "w-2 h-2 rounded-full transition-colors",
              isActive ? "bg-verdict-true animate-pulse" : "bg-muted-foreground/40"
            )}
          />
          <span className="text-xs text-muted-foreground hidden sm:inline">
            {isActive ? "Active" : "Idle"}
          </span>
        </div>
      </div>

      {/* Mobile-only sidebar toggles */}
      <div className="flex items-center gap-1 md:hidden">
        <Button
          variant="ghost"
          size="icon"
          className="w-9 h-9 text-muted-foreground hover:text-foreground"
          onClick={onOpenHistory}
          aria-label="Open history"
        >
          <Clock className="w-4 h-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="w-9 h-9 text-muted-foreground hover:text-foreground"
          onClick={onOpenReport}
          aria-label="Open report"
        >
          <BarChart2 className="w-4 h-4" />
        </Button>
      </div>
    </header>
  )
}
