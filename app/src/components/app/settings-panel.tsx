import { useId, useState, type ReactNode } from "react"
import { Check, RotateCcw } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Switch } from "@/components/ui/switch"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { useDemo } from "@/store/store"
import type { ColorScheme, LeaveRegion } from "@/store/types"
import { useUI } from "@/store/ui"
import { ResponsivePanel } from "./responsive-panel"
import { LayoutToggle } from "./layout-toggle"
import { TimeOffDemoSettings, useTimeOffScenarios } from "@/features/time-off/time-off-demo"
import { useTimeOffUI } from "@/features/time-off/time-off-model"

function ToggleRow({ checked, onChange, title, children }: { checked: boolean; onChange: (v: boolean) => void; title: string; children: ReactNode }) {
  const id = useId()
  return (
    <div className="flex items-start justify-between gap-4 py-3.5">
      <label htmlFor={id} className="min-w-0 cursor-pointer space-y-0.5">
        <span className="block text-[15px] font-medium">{title}</span>
        <span className="block text-sm text-muted-foreground">{children}</span>
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} className="mt-0.5" />
    </div>
  )
}

/** Swatches mirror the tokens in index.css: navigation, primary, background. */
const SCHEMES: { id: ColorScheme; name: string; note: string; nav: string; primary: string; bg: string }[] = [
  { id: "spiro", name: "Spiro", note: "schemeSpiro", nav: "#282c25", primary: "#284e59", bg: "#f8f7ef" },
  { id: "marine", name: "Marine", note: "schemeMarine", nav: "#1a4f5a", primary: "#1a4f5a", bg: "#f6f8f4" },
  { id: "fern", name: "Fern", note: "schemeFern", nav: "#4d554b", primary: "#4d554b", bg: "#f8f7ef" },
  { id: "cloud", name: "Cloud", note: "schemeCloud", nav: "#20271e", primary: "#1a4f5a", bg: "#f4f7f9" },
]

