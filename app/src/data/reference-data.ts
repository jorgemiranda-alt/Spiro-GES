/* ---------- Reference data (simulated Odoo + UKG) ---------- */
export interface Project {
  name: string; client: string; show: string; umbrella: string; tasks: string[]; taskReq: boolean;
  approver: string; est: number; used: number; active: boolean; nonBill?: boolean; startIn?: number;
  /** Odoo CRM stage. Hours are allowed only in ELIGIBLE_STAGES (DEC-046); `active` is derived from it. */
  stage?: string;
}
export type PersonaId = "ava" | "lukas" | "zofia" | "maya" | "oliver";
export type ViewId = "home" | "punch" | "timecard" | "grid" | "kiosk" | "journeys" | "timeoff" | "projects" | "approvals" | "team";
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
 lukas:{name:"Lukas Weber",short:"Lukas",initials:"LW",label:"Lukas Weber · DE · Warehouse (kiosk)",role:"Warehouse Production Specialist",country:"DE",type:"hourly",lang:"de",projects:["BER-1102","MUC-2077","MUC-1999"],badge:"40-2231",sched:{start:"07:00",end:"15:30",brk:30,days:[1,2,3,4,5]},views:["home","kiosk","timecard"],land:"kiosk",ot:false},
 zofia:{name:"Zofia Kowalska",short:"Zofia",initials:"ZK",label:"Zofia Kowalska · PL · Hourly (grid)",role:"Production Coordinator",country:"PL",type:"hourly",lang:"pl",projects:["PL-8804","PL-8810","PL-8650","PL-8920","PL-8933"],sched:{start:"08:00",end:"16:00",brk:30,days:[1,2,3,4,5]},views:["home","grid"],land:"grid",ot:false},
 maya:{name:"Maya Chen",short:"Maya",initials:"MC",label:"Maya Chen · UK · Salaried",role:"Senior Creative Director",country:"UK",type:"salary",lang:"en",projects:["PRJ-5310","PRJ-5266","PRJ-5400","PRJ-5412"],sched:null,views:["home","grid"],land:"grid",ot:false},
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
  lukas:{location:"DE/SPR/BER/Warehouse Production Specialist",project:"LC-PROJ-02",task:"LC-TASK-03 · Production",tc:"Hourly - Standard",func:"Warehouse Production Specialist"},
  zofia:{location:"PL/SPR/WAW/Production Coordinator",project:"LC-PROJ-01",task:"LC-TASK-02 · Delivery",tc:"Hourly - Standard",func:"Production Coordinator"},
  maya:{location:"UK/SPR/LON/Senior Creative Director",project:"LC-PROJ-03",task:"LC-TASK-05 · Administration",tc:"Salaried - Exempt",func:"Senior Creative Director"},
  oliver:{location:"UK/SPR/LON/Project Manager",project:"LC-PROJ-03",task:"LC-TASK-05 · Administration",tc:"Salaried - Exempt",func:"Project Manager"}
 }
};
export const laborTaskName = (value: string | null | undefined) => String(value||"").replace(/^LC-TASK-\d+\s*·\s*/,"");

/* ---------- Real employee (Spiro UAT): Ava is UKG person 004015744 ---------- */
import { ORG, ORG_ENTRIES } from "./org.generated"
/* Real names live only in a git-ignored local file (data/org.names.local.json); the public build keeps generated names. */
const localNames = Object.values(import.meta.glob<Record<string, string>>("./org.names.local.json", { eager: true, import: "default" }))[0] || {}
ORG.forEach(p => { if (localNames[p.pn]) p.name = localNames[p.pn] })
export const AVA_PN = "004015744"
const avaOrg = ORG.find(p => p.pn === AVA_PN)

const avaCodes = [...new Set(ORG_ENTRIES.filter(e => e.pn === AVA_PN && e.project).map(e => e.project))]
avaCodes.forEach(code => {
  const subs = [...new Set(ORG_ENTRIES.filter(e => e.project === code && e.sub).map(e => e.sub))]
  PROJECTS[code] = { name: `Project ${code}`, client: "UKG labor project", show: "—", umbrella: "", tasks: subs.length ? subs : ["SubJob 001"], taskReq: false, approver: "oliver", est: 0, used: 0, active: true }
})
if (avaOrg) Object.assign(PERSONAS.ava, {
  pn: AVA_PN, name: avaOrg.name, short: avaOrg.name.split(" ")[0], initials: avaOrg.name.split(" ").map(w => w[0]).join(""),
  label: `${avaOrg.name} · US · Hourly (punch)`, role: avaOrg.job, projects: avaCodes,
})

