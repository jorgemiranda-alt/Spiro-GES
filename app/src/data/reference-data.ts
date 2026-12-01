/* ---------- Reference data (simulated Odoo + UKG) ---------- */
export interface Project {
  name: string; client: string; show: string; umbrella: string; tasks: string[]; taskReq: boolean;
  approver: string; est: number; used: number; active: boolean; nonBill?: boolean; startIn?: number;
  /** Odoo CRM stage. Hours are allowed only in ELIGIBLE_STAGES (DEC-046); `active` is derived from it. */
  stage?: string;
  /** Day the project left an eligible stage. Days before it stay open; it stays listed for that week only. */
  closedFrom?: string;
  /** Real UKG hours the persona logged to this project (UAT timecards). */
  ukgHours?: number;
}
export type PersonaId = "ava" | "maya" | "avaEmea" | "mayaEmea" | "oliver";
export type ViewId = "home" | "punch" | "timecard" | "grid" | "journeys" | "timeoff" | "projects" | "approvals" | "team";
export interface Persona {
  name: string; short: string; initials: string; label: string; role: string; country: string;
  type: "hourly" | "salary" | "approver"; lang: string; projects: string[]; badge?: string; /** UKG person number in the real UAT org extract */ pn?: string;
  sched: { start: string; end: string; brk: number; days: number[] } | null;
  views: ViewId[]; land: ViewId; ot: boolean;
}
export interface LaborProject { v: string; l: string; taskReq: boolean; tasks: string[] }
export interface LaborDefaults { location: string; project: string; task: string; tc: string; func: string }
/** Non-billable activities (GES "Activity List"): level 1 group, level 2 activity. Sent to UKG as labor categories, not to Odoo. */
export const OTHER_TIME = "OTHER"
export interface Activity { name: string; def: string }
export const ACTIVITIES: { group: string; def?: string; items: Activity[] }[] = [
 {group:"Creative And Design Support",items:[{name:"Client",def:"Client specific"},{name:"Agency",def:"Spiro internal ask"},{name:"Enterprise",def:"GES internal ask"}]},
 {group:"Ops Support - Shop",items:[{name:"Inv or Materials or Maint",def:"In shop taking inventory, material counts, show maintenance"},{name:"Light Duty",def:"Worker's comp"},{name:"Union Minimum",def:"Variance hours worked v. contract"}]},
 {group:"Ops Support - Admin",items:[{name:"Admin Support",def:"Paperwork, misc tasks"},{name:"Meeting or Training",def:"Safety meetings, sup training, etc."},{name:"Travel",def:"Travel to/from showsite"}]},
 {group:"Ops Support - Staff",items:[{name:"Field Sup or Shop or Asst City Mgr",def:"Working role"}]},
 {group:"Client Account Management",items:[{name:"Meetings",def:"Non-project: client calls, meetings, QBRs, etc."},{name:"Client Svc Gen Support",def:"AM support of AD"},{name:"P&L management",def:"Client-level financial tracking/tasks"}]},
 {group:"Department Management",items:[{name:"Resourcing",def:"Team resource management, allocations, forecasting"},{name:"Financial",def:"Department/OH financial tracking: budget build, forecasting, etc."},{name:"Issue Resolution",def:"Addressing elevated department issues"}]},
 {group:"Ways of Working",items:[{name:"Workflow",def:"Building end-to-end solutions for any part of the business"},{name:"Policy or Procedures",def:"Building SOPs or procedural steps for a specific need"},{name:"System",def:"Support for system implementation or enhancements"}]},
 {group:"Meetings",items:[{name:"Town Hall",def:"Enterprise or agency"},{name:"Department",def:"Leadership, all team, general briefing"},{name:"1-1",def:"Direct report, manager, performance reviews, etc."}]},
 {group:"General Admin",items:[{name:"Email And Data Entry",def:"Email; system records maintenance/data entry"},{name:"Travel or Expense",def:"Booking travel, expenses"},{name:"Travel",def:"Traveling"}]},
 {group:"IT And Systems Support",def:"Computer issues, GSD tickets/support",items:[]},
 {group:"Culture",items:[{name:"Award Submissions",def:"Spiro.gives, Spotlight awards, etc."},{name:"ERG Emp Resource Grps",def:"Prism.Pride, Green Team/sustainability, etc."}]},
 {group:"Onboarding And Training",items:[{name:"Orientation or New Hire",def:"System set-up, role-based training, etc."},{name:"Enterprise Training",def:"Mandatory training (IT, P&C, compliance/safety, etc.)"},{name:"Skills Training",def:"Spiro.YOU: personal development, soft skills, leadership"}]},
 {group:"Downtime",def:"No deliverables, capacity to support",items:[]},
]
export const PROJECTS: Record<string, Project> = {
 "PRJ-4821":{name:"Global Brand Activation",client:"Northwind Health",show:"HLTH 2026",umbrella:"Northwind Program",tasks:["Client delivery","Booth install","Project management"],taskReq:false,approver:"oliver",est:400,used:352,active:true},
 "PRJ-4908":{name:"Creative Production Support",client:"Contoso Retail",show:"Retail Summit",umbrella:"Contoso Retainer",tasks:["Production support","Graphics"],taskReq:false,approver:"oliver",est:220,used:120,active:true},
 "PRJ-4700":{name:"Spring Summit Build",client:"Northwind Health",show:"Spring Summit",umbrella:"Northwind Program",tasks:["Booth install"],taskReq:false,approver:"oliver",est:120,used:118,active:false},
 "BER-1102":{name:"Berlin Expo Build",client:"Fabrikam Auto",show:"IAA Berlin",umbrella:"",tasks:["Build","Load-out"],taskReq:false,approver:"jonas",est:900,used:610,active:true},
 "MUC-2077":{name:"Munich Client Kit",client:"Tailspin",show:"bauma",umbrella:"",tasks:["Kitting","Packing"],taskReq:false,approver:"jonas",est:300,used:140,active:true},
 "MUC-1999":{name:"Munich Auto Show",client:"Fabrikam Auto",show:"Auto Show 2025",umbrella:"",tasks:["Build"],taskReq:false,approver:"jonas",est:500,used:500,active:false},
 "PL-8804":{name:"Warsaw Retail Event",client:"Contoso Retail",show:"Warsaw Retail Days",umbrella:"Contoso Retainer",tasks:["Detailing","Install","Supervision"],taskReq:true,approver:"oliver",est:160,used:110,active:true},
 "PL-8810":{name:"Supplier Coordination",client:"Contoso Retail",show:"Warsaw Retail Days",umbrella:"Contoso Retainer",tasks:["Supplier calls","Quality checks"],taskReq:true,approver:"oliver",est:80,used:50,active:true},
 "PL-8650":{name:"Poznań Trade Fair",client:"Litware",show:"Poznań Fair",umbrella:"",tasks:["Install"],taskReq:true,approver:"oliver",est:90,used:88,active:false},
 "PRJ-5310":{name:"Retail Experience Refresh",client:"Contoso Retail",show:"Flagship refresh",umbrella:"Contoso Retainer",tasks:["Concept development","Client workshop"],taskReq:false,approver:"oliver",est:260,used:150,active:true},
 "PRJ-5266":{name:"EMEA Brand Strategy",client:"Northwind Health",show:"EMEA roadshow",umbrella:"Northwind Program",tasks:["Client workshop","Strategy"],taskReq:false,approver:"oliver",est:140,used:60,active:true},
 "PL-8920":{name:"Gdańsk Expo Prep",client:"Litware",show:"Gdańsk Expo",umbrella:"",tasks:["Planning","Supplier calls"],taskReq:true,approver:"oliver",est:120,used:0,active:true,startIn:60},
 "PL-8933":{name:"Łódź Pop-up Store",client:"Contoso Retail",show:"Łódź Pop-up",umbrella:"Contoso Retainer",tasks:["Concept","Install"],taskReq:false,approver:"oliver",est:90,used:0,active:true,startIn:45},
 "PRJ-5400":{name:"Q1 Campaign Planning",client:"Northwind Health",show:"Q1 launch",umbrella:"Northwind Program",tasks:["Strategy","Client workshop"],taskReq:false,approver:"oliver",est:200,used:0,active:true,startIn:90},
 "PRJ-5412":{name:"Summer Launch Concept",client:"Contoso Retail",show:"Summer launch",umbrella:"Contoso Retainer",tasks:["Concept development"],taskReq:false,approver:"oliver",est:110,used:0,active:true,startIn:30},
 /* Non-billable "Other time": not an Odoo project. Activities come from UKG (GES Activity List). */
 [OTHER_TIME]:{name:"Other time",client:"Non-billable · UKG",show:"—",umbrella:"",tasks:ACTIVITIES.flatMap(g => g.items.length ? g.items.map(i => `${g.group} › ${i.name}`) : [g.group]),taskReq:true,approver:"camille",est:0,used:0,active:true,nonBill:true}
};
export const APPROVERS: Record<string, string> = {oliver:"Oliver Grant",camille:"Camille Dubois",jonas:"Jonas Richter"};
export const PERSONAS: Record<PersonaId, Persona> = {
 ava:{name:"Ava Mitchell",short:"Ava",initials:"AM",label:"Ava Mitchell · US · Hourly (punch)",role:"Client Production Coordinator",country:"US",type:"hourly",lang:"en",projects:["PRJ-4821","PRJ-4908","PRJ-4700"],sched:{start:"08:00",end:"17:00",brk:30,days:[1,2,3,4,5]},views:["home","punch","timecard"],land:"punch",ot:true},
 maya:{name:"Maya Chen",short:"Maya",initials:"MC",label:"Maya Chen · US · Salaried",role:"Senior Creative Director",country:"US",type:"salary",lang:"en",projects:["PRJ-5310","PRJ-5266","PRJ-5400","PRJ-5412"],sched:null,views:["home","grid"],land:"grid",ot:false},
 /* EMEA-only salaried sample (UK, not in the US UKG tenant): shows the EMEA leave balances in days (D4). */
 oliver:{name:"Oliver Grant",short:"Oliver",initials:"OG",label:"Oliver Grant · Manager",role:"Manager",country:"UK",type:"approver",lang:"en",projects:[],pn:"000095036",sched:null,views:["home","team","approvals","timecard"],land:"home",ot:false}
} as Partial<Record<PersonaId, Persona>> as Record<PersonaId, Persona>; // avaEmea / mayaEmea are copied from ava / maya below
export const REASONS = ["Forgot to punch","Wrong time recorded","Wrong project","Device or network issue","Approved by manager"];

