// ─── Risk Thresholds ─────────────────────────────────────────────────────────
export const THRESHOLDS = {
  ON_TRACK: 0.75,
  BEHIND: 0.60,
  AT_RISK: 0.35,
} as const

export type RiskStatus = 'On Track' | 'Behind' | 'At Risk' | 'Critical'

export function classifyRisk(rate: number): RiskStatus {
  if (rate >= THRESHOLDS.ON_TRACK) return 'On Track'
  if (rate >= THRESHOLDS.BEHIND) return 'Behind'
  if (rate >= THRESHOLDS.AT_RISK) return 'At Risk'
  return 'Critical'
}

export function riskColor(status: RiskStatus): string {
  switch (status) {
    case 'On Track': return '#22C55E'
    case 'Behind': return '#F59E0B'
    case 'At Risk': return '#F97316'
    case 'Critical': return '#EF4444'
  }
}

export function riskBg(status: RiskStatus): string {
  switch (status) {
    case 'On Track': return 'bg-green-100 text-green-800'
    case 'Behind': return 'bg-amber-100 text-amber-800'
    case 'At Risk': return 'bg-orange-100 text-orange-800'
    case 'Critical': return 'bg-red-100 text-red-800'
  }
}

// ─── Types ────────────────────────────────────────────────────────────────────
export interface SchoolRow {
  id: number
  reporting_month: string
  school_name: string
  school_code: string
  district: string
  block: string
  pbl_conducted: string
  evidence_submitted: string
  classes_conducted: string
  subjects: string
  total_enrollment: number
  total_attendance: number  // session counts (sci + math) — NOT simple headcount
  attendance_rate: number   // pre-computed per-school rate (already correct, ≤ 1.0)
  risk_status: string
  enroll_class6: number
  enroll_class7: number
  enroll_class8: number
}

export interface DashboardMetrics {
  totalSchools: number
  participatingSchools: number
  participationRate: number
  evidenceSchools: number
  evidenceRate: number
  totalEnrollment: number
  // Attendance: weighted average of per-school rates (avoids >100% bug)
  attendanceRate: number
  // Breakdown of what drives attendance
  attendanceBreakdown: {
    onTrackSchools: number      // schools with rate >= 75%
    belowThresholdSchools: number
    avgOnTrack: number          // avg rate among on-track schools
    avgBelowThreshold: number   // avg rate among struggling schools
  }
  riskBreakdown: Record<RiskStatus, number>
}

// ─── Core Metrics (FIXED attendance aggregation) ──────────────────────────────
// attendance_rate = WEIGHTED AVERAGE of per-school rates
// weighted by enrollment so larger schools count more
// This avoids the >100% bug caused by summing session-counts against headcounts
export function computeMetrics(rows: SchoolRow[]): DashboardMetrics {
  const totalSchools = rows.length
  if (totalSchools === 0) {
    return {
      totalSchools: 0, participatingSchools: 0, participationRate: 0,
      evidenceSchools: 0, evidenceRate: 0, totalEnrollment: 0,
      attendanceRate: 0,
      attendanceBreakdown: { onTrackSchools: 0, belowThresholdSchools: 0, avgOnTrack: 0, avgBelowThreshold: 0 },
      riskBreakdown: { 'On Track': 0, 'Behind': 0, 'At Risk': 0, 'Critical': 0 },
    }
  }

  const participatingSchools = rows.filter(r => r.pbl_conducted === 'Yes').length
  const evidenceSchools = rows.filter(r => r.evidence_submitted === 'Yes').length
  const totalEnrollment = rows.reduce((s, r) => s + (r.total_enrollment || 0), 0)

  // FIXED: weighted average of per-school attendance_rate (each rate is already ≤ 1.0)
  // weight = school's enrollment share so bigger schools influence the aggregate more
  const attendanceRate = totalEnrollment > 0
    ? rows.reduce((s, r) => s + (r.attendance_rate * (r.total_enrollment || 0)), 0) / totalEnrollment
    : 0

  // Attendance breakdown — what's dragging or lifting the average
  const onTrackSchools = rows.filter(r => r.attendance_rate >= THRESHOLDS.ON_TRACK)
  const belowSchools = rows.filter(r => r.attendance_rate < THRESHOLDS.ON_TRACK)
  const avgOnTrack = onTrackSchools.length > 0
    ? onTrackSchools.reduce((s, r) => s + r.attendance_rate, 0) / onTrackSchools.length : 0
  const avgBelowThreshold = belowSchools.length > 0
    ? belowSchools.reduce((s, r) => s + r.attendance_rate, 0) / belowSchools.length : 0

  const riskBreakdown: Record<RiskStatus, number> = {
    'On Track': 0, 'Behind': 0, 'At Risk': 0, 'Critical': 0,
  }
  rows.forEach(r => { riskBreakdown[classifyRisk(r.attendance_rate)]++ })

  return {
    totalSchools,
    participatingSchools,
    participationRate: participatingSchools / totalSchools,
    evidenceSchools,
    evidenceRate: evidenceSchools / totalSchools,
    totalEnrollment,
    attendanceRate,
    attendanceBreakdown: {
      onTrackSchools: onTrackSchools.length,
      belowThresholdSchools: belowSchools.length,
      avgOnTrack,
      avgBelowThreshold,
    },
    riskBreakdown,
  }
}

