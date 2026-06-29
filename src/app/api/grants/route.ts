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

    const grantsResult = await db.execute('SELECT DISTINCT grant_id, grant_name, donor, covered_districts FROM grant_performance ORDER BY grant_name')
    const grants = grantsResult.rows

    const monthsResult = await db.execute('SELECT DISTINCT reporting_month FROM grant_performance ORDER BY reporting_month')
    const months = monthsResult.rows.map((r: any) => r.reporting_month)

    if (!grantId || !month) {
      return NextResponse.json({ grants, months })
    }

    const perfResult = await db.execute({ sql: 'SELECT * FROM grant_performance WHERE grant_id = ? AND reporting_month = ?', args: [grantId, month] })
    const performance = perfResult.rows[0] || null

    const finResult = await db.execute({ sql: 'SELECT * FROM grant_finance WHERE grant_id = ? AND reporting_month = ?', args: [grantId, month] })
    const finance = finResult.rows

    const evResult = await db.execute({ sql: 'SELECT * FROM grant_evidence WHERE grant_id = ? AND reporting_month = ?', args: [grantId, month] })
    const evidence = evResult.rows

    return NextResponse.json({ grants, months, performance, finance, evidence })
  } catch (err: any) {
    console.error(err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
