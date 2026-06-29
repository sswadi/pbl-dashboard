import { createClient } from '@libsql/client'
import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import pkg from 'papaparse'; const { parse } = pkg

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '../../')
const DATA_DIR = join(ROOT, 'src/data')

const db = createClient({ url: `file:${join(ROOT, 'pbl.db')}` })

function readCsv(filename) {
  const content = readFileSync(join(DATA_DIR, filename), 'utf-8')
  return parse(content, { header: true, skipEmptyLines: true }).data
}

function classifyRisk(rate) {
  if (rate >= 0.75) return 'On Track'
  if (rate >= 0.60) return 'Behind'
  if (rate >= 0.35) return 'At Risk'
  return 'Critical'
}

async function initSchema() {
  await db.executeMultiple(`
    CREATE TABLE IF NOT EXISTS pbl_responses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reporting_month TEXT NOT NULL, timestamp TEXT,
      school_name TEXT NOT NULL, school_code TEXT NOT NULL,
      district TEXT NOT NULL, block TEXT NOT NULL,
      pbl_conducted TEXT NOT NULL, evidence_submitted TEXT NOT NULL,
      classes_conducted TEXT, subjects TEXT,
      enroll_class6 INTEGER DEFAULT 0, attend_class6_science INTEGER DEFAULT 0, attend_class6_math INTEGER DEFAULT 0,
      enroll_class7 INTEGER DEFAULT 0, attend_class7_science INTEGER DEFAULT 0, attend_class7_math INTEGER DEFAULT 0,
      enroll_class8 INTEGER DEFAULT 0, attend_class8_science INTEGER DEFAULT 0, attend_class8_math INTEGER DEFAULT 0,
      total_enrollment INTEGER DEFAULT 0, total_attendance INTEGER DEFAULT 0,
      attendance_rate REAL DEFAULT 0, risk_status TEXT DEFAULT 'Critical'
    );
    CREATE TABLE IF NOT EXISTS grant_finance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      grant_id TEXT NOT NULL, donor TEXT NOT NULL, grant_name TEXT NOT NULL,
      period_start TEXT, period_end TEXT, covered_districts TEXT,
      reporting_month TEXT NOT NULL, budget_line TEXT,
      approved_budget_units REAL DEFAULT 0, monthly_utilized_units REAL DEFAULT 0,
      cumulative_utilized_units REAL DEFAULT 0, cumulative_utilization_rate REAL DEFAULT 0, finance_note TEXT
    );
    CREATE TABLE IF NOT EXISTS grant_performance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      grant_id TEXT NOT NULL, donor TEXT NOT NULL, grant_name TEXT NOT NULL,
      reporting_month TEXT NOT NULL, period_end_date TEXT, report_due_date TEXT,
      report_status TEXT, covered_districts TEXT,
      sampled_school_records INTEGER DEFAULT 0, schools_completed_pbl INTEGER DEFAULT 0,
      pbl_completion_rate REAL DEFAULT 0, schools_with_evidence INTEGER DEFAULT 0,
      evidence_submission_rate REAL DEFAULT 0, total_enrollment INTEGER DEFAULT 0,
      total_attendance INTEGER DEFAULT 0, attendance_rate REAL DEFAULT 0,
      risk_status TEXT, milestone_summary TEXT, draft_report_text TEXT
    );
    CREATE TABLE IF NOT EXISTS grant_evidence (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      record_id TEXT NOT NULL, record_type TEXT, grant_id TEXT NOT NULL,
      donor TEXT, reporting_month TEXT, district TEXT, title TEXT,
      summary_or_caption TEXT, file_name TEXT, relative_path TEXT, usage_note TEXT
    );
  `)
}

