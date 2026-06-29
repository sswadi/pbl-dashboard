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

// ─── Metrics Calculation ──────────────────────────────────────────────────────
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
  total_attendance: number
  attendance_rate: number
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
  totalAttendance: number
  attendanceRate: number
  riskBreakdown: Record<RiskStatus, number>
}

export function computeMetrics(rows: SchoolRow[]): DashboardMetrics {
  const totalSchools = rows.length
  const participatingSchools = rows.filter(r => r.pbl_conducted === 'Yes').length
  const evidenceSchools = rows.filter(r => r.evidence_submitted === 'Yes').length
  const totalEnrollment = rows.reduce((s, r) => s + (r.total_enrollment || 0), 0)
  const totalAttendance = rows.reduce((s, r) => s + (r.total_attendance || 0), 0)

  const riskBreakdown: Record<RiskStatus, number> = {
    'On Track': 0, 'Behind': 0, 'At Risk': 0, 'Critical': 0,
  }
  rows.forEach(r => {
    const status = classifyRisk(r.attendance_rate)
    riskBreakdown[status]++
  })

  return {
    totalSchools,
    participatingSchools,
    participationRate: totalSchools > 0 ? participatingSchools / totalSchools : 0,
    evidenceSchools,
    evidenceRate: totalSchools > 0 ? evidenceSchools / totalSchools : 0,
    totalEnrollment,
    totalAttendance,
    attendanceRate: totalEnrollment > 0 ? totalAttendance / totalEnrollment : 0,
    riskBreakdown,
  }
}

export interface GeoPerformance {
  name: string
  totalSchools: number
  participatingSchools: number
  participationRate: number
  evidenceRate: number
  attendanceRate: number
  riskStatus: RiskStatus
  avgAttendanceRate: number
}

export function computeDistrictPerformance(rows: SchoolRow[]): GeoPerformance[] {
  const districts = Array.from(new Set(rows.map(r => r.district)))
  return districts.map(district => {
    const distRows = rows.filter(r => r.district === district)
    const metrics = computeMetrics(distRows)
    const avgAttendance = distRows.reduce((s, r) => s + r.attendance_rate, 0) / distRows.length
    return {
      name: district,
      totalSchools: metrics.totalSchools,
      participatingSchools: metrics.participatingSchools,
      participationRate: metrics.participationRate,
      evidenceRate: metrics.evidenceRate,
      attendanceRate: metrics.attendanceRate,
      avgAttendanceRate: avgAttendance,
      riskStatus: classifyRisk(metrics.participationRate),
    }
  }).sort((a, b) => b.avgAttendanceRate - a.avgAttendanceRate)
}

export function computeBlockPerformance(rows: SchoolRow[]): GeoPerformance[] {
  const blocks = Array.from(new Set(rows.map(r => r.block)))
  return blocks.map(block => {
    const blockRows = rows.filter(r => r.block === block)
    const metrics = computeMetrics(blockRows)
    const avgAttendance = blockRows.reduce((s, r) => s + r.attendance_rate, 0) / blockRows.length
    return {
      name: block,
      totalSchools: metrics.totalSchools,
      participatingSchools: metrics.participatingSchools,
      participationRate: metrics.participationRate,
      evidenceRate: metrics.evidenceRate,
      attendanceRate: metrics.attendanceRate,
      avgAttendanceRate: avgAttendance,
      riskStatus: classifyRisk(metrics.participationRate),
    }
  }).sort((a, b) => b.avgAttendanceRate - a.avgAttendanceRate)
}

export interface MonthOverMonth {
  metric: string
  current: number
  previous: number
  delta: number
  direction: 'up' | 'down' | 'flat'
}

export function computeMoM(
  currentRows: SchoolRow[],
  previousRows: SchoolRow[],
): MonthOverMonth[] {
  const curr = computeMetrics(currentRows)
  const prev = computeMetrics(previousRows)

  const make = (metric: string, c: number, p: number): MonthOverMonth => ({
    metric,
    current: c,
    previous: p,
    delta: c - p,
    direction: c > p ? 'up' : c < p ? 'down' : 'flat',
  })

  return [
    make('Participation Rate', curr.participationRate, prev.participationRate),
    make('Evidence Rate', curr.evidenceRate, prev.evidenceRate),
    make('Attendance Rate', curr.attendanceRate, prev.attendanceRate),
  ]
}

// ─── Review Summary Builder ────────────────────────────────────────────────────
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
- Evidence Submitted: ${metrics.evidenceSchools} schools (${pct(metrics.evidenceRate)})
- Total Enrollment: ${metrics.totalEnrollment.toLocaleString()}
- Attendance Rate: ${pct(metrics.attendanceRate)}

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
