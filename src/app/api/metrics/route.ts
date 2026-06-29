import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@libsql/client'
import path from 'path'
import { computeMetrics, computeDistrictPerformance, computeBlockPerformance, computeMoM, buildReviewSummary, SchoolRow } from '@/lib/analytics'

function getDb() {
  return createClient({ url: `file:${path.join(process.cwd(), 'pbl.db')}` })
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const month = searchParams.get('month') || '2025-09'
    const district = searchParams.get('district') || ''
    const block = searchParams.get('block') || ''
    const grade = searchParams.get('grade') || ''
    const subject = searchParams.get('subject') || ''

    const db = getDb()

    let query = 'SELECT * FROM pbl_responses WHERE reporting_month = ?'
    const params: any[] = [month]
    if (district) { query += ' AND district = ?'; params.push(district) }
    if (block) { query += ' AND block = ?'; params.push(block) }
    if (grade) { query += ' AND classes_conducted LIKE ?'; params.push(`%${grade}%`) }
    if (subject) { query += ' AND subjects LIKE ?'; params.push(`%${subject}%`) }

    const result = await db.execute({ sql: query, args: params })
    const rows = result.rows as unknown as SchoolRow[]

    const monthMap: Record<string, string> = { '2025-09': '2025-08', '2025-08': '2025-07', '2025-07': '' }
    const prevMonth = monthMap[month] || ''
    let prevRows: SchoolRow[] = []
    if (prevMonth) {
      let prevQuery = 'SELECT * FROM pbl_responses WHERE reporting_month = ?'
      const prevParams: any[] = [prevMonth]
      if (district) { prevQuery += ' AND district = ?'; prevParams.push(district) }
      if (block) { prevQuery += ' AND block = ?'; prevParams.push(block) }
      const prevResult = await db.execute({ sql: prevQuery, args: prevParams })
      prevRows = prevResult.rows as unknown as SchoolRow[]
    }

    const metrics = computeMetrics(rows)
    const districtPerf = computeDistrictPerformance(rows)
    const blockPerf = computeBlockPerformance(rows)
    const mom = prevRows.length > 0 ? computeMoM(rows, prevRows) : []
    const summary = buildReviewSummary(month, metrics, districtPerf, mom)

    const allResult = await db.execute('SELECT DISTINCT reporting_month, district, block FROM pbl_responses')
    const allRows = allResult.rows as any[]
    const months = Array.from(new Set(allRows.map((r: any) => r.reporting_month))).sort()
    const districts = Array.from(new Set(allRows.map((r: any) => r.district))).sort()
    const blocks = Array.from(new Set(allRows.map((r: any) => r.block))).sort()

    return NextResponse.json({ metrics, districtPerf, blockPerf, mom, summary, rows, filters: { months, districts, blocks } })
  } catch (err: any) {
    console.error(err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
