/* Missed punch requests: the employee asks, the manager approves, and the punch is written to UKG (simulated). */
import { create } from "zustand"
import { PERSONAS, type PersonaId } from "@/data/reference-data"
import { TO_SAMPLE } from "@/data/time-off"
import { nowTs } from "@/lib/dates"
import { punchGaps, type PunchGap } from "@/lib/engine"
import { notifyPerson } from "@/lib/notifications"
import { useDemo } from "@/store/store"
import type { DemoState, MissedPunchRequest, PunchType } from "@/store/types"
import type { Tone } from "@/components/app/status"

export const PUNCH_LABEL_KEY: Record<PunchType, string> = { IN: "punchIn", OUT: "punchOut", BRK_S: "startBreak", BRK_E: "endBreak", XFER: "transfer" }
export const STATUS_TONE: Record<MissedPunchRequest["status"], Tone> = { Submitted: "warning", Approved: "success", Refused: "danger", Cancelled: "neutral" }
export const REQUESTABLE: PunchType[] = ["IN", "OUT", "BRK_S", "BRK_E"]

export const managerOf = (emp: string) => TO_SAMPLE.employees[emp]?.manager || ""
export const requestsOf = (s: DemoState) => s.missedPunches || []
export const pendingFor = (s: DemoState, date: string, type: PunchType) =>
  requestsOf(s).find(r => r.emp === s.persona && r.date === date && r.type === type && r.status === "Submitted")
export const teamQueue = (s: DemoState) => requestsOf(s).filter(r => r.manager === s.persona && r.status === "Submitted")
/** Everyone whose punches the demo holds and who reports to this manager. */
export const teamOf = (s: DemoState, mgr: string) => Object.keys(s.punches).filter(e => e !== mgr && managerOf(e) === mgr)
/** The team's open missed-punch exceptions: what the manager's daily digest lists (DEC-041). */
export const teamGaps = (s: DemoState, mgr: string) => teamOf(s, mgr).flatMap(e => punchGaps(s, e)).sort((a, b) => a.date.localeCompare(b.date))

/** Which request form is open, and what it was opened from. */
interface FormState {
  open: boolean; n: number; date: string; type: PunchType; after: string | null; gap: PunchGap | null
  show: (p?: { date?: string; type?: PunchType; after?: string | null; gap?: PunchGap }) => void; close: () => void
}
export const useMissedPunchForm = create<FormState>(set => ({
  open: false, n: 0, date: "", type: "OUT", after: null, gap: null,
  show: (p = {}) => set(st => p.gap
    ? { n: st.n + 1, open: true, date: p.gap.date, type: p.gap.type, after: p.gap.type === "OUT" ? p.gap.near : null, gap: p.gap }
    : { n: st.n + 1, open: true, date: p.date || "", type: p.type || "OUT", after: p.after ?? null, gap: null }),
  close: () => set({ open: false }),
}))

/** Returns an error key, or null when the request was sent. */
export function submitMissedPunch({ gap, ...input }: { date: string; time: string; type: PunchType; reason: string; note: string; after: string | null; gap?: PunchGap | null }): string | null {
  const st = useDemo.getState().s
  if (!input.date || !input.time) return "mpErrMissing"
  if (`${input.date} ${input.time}` > nowTs()) return "mpErrFuture"
  if (input.after && input.type === "OUT" && input.time <= input.after) return "mpErrBefore"
  if (gap?.type === "IN" && gap.near && input.time >= gap.near) return "mpErrAfter"
  if (pendingFor(st, input.date, input.type)) return "mpErrDup"
  useDemo.getState().mutate(s => {
    s.missedPunches ||= []
    const n = Math.max(2041, ...s.missedPunches.map(r => Number(r.id.slice(3)) || 0)) + 1
    const r: MissedPunchRequest = { id: `MP-${n}`, emp: s.persona, manager: managerOf(s.persona), status: "Submitted", created: nowTs(), ...input, note: input.note.trim(), ...(gap && { exception: gap.code }) }
    s.missedPunches.unshift(r)
    if (r.manager) notifyPerson(s, r.manager, "mp_approve", "ntPunchSubmitted", { who: r.emp, punch: r.type, date: r.date, time: r.time })
  })
  return null
}

export function cancelMissedPunch(id: string) {
  useDemo.getState().mutate(s => {
    const r = s.missedPunches?.find(x => x.id === id)
    if (r?.status === "Submitted") { r.status = "Cancelled"; r.decidedAt = nowTs() }
  })
}

export function decideMissedPunch(id: string, approve: boolean, note = "") {
  const store = useDemo.getState()
  const r = requestsOf(store.s).find(x => x.id === id)
  if (!r || r.status !== "Submitted") return
  if (approve) {
    const at = `${r.date} ${r.time}`
    // Demo personas go through the simulated UKG call; sample team members only get the punch on record.
    if (PERSONAS[r.emp as PersonaId]) store.addPunch(r.emp, r.type, { at, src: `Missed punch request ${r.id}` })
    else store.mutate(s => { (s.punches[r.emp] ||= []).push({ id: `p${r.id}`, t: at, type: r.type, proj: null, task: null, src: `Missed punch request ${r.id}`, sync: null }) })
  }
  store.mutate(s => {
    const x = s.missedPunches!.find(y => y.id === id)!
    x.status = approve ? "Approved" : "Refused"
    x.decidedAt = nowTs()
    x.decisionNote = note.trim()
    notifyPerson(s, x.emp, "mp_decision", approve ? "ntPunchApproved" : "ntPunchRefused", { punch: x.type, date: x.date, time: x.time })
  })
}