/* ---------- Real salaried employee (Spiro UAT): Maya is UKG person 004017719, projects from Odoo ---------- */
import { ODOO_CATALOG, ODOO_PROJECTS, type OdooCatalogProject } from "./org.generated"
export const MAYA_PN = "004017719"
// ponytail: sample estimate/actual hours (UAT has no estimates and no salaried UKG time for Emily); replace with the real Odoo estimate and UKG actuals once integrated.
const ODOO_SAMPLE: [number, number][] = [[120, 64], [200, 188], [80, 12], [160, 172]]
ODOO_PROJECTS.forEach((o, i) => {
  const [est, used] = ODOO_SAMPLE[i % ODOO_SAMPLE.length]
  PROJECTS[o.code] = { name: o.event, client: "Odoo project", show: `${o.start} – ${o.end}`, umbrella: "", tasks: o.tasks, taskReq: true, approver: "oliver", est, used, active: true,
    // ponytail: demo stage. These are "Put to Work" in UAT; set to Forecast so the salaried flow has projects open for hours (DEC-046).
    stage: "Forecast" }
})
/** Full Odoo catalog (all "Put to Work" projects synced to UAT), searchable with its Odoo details. */
export const ODOO_DETAILS: Record<string, OdooCatalogProject> = Object.fromEntries(ODOO_CATALOG.map(o => [o.code, o]))
ODOO_CATALOG.forEach(o => {
  PROJECTS[o.code] ??= { name: o.event, client: `Odoo · ${o.type || o.stage}${o.division ? ` · ${o.division}` : ""}`, show: o.start ? `${o.start} – ${o.end}` : "—",
    umbrella: "", tasks: [...new Set(o.lines.map(l => l[3]).filter(Boolean))], taskReq: true, approver: "oliver", est: 0, used: 0, active: true, stage: o.stage }
})
const mayaOrg = ORG.find(p => p.pn === MAYA_PN)
if (mayaOrg) Object.assign(PERSONAS.maya, {
  pn: MAYA_PN, name: mayaOrg.name, short: mayaOrg.name.split(" ")[0], initials: mayaOrg.name.split(" ").map(w => w[0]).join(""),
  label: `${mayaOrg.name} · US · Salaried`, role: mayaOrg.job, country: "US", projects: ODOO_PROJECTS.map(o => o.code),
})
const oliverOrg = ORG.find(p => p.pn === PERSONAS.oliver.pn)
if (oliverOrg) Object.assign(PERSONAS.oliver, {
  name: oliverOrg.name, short: oliverOrg.name.split(" ")[0], initials: oliverOrg.name.split(" ").map(w => w[0]).join(""),
  label: `${oliverOrg.name} · Manager`, role: oliverOrg.job, country: "US",
})
APPROVERS.oliver = PERSONAS.oliver.name

/* ---------- More real hourly employees (Spiro UAT, hyperfind "Spiro Non-Union") ----------
   Zofia is 000122569 (Spiro test employee, real timecard spans). Lukas is 000095084 (real time off; UAT has no timecard spans
   for him, so his kiosk projects stay sample). Both are US employees in UKG, so they use the US time-off subtypes. */
export const ZOFIA_PN = "000122569", LUKAS_PN = "000095084"
function realHourly(id: PersonaId, pn: string, kind: string) {
  const o = ORG.find(p => p.pn === pn)
  if (!o) return
  Object.assign(PERSONAS[id], {
    pn, name: o.name, short: o.name.split(" ")[0], initials: o.name.split(" ").map(w => w[0]).join(""),
    label: `${o.name} · US · Hourly (${kind})`, role: o.job, country: "US", lang: "en",
  })
  LABOR.byPersona[id].location = `US/SPR/${o.site}/${o.job}`
}
realHourly("lukas", LUKAS_PN, "kiosk")
realHourly("zofia", ZOFIA_PN, "grid")
const zofiaCodes = [...new Set(ORG_ENTRIES.filter(e => e.pn === ZOFIA_PN && e.project).map(e => e.project))]
zofiaCodes.forEach(code => {
  const subs = [...new Set(ORG_ENTRIES.filter(e => e.project === code && e.sub).map(e => e.sub))]
  PROJECTS[code] ||= { name: `Project ${code}`, client: "UKG labor project", show: "—", umbrella: "", tasks: subs.length ? subs : ["SubJob 001"], taskReq: false, approver: "oliver", est: 0, used: 0, active: true }
})
if (zofiaCodes.length) PERSONAS.zofia.projects = zofiaCodes

/** Admin setting (A-100): Odoo CRM stages that accept hours. DEC-046: Forecast only. */
export const ELIGIBLE_STAGES = ["Forecast"]
// Sample projects without an Odoo stage: open ones are Forecast, finished ones are Closed.
Object.values(PROJECTS).forEach(p => {
  if (p.nonBill) return
  p.stage ??= p.active ? "Forecast" : "Closed"
  p.active = ELIGIBLE_STAGES.includes(p.stage)
})
