import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { type, facts } = body

    // Build a tightly constrained prompt — AI only sees computed facts, never raw CSVs
    let prompt = ''

    if (type === 'grant') {
      const f = facts
      prompt = `You are writing a grant report section for a program officer. Use ONLY the facts provided below — do not add achievements, locations, or data not listed here.

GRANT: ${f.grant_name} (${f.donor})
REPORTING MONTH: ${f.reporting_month}
COVERED DISTRICTS: ${f.covered_districts}
REPORT STATUS: ${f.report_status}
RISK STATUS: ${f.risk_status}

PERFORMANCE METRICS:
- PBL Completion Rate: ${(f.pbl_completion_rate * 100).toFixed(1)}% (${f.schools_completed_pbl} of ${f.sampled_school_records} schools)
- Evidence Submission Rate: ${(f.evidence_submission_rate * 100).toFixed(1)}% (${f.schools_with_evidence} schools)
- Total Enrollment: ${f.total_enrollment?.toLocaleString()}
- Attendance Rate: ${(f.attendance_rate * 100).toFixed(1)}%

FINANCE:
${f.finance.map((fi: any) => `- ${fi.budget_line}: ${(fi.cumulative_utilization_rate * 100).toFixed(1)}% utilized (${fi.finance_note})`).join('\n')}

MILESTONES: ${f.milestone_summary}

EVIDENCE ASSETS:
${f.evidence.map((e: any) => `- [${e.record_type}] ${e.title} (${e.district}, ${e.reporting_month})`).join('\n')}

Write a 150-200 word grant report section. Structure: one sentence on overall status, two sentences on key metrics, one sentence on finance utilization, one sentence on milestones, one sentence on what needs attention. Be factual and precise. Do not fabricate any data.`
    } else if (type === 'program') {
      const f = facts
      prompt = `You are writing a program review narrative for a program manager. Use ONLY the facts provided.

MONTH: ${f.month}
TOTAL SCHOOLS: ${f.totalSchools}
PARTICIPATING: ${f.participatingSchools} (${(f.participationRate * 100).toFixed(1)}%)
EVIDENCE: ${f.evidenceSchools} schools (${(f.evidenceRate * 100).toFixed(1)}%)
ENROLLMENT: ${f.totalEnrollment?.toLocaleString()}
ATTENDANCE RATE: ${(f.attendanceRate * 100).toFixed(1)}%
RISK BREAKDOWN: On Track: ${f.riskBreakdown['On Track']}, Behind: ${f.riskBreakdown['Behind']}, At Risk: ${f.riskBreakdown['At Risk']}, Critical: ${f.riskBreakdown['Critical']}
TOP DISTRICTS: ${f.topDistricts}
NEEDS FOLLOW-UP: ${f.lowDistricts}

Write a 120-150 word program review narrative. Cover: overall status, participation progress, evidence gaps, attendance trend, and 2 priority actions. Be direct and actionable. Do not add data not listed here.`
    }

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 1000,
        messages: [{ role: 'user', content: prompt }],
      }),
    })

    const data = await response.json()
    const narrative = data.content?.[0]?.text || ''

    return NextResponse.json({ narrative, sourceFacts: facts })
  } catch (err: any) {
    console.error(err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
