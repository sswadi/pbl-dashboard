import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@libsql/client'
import path from 'path'

function getDb() {
  return createClient({ url: `file:${path.join(process.cwd(), 'pbl.db')}` })
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const grantId = searchParams.get('grant_id') || ''
    const month = searchParams.get('month') || ''

    const db = getDb()

    const grantsRes = await db.execute(
      'SELECT DISTINCT grant_id, grant_name, donor, covered_districts FROM grant_performance ORDER BY grant_name'
    )
    const grants = grantsRes.rows

    const monthsRes = await db.execute(
      'SELECT DISTINCT reporting_month FROM grant_performance ORDER BY reporting_month'
    )
    const months = monthsRes.rows.map((r: any) => r.reporting_month)

    if (!grantId) return NextResponse.json({ grants, months })

    // "all" months — aggregate across all months for this grant
    if (month === 'all' || !month) {
      const perfRes = await db.execute({
        sql: 'SELECT * FROM grant_performance WHERE grant_id = ? ORDER BY reporting_month',
        args: [grantId]
      })
      const allPerf = perfRes.rows as any[]

      // Aggregate: use latest month's cumulative figures, average rates
      const finRes = await db.execute({
        sql: 'SELECT * FROM grant_finance WHERE grant_id = ? ORDER BY reporting_month, budget_line',
        args: [grantId]
      })
      const allFinance = finRes.rows as any[]

      // For finance: get latest month's cumulative figures per budget line
      const budgetLines = Array.from(new Set(allFinance.map((r: any) => r.budget_line)))
      const latestFinance = budgetLines.map(bl => {
        const lineRows = allFinance.filter((r: any) => r.budget_line === bl)
        return lineRows[lineRows.length - 1] // latest month = highest cumulative
      })

      const evRes = await db.execute({
        sql: 'SELECT * FROM grant_evidence WHERE grant_id = ? ORDER BY reporting_month',
        args: [grantId]
      })
      const evidence = evRes.rows

      // Aggregate performance: latest month for status, best/worst for context
      const latest = allPerf[allPerf.length - 1]
      const aggregated = latest ? {
        ...latest,
        reporting_month: 'All Months (Jul–Sep 2025)',
        pbl_completion_rate: latest.pbl_completion_rate,
        evidence_submission_rate: latest.evidence_submission_rate,
        attendance_rate: latest.attendance_rate,
        // Contribution breakdown across months
        monthlyBreakdown: allPerf.map(p => ({
          month: p.reporting_month,
          pbl_completion_rate: p.pbl_completion_rate,
          evidence_submission_rate: p.evidence_submission_rate,
          attendance_rate: p.attendance_rate,
          risk_status: p.risk_status,
          report_status: p.report_status,
        }))
      } : null

      return NextResponse.json({ grants, months, performance: aggregated, finance: latestFinance, evidence, allPerf })
    }

    // Specific month
    const perfRes = await db.execute({
      sql: 'SELECT * FROM grant_performance WHERE grant_id = ? AND reporting_month = ?',
      args: [grantId, month]
    })
    const performance = perfRes.rows[0] || null

    const finRes = await db.execute({
      sql: 'SELECT * FROM grant_finance WHERE grant_id = ? AND reporting_month = ?',
      args: [grantId, month]
    })
    const finance = finRes.rows

    const evRes = await db.execute({
      sql: 'SELECT * FROM grant_evidence WHERE grant_id = ? AND reporting_month = ?',
      args: [grantId, month]
    })
    const evidence = evRes.rows

    // All months for sparkline
    const allPerfRes = await db.execute({
      sql: 'SELECT * FROM grant_performance WHERE grant_id = ? ORDER BY reporting_month',
      args: [grantId]
    })
    const allPerf = allPerfRes.rows

    return NextResponse.json({ grants, months, performance, finance, evidence, allPerf })
  } catch (err: any) {
    console.error(err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
