import { useEffect, useRef, type ReactNode } from "react"
import {
  CalendarDays, ClipboardCheck, Clock3, FolderKanban, House, LayoutGrid, Route, Table2, Users, type LucideIcon,
} from "lucide-react"
import type { ViewId } from "@/data/reference-data"
import { cn } from "@/lib/utils"
import { useDemo } from "@/store/store"
import { useUI } from "@/store/ui"

export const VIEW_ICONS: Record<ViewId, LucideIcon> = {
  home: House, punch: Clock3, timecard: Table2, grid: LayoutGrid, journeys: Route, timeoff: CalendarDays, projects: FolderKanban, approvals: ClipboardCheck, team: Users,
}

/** Dashed journey IDs link a part of the screen to its entry in the requirements register. */
export function JourneyTags({ ids, className }: { ids: string; className?: string }) {
  const show = useDemo(st => st.s.settings.tags)
  const go = useDemo(st => st.go)
  const focus = useUI(st => st.focusJourney)
  if (!show) return null
  return (
    <span className={cn("inline-flex gap-1 align-middle whitespace-nowrap", className)}>
      {ids.split(",").map(raw => {
        const id = raw.trim()
        return (
          <button
            key={id}
            type="button"
            onClick={e => { e.stopPropagation(); focus(id); go("journeys") }}
            title={`User journey ${id}`}
            className="rounded-md border border-dashed border-primary/45 px-1.5 py-px font-mono text-[10.5px] leading-4 font-medium text-primary transition-colors hover:bg-primary-soft"
          >
            {id}
          </button>
        )
      })}
    </span>
  )
}

export function PageHeader({ title, description, actions, tags, className, hideDescriptionOnMobile, pill }: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  tags?: string
  className?: string
  /** Phones show the task first; the intro stays on larger screens. */
  hideDescriptionOnMobile?: boolean
  /** One status fact shown before the description, e.g. <MetaPill>. */
  pill?: ReactNode
}) {
  return (
    <header className={cn("flex flex-wrap items-end justify-between gap-x-6 gap-y-4", className)}>
      <div className="min-w-0 flex-1 basis-80 space-y-2">
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight md:text-[1.75rem]">
          {title}
          {tags && <JourneyTags ids={tags} />}
        </h1>
        {(pill || description) && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
            {pill}
            {description && <span className={cn("max-w-[68ch]", hideDescriptionOnMobile && "max-sm:hidden")}>{description}</span>}
          </div>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 max-sm:w-full">{actions}</div>}
    </header>
  )
}

const PILL_TONE = {
  success: ["bg-success-soft text-success", "bg-success"],
  warning: ["bg-warning-soft text-warning", "bg-warning"],
  neutral: ["bg-secondary text-secondary-foreground", "bg-muted-foreground"],
} as const

/** The one status fact in a page header's meta line. */
export function MetaPill({ tone = "success", children }: { tone?: keyof typeof PILL_TONE; children: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-semibold tabular-nums", PILL_TONE[tone][0])}>
      <span className={cn("size-1.5 rounded-full", PILL_TONE[tone][1])} aria-hidden />
      {children}
    </span>
  )
}

/** The card under a page header that holds search, filters and quiet actions. */
export function Toolbar({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("flex items-center gap-1.5 rounded-2xl border bg-card p-1.5 shadow-soft", className)}>{children}</div>
}

export const ToolbarDivider = ({ className }: { className?: string }) => <span aria-hidden className={cn("h-6 w-px shrink-0 bg-border", className)} />

/** Briefly rings the element marked data-hl={key} after a journey launches the demo. */
export function Highlightable({ hl, className, children, ...rest }: { hl: string; className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null)
  const highlight = useUI(st => st.highlight)
  const clear = useUI(st => st.flash)
  useEffect(() => {
    if (highlight !== hl || !ref.current) return
    const el = ref.current
    el.scrollIntoView({ behavior: "smooth", block: "center" })
    el.animate(
      [{ boxShadow: "0 0 0 0 color-mix(in oklab, var(--citron) 0%, transparent)" }, { boxShadow: "0 0 0 6px color-mix(in oklab, var(--citron) 70%, transparent)" }, { boxShadow: "0 0 0 0 color-mix(in oklab, var(--citron) 0%, transparent)" }],
      { duration: 1400, easing: "cubic-bezier(.16,1,.3,1)" },
    )
    clear(null)
  }, [highlight, hl, clear])
  return <div ref={ref} data-hl={hl} className={cn("rounded-2xl", className)} {...rest}>{children}</div>
}
