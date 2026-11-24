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
export type PersonaId = "ava" | "maya" | "emma" | "sanne" | "oliver";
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
 emma:{name:"Emma Clarke",short:"Emma",initials:"EC",label:"Emma Clarke · UK · Salaried (EMEA, days)",role:"Account Director",country:"UK",type:"salary",lang:"en",projects:["PRJ-5310","PRJ-5266","PRJ-5400"],sched:null,views:["home","grid"],land:"grid",ot:false},
 sanne:{name:"Sanne de Vries",short:"Sanne",initials:"SV",label:"Sanne de Vries · NL · Salaried (EMEA, hours)",role:"Account Manager",country:"NL",type:"salary",lang:"nl",projects:["PRJ-5266","PRJ-5412"],sched:null,views:["home","grid"],land:"grid",ot:false},
 oliver:{name:"Oliver Grant",short:"Oliver",initials:"OG",label:"Oliver Grant · Manager",role:"Manager",country:"UK",type:"approver",lang:"en",projects:[],pn:"000095036",sched:null,views:["home","team","approvals","timecard"],land:"home",ot:false}
};
export const REASONS = ["Forgot to punch","Wrong time recorded","Wrong project","Device or network issue","Approved by manager"];

/* ---------- UKG Pro WFM labor-category defaults (simulated) ---------- */
export const PAYCODES = ["Hours Worked"];
export const LABOR: { opts: { proj: LaborProject[]; tc: string[]; func: string[] }; byPersona: Record<string, LaborDefaults> } = {
 opts:{
  // Simulated UKG labor-category values. These are separate from the Odoo project/task lists below.
  proj:[
   {v:"LC-PROJ-01",l:"Client Services",taskReq:true,tasks:["LC-TASK-01 · Planning","LC-TASK-02 · Delivery"]},
   {v:"LC-PROJ-02",l:"Operations",taskReq:true,tasks:["LC-TASK-03 · Production","LC-TASK-04 · Quality Review"]},
   {v:"LC-PROJ-03",l:"Shared Services",taskReq:false,tasks:["LC-TASK-05 · Administration"]}
  ],
  tc:["Hourly - Standard","Hourly - Overtime eligible","Salaried - Exempt"],
  func:["Production Coordinator","Senior Creative Director","Warehouse Production Specialist","Project Manager"]
 },
 byPersona:{
  ava:{location:"US/SPR/NYC/Client Production Coordinator",project:"LC-PROJ-01",task:"LC-TASK-01 · Planning",tc:"Hourly - Standard",func:"Production Coordinator"},
  maya:{location:"US/SPR/GESKY/Spiro Project Manager",project:"LC-PROJ-03",task:"LC-TASK-05 · Administration",tc:"Salaried - Exempt",func:"Spiro Project Manager"},
  emma:{location:"UK/SPR/LON/Account Director",project:"LC-PROJ-03",task:"LC-TASK-05 · Administration",tc:"Salaried - Exempt",func:"Project Manager"},
  sanne:{location:"NL/SPR/AMS/Account Manager",project:"LC-PROJ-03",task:"LC-TASK-05 · Administration",tc:"Salaried - Exempt",func:"Project Manager"},
  oliver:{location:"UK/SPR/LON/Project Manager",project:"LC-PROJ-03",task:"LC-TASK-05 · Administration",tc:"Salaried - Exempt",func:"Project Manager"}
 }
};
export const laborTaskName = (value: string | null | undefined) => String(value||"").replace(/^LC-TASK-\d+\s*·\s*/,"");

