import type { PersonaId, ViewId } from "@/data/reference-data"

export type PunchType = "IN" | "OUT" | "BRK_S" | "BRK_E" | "XFER"

export interface Labor {
  project: string
  task: string
  tc: string
  func: string
}

export interface Punch {
  id: string
  /** "YYYY-MM-DD HH:MM" in local time. */
  t: string
  type: PunchType
  proj: string | null
  task: string | null
  labor?: Labor | null
  src: string
  /** Transaction id of the simulated UKG call, or "seed". */
  sync: string | null
  edited?: boolean
}

export type RowStatus = "Draft" | "Submitted" | "Recorded" | "Approved" | "Rejected"

export interface GridRow {
  id: string
  proj: string
  task: string
  /** Seven daily values, Monday first, kept as typed strings so partial input survives. */
  h: string[]
  status: RowStatus
  note: string
  archived: boolean
  /** Saved in this demo session, so its recorded hours are not yet in the project's UKG baseline. */
  live?: boolean
  /** Changed since it was last submitted; kept on the line so a draft survives leaving the screen. */
  unsent?: boolean
  paycode?: string
  tc?: string
  func?: string
  /** Approved by the DEC-070 rule because the manager did not act in time. */
  auto?: boolean
}

export interface GridWeek {
  rows: GridRow[]
  auto?: boolean
  savedAt?: string
  /** When the employee last chose Save draft (nothing is sent to UKG). */
  draftAt?: string
}

export interface Approval {
  id: string
  emp: string
  empName: string
  period: string
  proj: string
  task: string
  days: number[]
  hours: number
  src: string
  status: "Pending" | "Approved" | "Rejected"
  note: string
  edited: null
  rowId: string | null
  /** The employee's comment on an hours request. */
  reason?: string
  /** When pending hours approve themselves (DEC-070); hourly submissions only. */
  due?: string
  auto?: boolean
}

export interface Txn {
  id: string
  ts: string
  emp: string
  action: string
  endpoint: string
  summary: string
  status: "Submitted" | "Accepted" | "Failed"
  ref: string
  error?: string
}

export interface AuditEntry {
  ts: string
  who: string
  emp: string
  what: string
  detail: string
  reason: string
}

/** One project's hourly entry in the Modern timecard. Times are "HH:MM"; break is minutes. */
export interface ModernEntry {
  start: string
  end: string
  brk: string
  show: boolean
}

export type TimecardLayout = "classic" | "modern"

export type ColorScheme = "spiro" | "marine" | "fern" | "cloud"

export type LeaveRegion = "US" | "EMEA" | "NL"

export interface Settings {
  simDuplicatePunchError: boolean
  tags: boolean
  hideViewAs: boolean
  layout: TimecardLayout
  /** Light color scheme built from the Spiro brand palette; missing means the default. */
  scheme?: ColorScheme
  /** Project dashboard hour alerts the viewer turned on, by project code. */
  projectAlerts?: Record<string, boolean>
  /** Who sees colleagues' leave on a project (EMEA-05, open for Spiro); missing means "project" (everyone on the project). */
  leaveVisibility?: "leads" | "project"
  /** Preview leave balances as another region (DEC-058); missing means each person's UKG country. */
  leaveRegion?: LeaveRegion
}

export interface TimeOffHistory {
  action: string
  at: string
  actor: string
  reason?: string
  rule?: string | null
}

export interface TimeOffRequest {
  id: string
  emp: string
  manager: string
  type: string
  start: string
  end: string
  duration: string
  hours: number | null
  startTime: string
  status: "Submitted" | "Approved" | "Refused" | "Cancelled"
  note: string
  created: string
  updated: string
  history: TimeOffHistory[]
  autoApproval?: { at: string; rule: string }
}

export interface TimeOffNotification {
  id: string
  emp: string
  status: string
  reason: string
  at: string
}

export interface TimeOffState {
  v: 1
  lastUpdated: string
  notifications: TimeOffNotification[]
  requests: TimeOffRequest[]
}

/** An employee's request to add a punch they forgot; the manager approves it into UKG. */
export interface MissedPunchRequest {
  id: string
  emp: string
  manager: string
  /** "YYYY-MM-DD" */
  date: string
  /** "HH:MM" */
  time: string
  type: PunchType
  reason: string
  note: string
  /** The UKG exception this request fixes; missing for a punch the employee reported themselves. */
  exception?: "MISSED_IN_PUNCH" | "MISSED_OUT_PUNCH"
  status: "Submitted" | "Approved" | "Refused" | "Cancelled"
  created: string
  decidedAt?: string
  decisionNote?: string
}

export type NotifyKind = "timeoff" | "project" | "punch"
export interface NotifyChannels { app: boolean; email: boolean }

/** One item in a person's in-app inbox; text is built from key + vars when shown. */
export interface InboxItem {
  id: string
  emp: string
  kind: NotifyKind
  key: string
  vars: Record<string, string | number>
  at: string
  read: boolean
  /** A copy also went out by (simulated) email. */
  emailed: boolean
}

export interface DemoState {
  v: 5
  seedWeek: string
  persona: PersonaId
  /** Set while a manager works on a direct report's hours (UKG-style employee switcher). */
  actingAs?: PersonaId | null
  lang: string
  view: ViewId
  period: number
  seq: number
  settings: Settings
  punches: Record<string, Punch[]>
  comments: Record<string, Record<string, string>>
  /** Timecard approval per day: employee → date → approver name (DEC-110: marks the day, does not lock it). */
  tcAppr: Record<string, Record<string, string>>
  /** Employee approval requests for a date range: employee → requests, newest last. */
  tcReqs?: Record<string, { start: string; end: string; at: string; status?: "rejected"; note?: string; by?: string; decidedAt?: string }[]>
  hidden: Record<string, Record<string, boolean>>
  grid: Record<string, Record<string, GridWeek>>
  approvals: Approval[]
  txns: Txn[]
  audit: AuditEntry[]
  pendingPunchTransfers: Record<string, Labor>
  odooAssignments: Record<string, string[]>
  punchOdooHidden: Record<string, Record<string, boolean>>
  /** Modern hourly timecard entries: emp → date → project → entry. */
  modern: Record<string, Record<string, Record<string, ModernEntry>>>
  /** Modern timecard week status: emp → period key → status. */
  modernStatus: Record<string, Record<string, "Draft" | "Submitted">>
  timeOff: TimeOffState
  /** In-app notifications for every person; missing in states saved before inboxes existed. */
  inbox?: InboxItem[]
  /** Missed punch requests; missing in states saved before the feature existed. */
  missedPunches?: MissedPunchRequest[]
  /** Notification channels each person chose, per kind. Defaults: in-app on, email off. */
  notifyPrefs?: Record<string, Record<string, NotifyChannels>>
  /** Pay code edits a manager added on the timecard: employee → edits (UKG Pay code + Amount). */
  pcEdits?: Record<string, ManagerPaycode[]>
}

export interface ManagerPaycode { id: string; date: string; paycode: string; hours: number; /** Code of the holiday or leave row this edit replaces (hours 0 = removed). */ replaces?: string }

/** One change in a manager's timecard Save, as in the UKG timecard grid. */
export type TimecardChange =
  /** Add (no id), change, or delete (time "") a punch. */
  | { kind: "punch"; id?: string; date: string; type: PunchType; time: string; proj?: string | null; task?: string | null; labor?: Labor | null }
  /** Add (no id), change, or delete (hours null) a pay code edit. */
  | { kind: "pay"; id?: string; date: string; paycode: string; hours: number | null; replaces?: string }