async function seedPbl() {
  await db.execute('DELETE FROM pbl_responses')
  const files = ['pbl_july_2025.csv', 'pbl_august_2025.csv', 'pbl_september_2025.csv']
  let count = 0
  for (const file of files) {
    const rows = readCsv(file)
    for (const row of rows) {
      const attendanceRate = parseFloat(row['Derived: Overall PBL attendance rate'] || '0')
      await db.execute({
        sql: `INSERT INTO pbl_responses (
          reporting_month, timestamp, school_name, school_code, district, block,
          pbl_conducted, evidence_submitted, classes_conducted, subjects,
          enroll_class6, attend_class6_science, attend_class6_math,
          enroll_class7, attend_class7_science, attend_class7_math,
          enroll_class8, attend_class8_science, attend_class8_math,
          total_enrollment, total_attendance, attendance_rate, risk_status
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        args: [
          row['Reporting Month']?.trim(),
          row['Timestamp']?.trim(),
          row['What is the name of your school?']?.trim(),
          row["What is your school's synthetic school code?"]?.trim(),
          row['What is the name of your district?']?.trim(),
          row['Block Details']?.trim(),
          row['Was the PBL project conducted in your school this month?']?.trim(),
          row['Was evidence submitted for the completed PBL project?']?.trim(),
          row['In which class/classes did you conduct the PBL project?']?.trim(),
          row['Which subject do you teach?']?.trim(),
          parseInt(row['Total number of students enrolled in Class 6 including all sections'] || '0'),
          parseInt(row['Average student attendance during the Class 6 PBL Science session. If you did not teach Science in Class 6 enter 0.'] || '0'),
          parseInt(row['Average student attendance during the Class 6 PBL Math session. If you did not teach Math in Class 6 enter 0.'] || '0'),
          parseInt(row['Total number of students enrolled in Class 7 including all sections'] || '0'),
          parseInt(row['Average student attendance during the Class 7 PBL Science session. If you did not teach Science in Class 7 enter 0.'] || '0'),
          parseInt(row['Average student attendance during the Class 7 PBL Math session. If you did not teach Math in Class 7 enter 0.'] || '0'),
          parseInt(row['Total number of students enrolled in Class 8 including all sections'] || '0'),
          parseInt(row['Average student attendance during the Class 8 PBL Science session. If you did not teach Science in Class 8 enter 0.'] || '0'),
          parseInt(row['Average student attendance during the Class 8 PBL Math session. If you did not teach Math in Class 8 enter 0.'] || '0'),
          parseInt(row['Derived: Total enrollment across Classes 6-8'] || '0'),
          parseInt(row['Derived: Total attendance across PBL Science and Math sessions'] || '0'),
          attendanceRate,
          classifyRisk(attendanceRate),
        ]
      })
      count++
    }
  }
  console.log(`✅ Seeded ${count} PBL responses`)
}

async function seedGrantFinance() {
  await db.execute('DELETE FROM grant_finance')
  const rows = readCsv('grant_finance.csv')
  for (const row of rows) {
    await db.execute({
      sql: `INSERT INTO grant_finance (grant_id,donor,grant_name,period_start,period_end,covered_districts,reporting_month,budget_line,approved_budget_units,monthly_utilized_units,cumulative_utilized_units,cumulative_utilization_rate,finance_note)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      args: [row.grant_id?.trim(),row.donor?.trim(),row.grant_name?.trim(),row.period_start?.trim(),row.period_end?.trim(),row.covered_districts?.trim(),row.reporting_month?.trim(),row.budget_line?.trim(),parseFloat(row.approved_budget_units||'0'),parseFloat(row.monthly_utilized_units||'0'),parseFloat(row.cumulative_utilized_units||'0'),parseFloat(row.cumulative_utilization_rate||'0'),row.finance_note?.trim()]
    })
  }
  console.log(`✅ Seeded ${rows.length} grant finance rows`)
}

async function seedGrantPerformance() {
  await db.execute('DELETE FROM grant_performance')
  const rows = readCsv('grant_performance.csv')
  for (const row of rows) {
    await db.execute({
      sql: `INSERT INTO grant_performance (grant_id,donor,grant_name,reporting_month,period_end_date,report_due_date,report_status,covered_districts,sampled_school_records,schools_completed_pbl,pbl_completion_rate,schools_with_evidence,evidence_submission_rate,total_enrollment,total_attendance,attendance_rate,risk_status,milestone_summary,draft_report_text)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      args: [row.grant_id?.trim(),row.donor?.trim(),row.grant_name?.trim(),row.reporting_month?.trim(),row.period_end_date?.trim(),row.report_due_date?.trim(),row.report_status?.trim(),row.covered_districts?.trim(),parseInt(row.sampled_school_records||'0'),parseInt(row.schools_completed_pbl||'0'),parseFloat(row.pbl_completion_rate||'0'),parseInt(row.schools_with_evidence||'0'),parseFloat(row.evidence_submission_rate||'0'),parseInt(row.total_enrollment||'0'),parseInt(row.total_attendance||'0'),parseFloat(row.attendance_rate||'0'),row.risk_status?.trim(),row.milestone_summary?.trim(),row.draft_report_text?.trim()]
    })
  }
  console.log(`✅ Seeded ${rows.length} grant performance rows`)
}

async function seedGrantEvidence() {
  await db.execute('DELETE FROM grant_evidence')
  const rows = readCsv('grant_evidence.csv')
  for (const row of rows) {
    await db.execute({
      sql: `INSERT INTO grant_evidence (record_id,record_type,grant_id,donor,reporting_month,district,title,summary_or_caption,file_name,relative_path,usage_note)
            VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      args: [row.record_id?.trim(),row.record_type?.trim(),row.grant_id?.trim(),row.donor?.trim(),row.reporting_month?.trim(),row.district?.trim(),row.title?.trim(),row.summary_or_caption?.trim(),row.file_name?.trim(),row.relative_path?.trim(),row.usage_note?.trim()]
    })
  }
  console.log(`✅ Seeded ${rows.length} evidence records`)
}

async function main() {
  console.log('🌱 Seeding database...')
  await initSchema()
  await seedPbl()
  await seedGrantFinance()
  await seedGrantPerformance()
  await seedGrantEvidence()
  console.log('✅ Done!')
  process.exit(0)
}

main().catch(e => { console.error(e); process.exit(1) })
