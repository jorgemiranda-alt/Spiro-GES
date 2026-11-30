/* In-app inbox and email preferences. Email delivery is simulated: items are only marked as emailed. */
import type { Draft } from "immer"
import { nowTs } from "@/lib/dates"
import type { DemoState, InboxItem, NotifyChannels, NotifyKind } from "@/store/types"

export const NOTIFY_KINDS: NotifyKind[] = ["timeoff", "project", "punch"]
const DEFAULT: NotifyChannels = { app: true, email: false }

/** The notification catalog (Spiro Notifications sheet). `mute`: the user may turn both channels off (DEC-042);
 *  otherwise at least one channel stays on. `who`: "employee" rows show to everyone, the rest to managers only. */
export const CATALOG = [
  { id: "to_new", kind: "timeoff", label: "New time-off request", who: "manager", mute: false },
  { id: "to_decision", kind: "timeoff", label: "Time-off request approved / refused / auto-approved", who: "employee", mute: false },
  { id: "to_cancel", kind: "timeoff", label: "Time-off request cancelled", who: "manager", mute: true },
  { id: "to_remind", kind: "timeoff", label: "Time-off approval reminder", who: "manager", mute: false },
  { id: "ph_budget", kind: "project", label: "Budget alert (75% / 91% / 100% / over budget)", who: "employee", mute: true },
  { id: "ph_approve", kind: "project", label: "Project hours to approve", who: "manager", mute: false },
  { id: "ph_decision", kind: "project", label: "Project hours approved / rejected / auto-approved", who: "employee", mute: false },
  { id: "tc_request", kind: "project", label: "Timecard approval request", who: "manager", mute: false },
  { id: "tc_decision", kind: "project", label: "Timecard approved / approval removed", who: "employee", mute: false },
  { id: "mp_weekly", kind: "punch", label: "Missed punch (weekly summary, Friday 5 p.m.)", who: "employee", mute: false },
  { id: "mp_approve", kind: "punch", label: "Missed punch request to approve", who: "manager", mute: false },
  { id: "mp_remind", kind: "punch", label: "Missed punch approval reminder", who: "manager", mute: false },
  { id: "mp_decision", kind: "punch", label: "Missed punch request approved / rejected", who: "employee", mute: false },
] as const satisfies readonly { id: string; kind: NotifyKind; label: string; who: string; mute: boolean }[]
export type NotifyId = (typeof CATALOG)[number]["id"]
export const catalogEntry = (id: NotifyId) => CATALOG.find(c => c.id === id)!
export const INBOX_LIMIT = 50

/** The weekly missed-punch summary is on by default and users cannot turn the in-app channel off (DEC-052). */
export const ALWAYS_ON: NotifyId = "mp_weekly"

export const prefsFor = (s: DemoState, emp: string, id: NotifyId): NotifyChannels =>
  ({ ...DEFAULT, ...s.notifyPrefs?.[emp]?.[id], ...(id === ALWAYS_ON && { app: true }) })

/** Sends a notification through the channels the recipient turned on. */
export function notifyPerson(s: Draft<DemoState>, emp: string, id: NotifyId, key: string, vars: InboxItem["vars"] = {}) {
  const { kind } = catalogEntry(id)
  const pref = prefsFor(s as DemoState, emp, id)
  if (!pref.app && !pref.email) return
  s.inbox ||= []
  // With in-app off, an emailed item is kept as already read so it still shows in history.
  s.inbox.unshift({ id: "n" + Date.now().toString(36) + s.inbox.length, emp, kind, key, vars, at: nowTs(), read: !pref.app, emailed: pref.email })
  // Keep each person's inbox to the most recent items.
  let kept = 0
  s.inbox = s.inbox.filter(n => n.emp !== emp || ++kept <= INBOX_LIMIT)
}

export const inboxFor = (s: DemoState, emp: string) => (s.inbox || []).filter(n => n.emp === emp)
export const unreadCount = (s: DemoState, emp: string) => inboxFor(s, emp).filter(n => !n.read).length
export const emailFor = (name: string) => name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, ".") + "@spiro.example"
