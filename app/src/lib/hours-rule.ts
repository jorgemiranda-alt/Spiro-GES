/* DEC-070 deadline for hourly project hours. Dependency-free so tests can import it. */
/** ponytail: 3 business days mirrors time off (DEC-068); the project-hours period is not confirmed yet (A-161). */
export const HOURS_AUTO_DAYS = 3

/** When a submission made at `from` approves itself: HOURS_AUTO_DAYS business days later. */
export function autoDue(from = new Date()) {
  const d = new Date(from)
  for (let n = HOURS_AUTO_DAYS; n; ) { d.setDate(d.getDate() + 1); if (d.getDay() % 6) n-- }
  return d.toISOString()
}
