import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@libsql/client'
import path from 'path'
import {
  computeMetrics, computeDistrictPerformance, computeBlockPerformance,
  computeMoM, computeMonthTrends, buildReviewSummary, SchoolRow
} from '@/lib/analytics'

function getDb() {
  return createClient({ url: `file:${path.join(process.cwd(), 'pbl.db')}` })
}

const MONTH_PREV: Record<string, string> = {
  '2025-09': '2025-08',
  '2025-08': '2025-07',
  '2025-07': '',
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const month = searchParams.get('month') || 'all'
    const district = searchParams.get('district') || ''
    const block = searchParams.get('block') || ''
    const grade = searchParams.get('grade') || ''
    const subject = searchParams.get('subject') || ''

    const db = getDb()

    // Build query — "all" means no month filter
    let query = 'SELECT * FROM pbl_responses WHERE 1=1'
    const params: any[] = []
    if (month !== 'all') { query += ' AND reporting_month = ?'; params.push(month) }
    if (district) { query += ' AND district = ?'; params.push(district) }
    if (block) { query += ' AND block = ?'; params.push(block) }
    if (grade) { query += ' AND classes_conducted LIKE ?'; params.push(`%${grade}%`) }
    if (subject) { query += ' AND subjects LIKE ?'; params.push(`%${subject}%`) }

    const result = await db.execute({ sql: query, args: params })
    const rows = result.rows as unknown as SchoolRow[]

    // MoM — only relevant when a specific month is selected
    let prevRows: SchoolRow[] = []
    if (month !== 'all') {
      const prevMonth = MONTH_PREV[month] || ''
      if (prevMonth) {
        let prevQ = 'SELECT * FROM pbl_responses WHERE reporting_month = ?'
        const prevP: any[] = [prevMonth]
        if (district) { prevQ += ' AND district = ?'; prevP.push(district) }
        if (block) { prevQ += ' AND block = ?'; prevP.push(block) }
        const pr = await db.execute({ sql: prevQ, args: prevP })
        prevRows = pr.rows as unknown as SchoolRow[]
      }
    }

    const metrics = computeMetrics(rows)
    const districtPerf = computeDistrictPerformance(rows)
    const blockPerf = computeBlockPerformance(rows)
    const mom = prevRows.length > 0 ? computeMoM(rows, prevRows) : []
    const summary = buildReviewSummary(month, metrics, districtPerf, mom)

    // Month trends (for "all" view line chart — shows all 3 months)
    const monthTrends = month === 'all' ? computeMonthTrends(rows) : []

    // Filter options
    const allResult = await db.execute('SELECT DISTINCT reporting_month, district, block FROM pbl_responses')
    const allMeta = allResult.rows as any[]
    const months = Array.from(new Set(allMeta.map((r: any) => r.reporting_month))).sort()
    const districts = Array.from(new Set(allMeta.map((r: any) => r.district))).sort()
    const blocks = Array.from(new Set(allMeta.map((r: any) => r.block))).sort()

    return NextResponse.json({
      metrics, districtPerf, blockPerf, mom, summary,
      monthTrends, rows,
      filters: { months, districts, blocks },
    })
  } catch (err: any) {
    console.error(err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