/* ---------- UKG Pro WFM labor-category defaults (simulated) ---------- */
export const PAYCODES = ["Hours Worked"];

/** Company holidays by UKG country, as UKG posts them: a Holiday paycode edit on the timecard (DEC-118).
    ponytail: fixed sample list; the real sync reads the paycode edits off the UKG timecard, which also carry approved leave. */
export const HOLIDAYS: Record<string, Record<string, string>> = {
  US: { "2026-11-26": "Thanksgiving Day", "2026-11-27": "Thanksgiving Friday", "2026-12-24": "Christmas Eve", "2026-12-25": "Christmas Day", "2027-01-01": "New Year's Day" },
  UK: { "2026-12-25": "Christmas Day", "2026-12-28": "Boxing Day (substitute)", "2027-01-01": "New Year's Day" },
  NL: { "2026-12-25": "Eerste Kerstdag", "2026-12-26": "Tweede Kerstdag", "2027-01-01": "Nieuwjaarsdag" },
};
export const LABOR: { opts: { proj: LaborProject[]; tc: string[]; func: string[] }; byPersona: Record<string, LaborDefaults> } = {
 opts:{
  // Real UKG UAT labor-category values (static, from the Hourly Timecard extract, spiro-app/data/uat-extract/timecards.json; DEC-128).
  // Project = UKG Project name without the customer (privacy). Task is not used (99.1% blank in UKG, N5), so no project needs one.
  // ponytail: only values seen in the extract; read /v2/commons/labor_categories + labor_entries/apply_read when the live sync is built.
  proj:[
   {v:"01904 0000 P 152822",l:"01904 0000 P 152822",taskReq:false,tasks:[]},
   {v:"01174 2610 HFS3 841406",l:"01174 2610 HFS3 841406",taskReq:false,tasks:[]},
   {v:"01224 2607 AAFCC 841917",l:"01224 2607 AAFCC 841917",taskReq:false,tasks:[]},
   {v:"01224 2609 HASDC 841404",l:"01224 2609 HASDC 841404",taskReq:false,tasks:[]},
   {v:"01254 2610 AAP1 841760",l:"01254 2610 AAP1 841760",taskReq:false,tasks:[]},
   {v:"01424 2609 AVAHO1 843683",l:"01424 2609 AVAHO1 843683",taskReq:false,tasks:[]},
   {v:"01514 2609 TAPON 838775",l:"01514 2609 TAPON 838775",taskReq:false,tasks:[]},
   {v:"01514 2610 AAFP 842710",l:"01514 2610 AAFP 842710",taskReq:false,tasks:[]},
   {v:"01514 2610 ACG 840692",l:"01514 2610 ACG 840692",taskReq:false,tasks:[]},
   {v:"01524 2612 ASHP 840699",l:"01524 2612 ASHP 840699",taskReq:false,tasks:[]},
   {v:"01534 2607 IAMFES 843627",l:"01534 2607 IAMFES 843627",taskReq:false,tasks:[]},
   {v:"01714 2512 ~ 839364",l:"01714 2512 ~ 839364",taskReq:false,tasks:[]},
   {v:"01714 2607 ~ 843843",l:"01714 2607 ~ 843843",taskReq:false,tasks:[]},
   {v:"01714 2608 ~ 842117",l:"01714 2608 ~ 842117",taskReq:false,tasks:[]},
   {v:"01714 2609 ~ 843390",l:"01714 2609 ~ 843390",taskReq:false,tasks:[]},
   {v:"01714 2609 TIAPC 840852",l:"01714 2609 TIAPC 840852",taskReq:false,tasks:[]},
   {v:"01794 2610 JADPRO 838772",l:"01794 2610 JADPRO 838772",taskReq:false,tasks:[]},
   {v:"01834 2610 IDSA2 839954",l:"01834 2610 IDSA2 839954",taskReq:false,tasks:[]},
   {v:"01834 2611 SNOAM 838987",l:"01834 2611 SNOAM 838987",taskReq:false,tasks:[]},
   {v:"02814 2610 ~ 842960",l:"02814 2610 ~ 842960",taskReq:false,tasks:[]}
  ],
  tc:["1822-EE DETAILING","EE 710 DETL GBMS"],
  func:["SubJob 001","SubJob 006"]
 },
 // Home labor = the overhead project most hours sit on in the extract. ponytail: UK/NL personas reuse the US values (no non-US extract).
 byPersona:{
  ava:{location:"US/SPR/NYC/Client Production Coordinator",project:"01904 0000 P 152822",task:"",tc:"1822-EE DETAILING",func:""},
  maya:{location:"US/SPR/GESKY/Spiro Project Manager",project:"01904 0000 P 152822",task:"",tc:"1822-EE DETAILING",func:""},
  avaEmea:{location:"NL/SPR/AMS/Client Production Coordinator",project:"01904 0000 P 152822",task:"",tc:"1822-EE DETAILING",func:""},
  mayaEmea:{location:"UK/SPR/LON/Spiro Project Manager",project:"01904 0000 P 152822",task:"",tc:"1822-EE DETAILING",func:""},
  oliver:{location:"UK/SPR/LON/Project Manager",project:"01904 0000 P 152822",task:"",tc:"1822-EE DETAILING",func:""}
 }
};
export const laborTaskName = (value: string | null | undefined) => String(value||"").replace(/^LC-TASK-\d+\s*·\s*/,"");