// ─── District & Block Performance ─────────────────────────────────────────────
export interface GeoPerformance {
  name: string
  totalSchools: number
  participatingSchools: number
  participationRate: number
  evidenceRate: number
  attendanceRate: number  // weighted average attendance rate (≤ 1.0)
  avgAttendanceRate: number
  riskStatus: RiskStatus
  // Contribution breakdown
  participationContrib: string   // e.g. "5 of 6 schools"
  evidenceContrib: string        // e.g. "4 of 6 schools"
  attendanceContrib: string      // e.g. "avg 71.2% across 6 schools"
}

export function computeDistrictPerformance(rows: SchoolRow[]): GeoPerformance[] {
  const districts = Array.from(new Set(rows.map(r => r.district)))
  return districts.map(district => {
    const dr = rows.filter(r => r.district === district)
    const metrics = computeMetrics(dr)
    // weighted avg attendance for this district
    const totalEnroll = dr.reduce((s, r) => s + (r.total_enrollment || 0), 0)
    const weightedAtt = totalEnroll > 0
      ? dr.reduce((s, r) => s + r.attendance_rate * (r.total_enrollment || 0), 0) / totalEnroll
      : 0
    return {
      name: district,
      totalSchools: metrics.totalSchools,
      participatingSchools: metrics.participatingSchools,
      participationRate: metrics.participationRate,
      evidenceRate: metrics.evidenceRate,
      attendanceRate: weightedAtt,
      avgAttendanceRate: weightedAtt,
      riskStatus: classifyRisk(metrics.participationRate),
      participationContrib: `${metrics.participatingSchools} of ${metrics.totalSchools} schools`,
      evidenceContrib: `${metrics.evidenceSchools} of ${metrics.totalSchools} schools`,
      attendanceContrib: `avg ${(weightedAtt * 100).toFixed(1)}% across ${metrics.totalSchools} schools`,
    }
  }).sort((a, b) => b.avgAttendanceRate - a.avgAttendanceRate)
}

export function computeBlockPerformance(rows: SchoolRow[]): GeoPerformance[] {
  const blocks = Array.from(new Set(rows.map(r => r.block)))
  return blocks.map(block => {
    const br = rows.filter(r => r.block === block)
    const metrics = computeMetrics(br)
    const totalEnroll = br.reduce((s, r) => s + (r.total_enrollment || 0), 0)
    const weightedAtt = totalEnroll > 0
      ? br.reduce((s, r) => s + r.attendance_rate * (r.total_enrollment || 0), 0) / totalEnroll
      : 0
    return {
      name: block,
      totalSchools: metrics.totalSchools,
      participatingSchools: metrics.participatingSchools,
      participationRate: metrics.participationRate,
      evidenceRate: metrics.evidenceRate,
      attendanceRate: weightedAtt,
      avgAttendanceRate: weightedAtt,
      riskStatus: classifyRisk(metrics.participationRate),
      participationContrib: `${metrics.participatingSchools} of ${metrics.totalSchools} schools`,
      evidenceContrib: `${metrics.evidenceSchools} of ${metrics.totalSchools} schools`,
      attendanceContrib: `avg ${(weightedAtt * 100).toFixed(1)}% across ${metrics.totalSchools} schools`,
    }
  }).sort((a, b) => b.avgAttendanceRate - a.avgAttendanceRate)
}

// ─── Month-over-Month ─────────────────────────────────────────────────────────
export interface MonthOverMonth {
  metric: string
  current: number
  previous: number
  delta: number
  direction: 'up' | 'down' | 'flat'
}