function SchemePicker() {
  const current = useDemo(st => st.s.settings.scheme) || "spiro"
  const setSetting = useDemo(st => st.setSetting)
  const { at } = useT()
  return (
    <div role="radiogroup" aria-label="Color scheme" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {SCHEMES.map(x => {
        const on = x.id === current
        return (
          <button
            key={x.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => setSetting("scheme", x.id)}
            className={cn(
              "group relative flex flex-col gap-2 rounded-xl border bg-card p-2 text-left outline-none transition-[border-color,box-shadow] focus-visible:ring-3 focus-visible:ring-ring/50",
              on ? "border-primary ring-2 ring-primary/25" : "hover:border-input",
            )}
          >
            {/* A tiny app: sidebar, a card with a primary bar, on the scheme's background. */}
            <span className="flex h-14 overflow-hidden rounded-lg ring-1 ring-black/5" style={{ background: x.bg }} aria-hidden>
              <span className="flex w-1/3 flex-col gap-1 p-1.5" style={{ background: x.nav }}>
                <span className="h-1.5 w-3/4 rounded-full bg-citron" />
                <span className="h-1 w-1/2 rounded-full bg-white/40" />
                <span className="h-1 w-2/3 rounded-full bg-white/40" />
              </span>
              <span className="flex flex-1 flex-col justify-center gap-1 p-1.5">
                <span className="h-1.5 w-2/3 rounded-full bg-black/15" />
                <span className="h-3 w-full rounded" style={{ background: x.primary }} />
              </span>
            </span>
            <span className="min-w-0 px-0.5">
              <span className="flex items-center justify-between gap-1 text-sm font-semibold">
                {x.name}
                {on && <Check className="size-4 text-primary" aria-hidden />}
              </span>
              <span className="block text-xs leading-snug text-muted-foreground">{at(x.note)}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** Puts every demo record back to the seed, after a confirm (it cannot be undone). Keeps persona, language and colours. */
export function ResetDemo({ dark, onDone }: { dark?: boolean; onDone?: () => void }) {
  const reset = useDemo(st => st.reset)
  const { t, at } = useT()
  const [open, setOpen] = useState(false)
  const run = () => {
    reset()
    useTimeOffScenarios.setState({ failSubmit: false, balanceUnavailable: false, failRefresh: false })
    useTimeOffUI.getState().reset(useDemo.getState().s.persona)
    setOpen(false)
    onDone?.()
    toast.success(at("dsResetDone"))
  }
  return (
    <>
      {dark
        ? <button type="button" onClick={() => setOpen(true)} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-nav-muted transition-colors hover:bg-nav-2 hover:text-nav-foreground"><RotateCcw className="size-[18px]" aria-hidden /> {at("dsReset")}</button>
        : <Button variant="outline" size="lg" className="w-full sm:w-auto" onClick={() => setOpen(true)}><RotateCcw /> {at("dsReset")}</Button>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent role="alertdialog" className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{at("dsResetTitle")}</DialogTitle>
            <DialogDescription>{at("dsResetDesc")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="lg" onClick={() => setOpen(false)} autoFocus>{t("cancel")}</Button>
            <Button variant="destructive" size="lg" onClick={run}><RotateCcw /> {at("dsReset")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

export function SettingsPanel() {
  const open = useUI(st => st.settingsOpen)
  const setOpen = useUI(st => st.setSettingsOpen)
  const settings = useDemo(st => st.s.settings)
  const setSetting = useDemo(st => st.setSetting)
  const { at } = useT()

  return (
    <ResponsivePanel
      open={open}
      onOpenChange={setOpen}
      title={at("demoSettings")}
      description={at("dsNote")}
      footer={<ResetDemo onDone={() => setOpen(false)} />}
    >
      <section className="space-y-2 pb-5">
        <h3 className="text-sm font-semibold">{at("dsColor")}</h3>
        <p className="text-sm text-muted-foreground">{at("dsColorHelp")}</p>
        <SchemePicker />
      </section>
      <section className="space-y-2 pb-2">
        <h3 className="text-sm font-semibold">{at("layout")} · {at("dsTimecards")}</h3>
        <p className="text-sm text-muted-foreground">{at("dsLayoutHelp")}</p>
        <LayoutToggle className="mt-2" />
      </section>
      <div className="divide-y">
        <ToggleRow checked={settings.tags} onChange={v => setSetting("tags", v)} title={at("dsTags")}>
          {at("dsTagsHelp")}
        </ToggleRow>
        <ToggleRow checked={settings.hideViewAs} onChange={v => setSetting("hideViewAs", v)} title={at("dsHideViewAs")}>
          {at("dsHideViewAsHelp")}
        </ToggleRow>
        <ToggleRow checked={settings.simDuplicatePunchError} onChange={v => setSetting("simDuplicatePunchError", v)} title={at("dsDup")}>
          {at("dsDupHelp")}
        </ToggleRow>
      </div>
      <section className="space-y-2 py-4">
        <h3 className="text-sm font-semibold">{at("dsRegion")}</h3>
        <p className="text-sm text-muted-foreground">{at("dsRegionHelp")}</p>
        <div role="radiogroup" aria-label={at("dsRegion")} className="grid gap-1 rounded-xl bg-secondary p-1 sm:inline-flex">
          {([undefined, "EMEA", "NL"] as (LeaveRegion | undefined)[]).map(v => (
            <button
              key={v ?? "ukg"}
              type="button"
              role="radio"
              aria-checked={settings.leaveRegion === v}
              onClick={() => setSetting("leaveRegion", v)}
              className={cn(
                "min-h-11 rounded-[10px] px-3 text-left text-sm font-medium outline-none transition-[background-color,color,box-shadow] duration-200 focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-9",
                settings.leaveRegion === v ? "bg-card text-foreground shadow-soft" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {at(v === "EMEA" ? "dsRegionEmea" : v === "NL" ? "dsRegionNl" : "dsRegionUkg")}
            </button>
          ))}
        </div>
      </section>
      <TimeOffDemoSettings />
      <section className="mt-3 rounded-xl bg-muted p-4 text-sm">
        <h3 className="mb-1.5 font-semibold">{at("dsPaths")}</h3>
        <ol className="list-decimal space-y-1 pl-4 text-muted-foreground">
          {["dsPath1", "dsPath2", "dsPath3", "dsPath4"].map(k => <li key={k}>{at(k)}</li>)}
        </ol>
      </section>
    </ResponsivePanel>
  )
}