/* ---------- Real employee (Spiro UAT): Ava is UKG person 004015744 ---------- */
import { ORG, ORG_ENTRIES } from "./org.generated"
/* Real names live only in a git-ignored local file (data/org.names.local.json); the public build keeps generated names. */
const localNames = Object.values(import.meta.glob<Record<string, string>>("./org.names.local.json", { eager: true, import: "default" }))[0] || {}
ORG.forEach(p => { if (localNames[p.pn]) p.name = localNames[p.pn] })
/** Persona label from UKG: name · job · Hourly or Salaried (from the access profile), e.g. "Spiro Senior Detailer · Hourly" (Jorge 2026-11-30). */
const ukgLabel = (o: { name: string; job: string; profile: string }) => `${o.name} · ${o.job} · ${/Hourly$/.test(o.profile) ? "Hourly" : "Salaried"}`
/** Joseph Trent's own Odoo projects, with the Account Services line April picked for the salaried PM demo (M33): Bristol-Myers Squibb
 * Novartis Sponsorship 2027 and IEEE AVMA Convention 2026, plus Pfizer ASCO below. Projects under 100 h were dropped (Jorge 2026-11-26).
 * Real Odoo projects with Account Services lines for the DEC-066 tiers: Dendreon AACE 2026 red (100%+), Amazon Web Services NSN 2026 orange (91–99) (Jorge 2026-11-26). */