export function computeMoM(currentRows: SchoolRow[], previousRows: SchoolRow[]): MonthOverMonth[] {
  const curr = computeMetrics(currentRows)
  const prev = computeMetrics(previousRows)
  const make = (metric: string, c: number, p: number): MonthOverMonth => ({
    metric, current: c, previous: p, delta: c - p,
    direction: c > p ? 'up' : c < p ? 'down' : 'flat',
  })
  return [
    make('Participation Rate', curr.participationRate, prev.participationRate),
    make('Evidence Rate', curr.evidenceRate, prev.evidenceRate),
    make('Attendance Rate', curr.attendanceRate, prev.attendanceRate),
  ]
}

// ─── Multi-month trend (for "All" months view) ────────────────────────────────
export interface MonthTrend {
  month: string
  participationRate: number
  evidenceRate: number
  attendanceRate: number
  totalSchools: number
  participatingSchools: number
}

export function computeMonthTrends(rows: SchoolRow[]): MonthTrend[] {
  const months = Array.from(new Set(rows.map(r => r.reporting_month))).sort()
  return months.map(month => {
    const mr = rows.filter(r => r.reporting_month === month)
    const metrics = computeMetrics(mr)
    return {
      month,
      participationRate: metrics.participationRate,
      evidenceRate: metrics.evidenceRate,
      attendanceRate: metrics.attendanceRate,
      totalSchools: metrics.totalSchools,
      participatingSchools: metrics.participatingSchools,
    }
  })
}

// ─── Review Summary Builder ───────────────────────────────────────────────────
export function buildReviewSummary(
  month: string,
  metrics: DashboardMetrics,
  districtPerf: GeoPerformance[],
  mom: MonthOverMonth[],
): string {
  const pct = (n: number) => `${(n * 100).toFixed(1)}%`
  const topDistricts = districtPerf.slice(0, 2).map(d => d.name).join(', ')
  const lowDistricts = [...districtPerf].reverse().slice(0, 2).map(d => d.name).join(', ')
  const participationMom = mom.find(m => m.metric === 'Participation Rate')
  const evidenceMom = mom.find(m => m.metric === 'Evidence Rate')
  const momNote = participationMom
    ? `Participation ${participationMom.direction === 'up' ? 'improved' : 'declined'} by ${pct(Math.abs(participationMom.delta))} from the previous month.`
    : ''

  return `
## Program Review Summary — ${month}

**Overall Status:** ${classifyRisk(metrics.participationRate)}

### Key Metrics
- Total Schools: ${metrics.totalSchools}
- Participating Schools: ${metrics.participatingSchools} (${pct(metrics.participationRate)})
  → ${metrics.totalSchools - metrics.participatingSchools} schools did not conduct PBL this month
- Evidence Submitted: ${metrics.evidenceSchools} schools (${pct(metrics.evidenceRate)})
  → ${metrics.participatingSchools - metrics.evidenceSchools} schools participated but did not submit evidence
- Attendance Rate: ${pct(metrics.attendanceRate)} (weighted avg across all schools)
  → ${metrics.attendanceBreakdown.onTrackSchools} schools on track (avg ${pct(metrics.attendanceBreakdown.avgOnTrack)})
  → ${metrics.attendanceBreakdown.belowThresholdSchools} schools below threshold (avg ${pct(metrics.attendanceBreakdown.avgBelowThreshold)})

### Month-over-Month
${momNote}
${evidenceMom ? `Evidence submission ${evidenceMom.direction === 'up' ? 'improved' : 'declined'} by ${pct(Math.abs(evidenceMom.delta))}.` : ''}

### Geographic Highlights
- **High Performing:** ${topDistricts}
- **Needs Follow-up:** ${lowDistricts}

### Risk Distribution
- On Track: ${metrics.riskBreakdown['On Track']} schools
- Behind: ${metrics.riskBreakdown['Behind']} schools
- At Risk: ${metrics.riskBreakdown['At Risk']} schools
- Critical: ${metrics.riskBreakdown['Critical']} schools

### Discussion Points
1. What is causing low evidence submission in ${lowDistricts}?
2. How can we replicate success from ${topDistricts}?
3. ${metrics.riskBreakdown['Critical'] > 0 ? `${metrics.riskBreakdown['Critical']} schools are Critical — what intervention is needed?` : 'No Critical schools this month — maintain momentum.'}
  `.trim()
}