/* ---------- Real employee (Spiro UAT): Ava is UKG person 004015744 ---------- */
import { ORG, ORG_ENTRIES } from "./org.generated"
/* Real names live only in a git-ignored local file (data/org.names.local.json); the public build keeps generated names. */
const localNames = Object.values(import.meta.glob<Record<string, string>>("./org.names.local.json", { eager: true, import: "default" }))[0] || {}
ORG.forEach(p => { if (localNames[p.pn]) p.name = localNames[p.pn] })
/** Persona label from UKG: name · job · employee type (access profile without the company prefix), e.g. "Spiro Senior Detailer · Non-Union Hourly". */
const ukgLabel = (o: { name: string; job: string; profile: string }) => `${o.name} · ${o.job} · ${o.profile.replace(/^(GES|Spiro|NA) (Employee )?/, "")}`
/** Joseph Trent's four Odoo projects, each with the Account Services line April picked for the salaried PM demo (M33). */
export const SALARY_PROJECTS = { cpc: "952851060", pri: "971850150", etl: "994850870", imts: "971851014" } as const
export const AVA_PN = "004015744"
// ponytail: demo assignment. UAT has no link from UKG labor project numbers (6 digits) to Odoo projects (9 digits) (C-01), so each
// UKG project on Ava's real timecards is mapped to a UAT Odoo project with order lines. Times and hours stay real.
// Swap for the Odoo assignment feed once it exists.
export const DEMO_ODOO_MAP: Record<string, string> = {}
{
  const pool = ODOO_CATALOG.filter(o => o.lines.length && !ODOO_PROJECTS.some(m => m.code === o.code)).map(o => o.code)
  ORG_ENTRIES.forEach(e => {
    if (!e.project || e.pn !== AVA_PN) return
    e.project = DEMO_ODOO_MAP[e.project] ??= pool[Object.keys(DEMO_ODOO_MAP).length % pool.length]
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
import { ODOO_CATALOG, ODOO_PROJECTS, type OdooCatalogProject } from "./org.generated"
export const MAYA_PN = "000133622"
/** Full Odoo catalog (all "Put to Work" projects synced to UAT), searchable with its Odoo details. */
export const ODOO_DETAILS: Record<string, OdooCatalogProject> = Object.fromEntries(ODOO_CATALOG.map(o => [o.code, o]))
ODOO_CATALOG.forEach(o => {
  PROJECTS[o.code] ??= { name: o.event, client: `Odoo · ${o.type || "project"}${o.division ? ` · ${o.division}` : ""}`, show: o.start ? `${o.start} – ${o.end}` : "—",
    umbrella: "", tasks: [...new Set(o.lines.map(l => l[3]).filter(Boolean))], taskReq: true, approver: "oliver", est: 0, used: 0, active: true, stage: o.stage }
})
// ponytail: sample budget and used hours (UAT Odoo lines are in Units, not hours); replace with the Odoo estimate and UKG actuals once integrated.
// Two in progress, one completed mid-week (below), and IMTS newly assigned: not on his timecard yet, he adds it from the project search. Stage Forecast so hours are allowed (DEC-046).
const SALARY_SAMPLE: Record<string, [number, number]> = { [SALARY_PROJECTS.cpc]: [120, 64], [SALARY_PROJECTS.pri]: [80, 18], [SALARY_PROJECTS.etl]: [60, 57], [SALARY_PROJECTS.imts]: [40, 0] }
Object.entries(SALARY_SAMPLE).forEach(([c, [est, used]]) => {
  const p = PROJECTS[c]
  if (!p) return
  const mine = ["Account Services", "Design and Development"].filter(x => p.tasks.includes(x))
  Object.assign(p, { tasks: mine, est, used, stage: "Forecast" })
})
const mayaOrg = ORG.find(p => p.pn === MAYA_PN)
if (mayaOrg) Object.assign(PERSONAS.maya, {
  pn: MAYA_PN, name: mayaOrg.name, short: mayaOrg.name.split(" ")[0], initials: mayaOrg.name.split(" ").map(w => w[0]).join(""),
  label: ukgLabel(mayaOrg), role: mayaOrg.job, country: "US", projects: Object.values(SALARY_PROJECTS),
})
const oliverOrg = ORG.find(p => p.pn === PERSONAS.oliver.pn)
if (oliverOrg) Object.assign(PERSONAS.oliver, {
  name: oliverOrg.name, short: oliverOrg.name.split(" ")[0], initials: oliverOrg.name.split(" ").map(w => w[0]).join(""),
  label: ukgLabel(oliverOrg), role: oliverOrg.job, country: "US",
})
APPROVERS.oliver = PERSONAS.oliver.name

// Demo-assigned Odoo projects are "Put to Work" in UAT; set to Forecast so hours are allowed (DEC-046).
;avaCodes.forEach(c => { if (PROJECTS[c]) PROJECTS[c].stage = "Forecast" })
// ponytail: sample budget. UAT Odoo order lines are in Units, not hours, so there is no hour estimate to read. The persona's
// actual hours are real UKG; colleagues' hours and the budget are sample ([colleague hours per persona hour, share of budget used]).
// Replace with the Odoo hour estimate once Spiro has one.
const BUDGET_SAMPLE: [number, number][] = [[1.6, 0.62], [2.2, 0.84], [1.2, 0.95], [2.8, 0.48]]
;avaCodes.map(c => [c, AVA_PN]).forEach(([c, pn], i) => {
  const p = PROJECTS[c]
  if (!p || p.ukgHours != null) return
  const [more, share] = BUDGET_SAMPLE[i % BUDGET_SAMPLE.length]
  p.ukgHours = Math.round(ORG_ENTRIES.filter(e => e.project === c && e.pn === pn).reduce((a, e) => a + e.hours, 0) * 2) / 2
  p.used = Math.round(p.ukgHours * (1 + more))
  p.est = Math.max(1, Math.round(p.used / share))
})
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
  const pick = avaCodes.find(c => days(c).has(0) && days(c).has(1)) || avaCodes.find(c => days(c).has(1)) || avaCodes[0]
  if (pick && PROJECTS[pick]) Object.assign(PROJECTS[pick], {
    stage: "Put to Work", closedFrom: ymdOf(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 1)),
  })
}
// Event Tech Live wrapped up mid-week: Odoo moved it to Job Completed on Wednesday, so Monday and Tuesday stay open (DEC-048/088).
Object.assign(PROJECTS[SALARY_PROJECTS.etl], { stage: "Job Completed", closedFrom: ymdOf(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 2)) })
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