export const SALARY_PROJECTS = { nov: "922851153", avma: "922851157", aace: "911850503", nsn: "983850969" } as const
/** ponytail: sample [budget, used] hours (UAT lines are Units), both over 100 h with a multi-person team; replace with the Odoo estimate. */
export const JOSEPH_MORE: Record<string, [number, number]> = { [SALARY_PROJECTS.nov]: [180, 117], [SALARY_PROJECTS.avma]: [240, 204], [SALARY_PROJECTS.aace]: [160, 174], [SALARY_PROJECTS.nsn]: [120, 114] }
export const AVA_PN = "004015744"
// ponytail: demo assignment. UAT has no link from UKG labor project numbers (6 digits) to Odoo projects (9 digits) (C-01), so each
// UKG project on Ava's real timecards is mapped to a UAT Odoo project with order lines. Times and hours stay real.
// Swap for the Odoo assignment feed once it exists.
export const DEMO_ODOO_MAP: Record<string, string> = {}
/** Hourly demo project (M41, DEC-122): Pfizer ASCO, where detailers charge time (Mark, M41). [colleague hours per persona hour, share of budget used] → yellow. */
export const PFIZER = "971850578"
/** More Pfizer Odoo projects for Daniel (Jorge 2026-11-26): International Parking & Mobility 2026, EATS 2031, Arizona Auto Show 2032. */
const PFIZER_MORE = ["971850592", "922851162", "917850982"]
/** [colleague hours per persona hour, share of budget used]. Every Pfizer project is over 100 h with a multi-person team (Jorge 2026-11-26): ASCO yellow, IPMC orange, EATS and Arizona green. */
const DEMO_PICKS: Record<string, [number, number]> = { [PFIZER]: [8, 0.84], "971850592": [20, 0.95], "922851162": [12, 0.62], "917850982": [24, 0.48] }
/** Detailer tasks (M41: detailers are hourly and charge to Pfizer).
 * ponytail: demo-only. UAT Odoo has these lines on ASCO but not on the other Pfizer projects; replace with Odoo task assignments (C-01). */
