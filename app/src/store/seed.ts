import { AVA_PN, LABOR, PERSONAS, PROJECTS, ZOFIA_PN } from "@/data/reference-data"
import { ODOO_PROJECTS, ORG_ENTRIES } from "@/data/org.generated"
import { timeOffSeed, ukgRequests } from "@/data/time-off"
import { tasksFor } from "@/lib/engine"
import { addDays, periodDays, periodKey, todayStr, ymd } from "@/lib/dates"
import type { Approval, DemoState, GridRow, InboxItem, MissedPunchRequest, Punch, PunchType } from "./types"

export const STORE_KEY = "spiro-demo-react-v6"

const rid = (p: string) => p + Math.random().toString(36).slice(2, 9)

type Step = [string, PunchType, string?, string?]

function seedDay(date: string, pattern: Step[]): Punch[] {
  return pattern.map(([time, type, proj, task]) => ({
    id: rid("p"), t: `${date} ${time}`, type, proj: proj || null, task: task || null, src: "Seed", sync: "seed",
  }))
}

export function seed(): DemoState {
  const st: DemoState = {
    v: 4, seedWeek: periodKey(0), persona: "maya", lang: "en", view: "punch", period: 0, seq: 1000,
    settings: { simDuplicatePunchError: false, tags: false, hideViewAs: false, layout: "classic" },
    punches: { ava: [], lukas: [] }, comments: { ava: {}, lukas: {} }, tcAppr: {}, hidden: {},
    grid: { zofia: {}, maya: {} }, approvals: [], txns: [], audit: [],
    pendingPunchTransfers: {}, odooAssignments: {}, punchOdooHidden: {},
    modern: {}, modernStatus: {}, timeOff: timeOffSeed(), inbox: seedInbox(), notifyPrefs: {},
  }
  const prev = periodDays(-1), cur = periodDays(0), today = todayStr()

  // Ava: her real UKG spans (Spiro UAT, Jun–Aug 2026), moved onto the demo's previous and current week by weekday order.
  st.punches.ava = realPunches(prev, cur.filter(d => d < today))

  // Lukas: warehouse transfers.
  const L = st.punches.lukas
  const lp: Step[] = [["06:58", "IN", "BER-1102", "Build"], ["09:40", "XFER", "MUC-2077", "Kitting"], ["11:30", "BRK_S"], ["12:00", "BRK_E"], ["13:15", "XFER", "BER-1102", "Load-out"], ["15:31", "OUT"]]
  prev.slice(0, 5).forEach(d => L.push(...seedDay(d, lp)))
  cur.slice(0, 5).forEach(d => { if (d < today) L.push(...seedDay(d, lp)) })

  // Seeded transfers carry the employee's labor-category defaults, never their Odoo project/task.
  Object.entries(st.punches).forEach(([emp, punches]) => punches.forEach(p => {
    if (p.type === "XFER") {
      const d = LABOR.byPersona[emp]
      p.labor = { project: d?.project || "", task: d?.task || "", tc: d?.tc || "", func: d?.func || "" }
    }
  }))

  // Project hours: Zofia (hourly, PL) and Maya (salaried, UK).
  const row = (proj: string, task: string, h: (number | string)[], status: GridRow["status"] = "Draft"): GridRow => ({
    id: rid("r"), proj, task,
    h: [...h, ...Array(7 - h.length).fill("")].map(v => (v === "" ? "" : String(v))),
    status, note: "", archived: false,
  })
  // Zofia: her two latest weeks of real UKG spans (Spiro UAT), by project and weekday, on the demo's previous and current week.
  const zw = (day: string) => { const d = new Date(day + "T00:00:00"); return [ymd(addDays(d, -((d.getDay() + 6) % 7))), (d.getDay() + 6) % 7] as const }
  const zSpans = ORG_ENTRIES.filter(e => e.pn === ZOFIA_PN && e.project)
  const zWeeks = [...new Set(zSpans.map(e => zw(e.day)[0]))].sort().slice(-2)
  const zRows = (week: string | undefined, upTo: number, status: GridRow["status"]) => {
    const by = new Map<string, number[]>()
    zSpans.filter(e => zw(e.day)[0] === week && zw(e.day)[1] < upTo).forEach(e => {
      const k = `${e.project}|${e.sub || tasksFor("zofia", e.project)[0] || ""}`
      const h = by.get(k) || Array(7).fill(0)
      h[zw(e.day)[1]] += e.hours
      by.set(k, h)
    })
    return [...by].map(([k, h]) => row(k.split("|")[0], k.split("|")[1], h.map(x => (x ? Math.round(x * 100) / 100 : "")), status))
  }
  const todayIdx = cur.filter(d => d < today).length
  st.grid.zofia[periodKey(-1)] = { rows: zRows(zWeeks[1], 7, "Approved") }
  st.grid.zofia[periodKey(0)] = { rows: zRows(zWeeks[0], todayIdx, "Draft") }
  // Maya: real Odoo projects and service lines (UAT); hours are sample, UAT has no salaried hours yet.
  const O = ODOO_PROJECTS // Emily's real Odoo projects
  st.grid.maya[periodKey(-1)] = { rows: [row(O[0].code, O[0].tasks[0], [4, 5, 4, 3, 4], "Recorded"), row(O[1].code, O[1].tasks[0], [2.5, 2, 3, 3, 2], "Recorded"), row("OTHER", "Meetings › Department", [1.5, 1, 1, 2, 2], "Recorded")] }
  st.grid.maya[periodKey(0)] = { rows: [row(O[0].code, O[0].tasks[0], [4]), row(O[1].code, O[1].tasks[0], [2.5]), row("OTHER", "Meetings › Department", [1.5])] }

  // Approval queue for other employees.
  const ap = (emp: string, empName: string, off: number, proj: string, task: string, days: number[], status: Approval["status"] = "Pending"): Approval => ({
    id: rid("a"), emp, empName, period: periodKey(off), proj, task, days, hours: days.reduce((a, b) => a + b, 0),
    src: "Timecard", status, note: "", edited: null, rowId: null,
  })
  st.approvals.push(ap("priya", "Priya Shah", 0, "PRJ-4821", "Booth install", [8, 8, 0, 0, 0, 0, 0]))
  st.approvals.push(ap("marcus", "Marcus Lee", 0, "PRJ-4908", "Graphics", [4, 4.5, 4, 0, 0, 0, 0]))
  st.approvals.push(ap("jan", "Jan Nowak", -1, "PL-8804", "Install", [8, 8, 7.5, 8, 6.5, 0, 0]))
  st.approvals.push(ap("jan", "Jan Nowak", -1, "PL-8810", "Supplier calls", [0, 2, 0, 2, 0, 0, 0], "Approved"))
  st.audit.push({ ts: `${prev[4]} 18:05`, who: "System", emp: "ava", what: "Nightly calculated totals pulled from UKG", detail: "POST /v1/timekeeping/timecard_metrics/multi_read", reason: "" })
  seedMissedPunches(st)
  return st
}