const DETAILER_TASKS = ["Pull and Prep - with inspection", "Warehouse Services"]
/** Per-person task assignment, keyed "persona|project"; tasksFor() uses it before its sample subset. */
export const DEMO_TASKS: Record<string, string[]> = {}
{
  // Daniel works on Pfizer only (Jorge 2026-11-26): his main UKG detailing job maps to ASCO, his smaller Pfizer show jobs spread over the other Pfizer projects.
  const ukg = [...new Set(ORG_ENTRIES.filter(e => e.project && e.pn === AVA_PN).map(e => e.project))].sort()
  ukg.filter(u => u !== "152822").forEach((u, i) => { DEMO_ODOO_MAP[u] = PFIZER_MORE[i % PFIZER_MORE.length] })
  ukg.forEach(u => { DEMO_ODOO_MAP[u] ??= PFIZER })
  ORG_ENTRIES.forEach(e => {
    if (!e.project || e.pn !== AVA_PN) return
    e.project = DEMO_ODOO_MAP[e.project]
    e.sub = "" // UKG SubJobs have no Odoo equivalent; the seed picks one of the person's Odoo tasks.
  })
}
const avaOrg = ORG.find(p => p.pn === AVA_PN)

const avaCodes = [...new Set(ORG_ENTRIES.filter(e => e.pn === AVA_PN && e.project).map(e => e.project))]
if (avaOrg) Object.assign(PERSONAS.ava, {
  pn: AVA_PN, name: avaOrg.name, short: avaOrg.name.split(" ")[0], initials: avaOrg.name.split(" ").map(w => w[0]).join(""),
  label: ukgLabel(avaOrg), role: avaOrg.job, projects: avaCodes,
})