/** Real timecard spans for Ava, stored as local wall-clock time (the "Z" suffix is not a real UTC offset) and replayed on the demo days. */
function realPunches(prev: string[], cur: string[]): Punch[] {
  const pad = (n: number) => String(n).padStart(2, "0")
  const local = (iso: string) => { const d = new Date(iso); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}` }
  const byDay = new Map<string, typeof ORG_ENTRIES>()
  ORG_ENTRIES.filter(e => e.pn === AVA_PN && e.start).forEach(e => byDay.set(e.day, [...(byDay.get(e.day) || []), e]))
  const days = [...byDay.keys()].sort()
  const target = [...prev.slice(0, 5), ...cur.slice(0, 5)]
  const src = days.slice(-target.length)
  const out: Punch[] = []
  target.forEach((date, i) => {
    const spans = (byDay.get(src[i - (target.length - src.length)]) || []).sort((a, b) => a.start.localeCompare(b.start))
    spans.forEach((e, j) => {
      const contiguous = j > 0 && spans[j - 1].end === e.start
      out.push(...seedDay(date, [[local(e.start), contiguous ? "XFER" : "IN", e.project || undefined, e.sub || (e.project ? tasksFor("ava", e.project)[0] : undefined)]]))
      if (!spans[j + 1] || spans[j + 1].start !== e.end) out.push(...seedDay(date, [[local(e.end), "OUT"]]))
    })
  })
  return out
}

/** A few recent notifications so each persona's inbox is not empty on first open. */
/** Two of Oliver's reports waiting on him, plus one decided request, with the punches around them for context.
    Ava's own gap (previous Thursday, no out punch) is left open so the request can be demoed from her timecard. */
export function seedMissedPunches(st: DemoState) {
  const prev = periodDays(-1), cur = periodDays(0), today = todayStr()
  const past = [...prev, ...cur].filter(d => d < today && ![0, 6].includes(new Date(d + "T12:00").getDay()))
  const [d1, d2, d3] = [past[past.length - 1], past[past.length - 2], past[past.length - 4]]
  st.punches.priya = seedDay(d1, [["12:00", "BRK_S", "PRJ-4821", "Booth install"], ["12:30", "BRK_E"], ["17:04", "OUT"]])
  st.punches.marcus = [
    ...seedDay(d2, [["07:52", "IN", "PRJ-4908", "Graphics"], ["11:58", "BRK_S"], ["12:31", "BRK_E"]]),
    ...seedDay(d3, [["08:03", "IN", "PRJ-4821", "Client delivery"], ["12:00", "BRK_S"], ["12:30", "BRK_E"], ["16:30", "OUT"]]),
  ]
  const req = (id: string, emp: string, date: string, time: string, type: PunchType, reason: string, note: string, created: string, extra: Partial<MissedPunchRequest> = {}): MissedPunchRequest =>
    ({ id, emp, manager: "oliver", date, time, type, reason, note, status: "Submitted", created, ...extra })
  st.missedPunches = [
    req("MP-2041", "priya", d1, "07:58", "IN", "Device or network issue", "The kiosk at the venue was offline when I arrived.", `${d1} 17:10`),
    req("MP-2039", "marcus", d2, "16:45", "OUT", "Forgot to punch", "", `${d2} 18:02`),
    req("MP-2032", "marcus", d3, "12:00", "BRK_S", "Forgot to punch", "Lunch 12:00–12:30.", `${d3} 16:40`, { status: "Approved", decidedAt: `${d3} 17:15` }),
  ]
}

export function seedInbox(): InboxItem[] {
  const prev = periodDays(-1)
  const item = (emp: string, kind: InboxItem["kind"], key: string, vars: InboxItem["vars"], at: string, read = false): InboxItem =>
    ({ id: rid("n"), emp, kind, key, vars, at, read, emailed: false })
  return [
    item("ava", "project", "ntProjectHot", { name: "Grace Kim", pct: 102, project: "Global Brand Activation" }, `${todayStr()} 08:15`),
    item("ava", "timeoff", "ntTimeOffApproved", { type: "personalCare", start: prev[1], end: prev[1] }, `${prev[2]} 09:40`, true),
    item("maya", "project", "ntProjectHot", { name: PERSONAS.maya.name, pct: 74, project: PROJECTS[ODOO_PROJECTS[0].code].name }, `${todayStr()} 07:50`),
    item("zofia", "project", "ntProjectHot", { name: PERSONAS.zofia.name, pct: 87, project: PROJECTS[PERSONAS.zofia.projects[0]]?.name || "" }, `${prev[4]} 16:10`),
    item("oliver", "project", "ntProjectHot", { name: "Priya Shah", pct: 91, project: "Global Brand Activation" }, `${todayStr()} 08:15`),
    item("lukas", "project", "ntProjectHot", { name: PERSONAS.lukas.name, pct: 83, project: "Berlin Expo Build" }, `${prev[3]} 15:00`, true),
  ]
}

/** Saved state is kept only within the week it was seeded, so relative demo dates stay meaningful. */
export function load(): DemoState {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (raw) {
      const s = JSON.parse(raw) as DemoState
      // Saved state that points at projects the current data no longer has (e.g. after the snapshot changes) is reseeded, not rendered.
      const known = (c: string | null | undefined) => !c || !!PROJECTS[c]
      const stale = s && (Object.values(s.grid || {}).some(w => Object.values(w).some(x => x.rows.some(r => !known(r.proj))))
        || Object.values(s.punches || {}).some(ps => ps.some(x => !known(x.proj))))
      if (s && s.v === 4 && s.seedWeek === periodKey(0) && !stale) {
        s.inbox ||= seedInbox()
        if (!s.missedPunches) seedMissedPunches(s)
        // Saved before the UKG leave snapshot was added: add the team's real leave once.
        if (!s.timeOff.requests.some(r => r.id.startsWith("UKG-"))) s.timeOff.requests.push(...ukgRequests())
        return s
      }
    }
  } catch {
    /* Private mode or corrupt data: fall back to a fresh seed. */
  }
  return seed()
}

export function persist(s: DemoState) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s))
  } catch {
    /* Storage may be unavailable; the demo still runs in memory. */
  }
}