/* ---------- Real salaried employee (Spiro UAT): Maya is UKG person 000133622 (Joseph Trent, Spiro Project Manager), projects from Odoo ---------- */
import { ODOO_CATALOG, type OdooCatalogProject } from "./org.generated"
export const MAYA_PN = "000133622"
/** Full Odoo catalog (all "Put to Work" projects synced to UAT), searchable with its Odoo details. */
export const ODOO_DETAILS: Record<string, OdooCatalogProject> = Object.fromEntries(ODOO_CATALOG.map(o => [o.code, o]))
ODOO_CATALOG.forEach(o => {
  // Odoo note and section lines have no product: they are comments, not work, so they never become tasks (Jorge 2026-11-26).
  o.lines = o.lines.filter(l => l[2])
  PROJECTS[o.code] ??= { name: o.event, client: `Odoo · ${o.type || "project"}${o.division ? ` · ${o.division}` : ""}`, show: o.start ? `${o.start} – ${o.end}` : "—",
    umbrella: "", tasks: [...new Set(o.lines.map(l => l[3]).filter(Boolean))], taskReq: true, approver: "oliver", est: 0, used: 0, active: true, stage: o.stage }
})
const mayaOrg = ORG.find(p => p.pn === MAYA_PN)
if (mayaOrg) Object.assign(PERSONAS.maya, {
  pn: MAYA_PN, name: mayaOrg.name, short: mayaOrg.name.split(" ")[0], initials: mayaOrg.name.split(" ").map(w => w[0]).join(""),
  label: ukgLabel(mayaOrg), role: mayaOrg.job, country: "US", projects: [PFIZER, ...Object.values(SALARY_PROJECTS)],
})
const oliverOrg = ORG.find(p => p.pn === PERSONAS.oliver.pn)
if (oliverOrg) Object.assign(PERSONAS.oliver, {
  name: oliverOrg.name, short: oliverOrg.name.split(" ")[0], initials: oliverOrg.name.split(" ").map(w => w[0]).join(""),
  label: ukgLabel(oliverOrg), role: oliverOrg.job, country: "US",
})
APPROVERS.oliver = PERSONAS.oliver.name

// Demo-assigned Odoo projects are "Put to Work" in UAT; set to Forecast so hours are allowed (DEC-046).
;avaCodes.forEach(c => {
  const p = PROJECTS[c]
  if (!p) return
  p.stage = "Forecast"
  p.tasks = [...new Set([...p.tasks, ...DETAILER_TASKS])]
  DEMO_TASKS[`ava|${c}`] = DETAILER_TASKS
})
// Joseph Trent (PM) on Pfizer ASCO too, with the Account Services line like his other projects (M33).
DEMO_TASKS[`maya|${PFIZER}`] = ["Account Services"]
Object.entries(JOSEPH_MORE).forEach(([c, [est, used]]) => {
  if (!PROJECTS[c]) return
  Object.assign(PROJECTS[c], { est, used, stage: "Forecast" }) // Forecast so hours are allowed (DEC-046)
  DEMO_TASKS[`maya|${c}`] = ["Account Services"]
})
// ponytail: sample budget. UAT Odoo order lines are in Units, not hours, so there is no hour estimate to read. The persona's
// actual hours are real UKG; colleagues' hours and the budget are sample ([colleague hours per persona hour, share of budget used]).
// Replace with the Odoo hour estimate once Spiro has one.
const BUDGET_SAMPLE: [number, number][] = [[1.6, 0.62], [2.2, 0.84], [1.2, 0.95], [2.8, 0.48]]
;avaCodes.map(c => [c, AVA_PN]).forEach(([c, pn], i) => {
  const p = PROJECTS[c]
  if (!p || p.ukgHours != null) return
  const [more, share] = DEMO_PICKS[c] ?? BUDGET_SAMPLE[i % BUDGET_SAMPLE.length]
  p.ukgHours = Math.round(ORG_ENTRIES.filter(e => e.project === c && e.pn === pn).reduce((a, e) => a + e.hours, 0) * 2) / 2
  p.used = Math.round(p.ukgHours * (1 + more))
  p.est = Math.max(1, Math.round(p.used / share))
})
/** EMEA copies of Daniel (hourly) and Joseph (salaried) (Jorge 2026-11-30): same projects and screens, UK and NL leave balances.
 * No UKG person number, so no US timecard history and no duplicate in the manager's team list. */
// Daniel's copy is in the Netherlands (balances in hours), Joseph's in the UK (balances in days) (DEC-058); labels show no Hourly/Salaried (Jorge 2026-11-30).
for (const [id, base, country, unit] of [["avaEmea", "ava", "NL", "hours"], ["mayaEmea", "maya", "UK", "days"]] as const) {
  const b = PERSONAS[base]
  PERSONAS[id] = { ...b, name: `${b.name} (EMEA)`, pn: undefined, country, label: `${b.name} · ${country} · EMEA, ${unit}`, projects: [...b.projects] }
  Object.keys(DEMO_TASKS).filter(k => k.startsWith(`${base}|`)).forEach(k => { DEMO_TASKS[k.replace(base, id)] = DEMO_TASKS[k] })
}
/** EMEA employees see their leave balances only: no Time Off requests and no Who's away (Jorge 2026-11-30). */
export const balancesOnly = (p: PersonaId) => PERSONAS[p].type !== "approver" && PERSONAS[p].country !== "US"
const ymdOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
const now = new Date(), monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7))
// ponytail: demo stage change. Ava's project with real hours on Monday and Tuesday of the week the seed replays into this
// week moved from Forecast to Put to Work this Tuesday, so Monday stays open and Tuesday's hours show as flagged.
// Real dates come from Odoo crm.lead date_last_stage_update once integrated.
{
  const mon = (day: string) => { const d = new Date(day + "T00:00:00"); return [ymdOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7))), (d.getDay() + 6) % 7] as const }
  const spans = ORG_ENTRIES.filter(e => e.pn === AVA_PN && e.project)
  const replayed = [...new Set(spans.map(e => mon(e.day)[0]))].sort().slice(-2)[0]
  const days = (c: string) => new Set(spans.filter(e => e.project === c && mon(e.day)[0] === replayed).map(e => mon(e.day)[1]))
  const shared = (c: string) => c === PFIZER // Joseph Trent works on ASCO too, so it stays open.
  const pick = avaCodes.filter(c => !shared(c)).find(c => days(c).has(0) && days(c).has(1)) || avaCodes.filter(c => !shared(c)).find(c => days(c).has(1)) || avaCodes.find(c => !shared(c))
  // With a single project, closing it would lock Daniel out for the week.
  if (avaCodes.length > 1 && pick && PROJECTS[pick]) Object.assign(PROJECTS[pick], {
    stage: "Put to Work", closedFrom: ymdOf(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 1)),
  })
}
const weekStart = ymdOf(monday)

/** Admin setting (A-100): Odoo CRM stages that accept hours. DEC-046: Forecast only. */
export const ELIGIBLE_STAGES = ["Forecast"]
// Sample projects without an Odoo stage: open ones are Forecast, finished ones are Closed.
Object.values(PROJECTS).forEach(p => {
  if (p.nonBill) return
  p.stage ??= p.active ? "Forecast" : "Closed"
  // A project that left an eligible stage this week stays listed (its earlier days are still open); from next week on it is hidden.
  p.active = ELIGIBLE_STAGES.includes(p.stage) || (!!p.closedFrom && p.closedFrom > weekStart)
})
