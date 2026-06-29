import * as fs from 'fs'
import * as path from 'path'
import Papa from 'papaparse'
import { getDb } from './db'

const DATA_DIR = path.join(process.cwd(), 'src', 'data')

function readCsv(filename: string): any[] {
  const filePath = path.join(DATA_DIR, filename)
  const content = fs.readFileSync(filePath, 'utf-8')
  const result = Papa.parse(content, { header: true, skipEmptyLines: true })
  return result.data as any[]
}

function classifyRisk(rate: number): string {
  if (rate >= 0.75) return 'On Track'
  if (rate >= 0.60) return 'Behind'
  if (rate >= 0.35) return 'At Risk'
  return 'Critical'
}

function seedPbl(db: any) {
  db.prepare('DELETE FROM pbl_responses').run()
  const insert = db.prepare(`
    INSERT INTO pbl_responses (
      reporting_month, timestamp, school_name, school_code, district, block,
      pbl_conducted, evidence_submitted, classes_conducted, subjects,
      enroll_class6, attend_class6_science, attend_class6_math,
      enroll_class7, attend_class7_science, attend_class7_math,
      enroll_class8, attend_class8_science, attend_class8_math,
      total_enrollment, total_attendance, attendance_rate, risk_status
    ) VALUES (
      @reporting_month, @timestamp, @school_name, @school_code, @district, @block,
      @pbl_conducted, @evidence_submitted, @classes_conducted, @subjects,
      @enroll_class6, @attend_class6_science, @attend_class6_math,
      @enroll_class7, @attend_class7_science, @attend_class7_math,
      @enroll_class8, @attend_class8_science, @attend_class8_math,
      @total_enrollment, @total_attendance, @attendance_rate, @risk_status
    )
  `)

  const files = ['pbl_july_2025.csv', 'pbl_august_2025.csv', 'pbl_september_2025.csv']
  let count = 0

  for (const file of files) {
    const rows = readCsv(file)
    for (const row of rows) {
      const attendanceRate = parseFloat(row['Derived: Overall PBL attendance rate'] || '0')
      insert.run({
        reporting_month: row['Reporting Month']?.trim(),
        timestamp: row['Timestamp']?.trim(),
        school_name: row['What is the name of your school?']?.trim(),
        school_code: row["What is your school's synthetic school code?"]?.trim(),
        district: row['What is the name of your district?']?.trim(),
        block: row['Block Details']?.trim(),
        pbl_conducted: row['Was the PBL project conducted in your school this month?']?.trim(),
        evidence_submitted: row['Was evidence submitted for the completed PBL project?']?.trim(),
        classes_conducted: row['In which class/classes did you conduct the PBL project?']?.trim(),
        subjects: row['Which subject do you teach?']?.trim(),
        enroll_class6: parseInt(row['Total number of students enrolled in Class 6 including all sections'] || '0'),
        attend_class6_science: parseInt(row['Average student attendance during the Class 6 PBL Science session. If you did not teach Science in Class 6 enter 0.'] || '0'),
        attend_class6_math: parseInt(row['Average student attendance during the Class 6 PBL Math session. If you did not teach Math in Class 6 enter 0.'] || '0'),
        enroll_class7: parseInt(row['Total number of students enrolled in Class 7 including all sections'] || '0'),
        attend_class7_science: parseInt(row['Average student attendance during the Class 7 PBL Science session. If you did not teach Science in Class 7 enter 0.'] || '0'),
        attend_class7_math: parseInt(row['Average student attendance during the Class 7 PBL Math session. If you did not teach Math in Class 7 enter 0.'] || '0'),
        enroll_class8: parseInt(row['Total number of students enrolled in Class 8 including all sections'] || '0'),
        attend_class8_science: parseInt(row['Average student attendance during the Class 8 PBL Science session. If you did not teach Science in Class 8 enter 0.'] || '0'),
        attend_class8_math: parseInt(row['Average student attendance during the Class 8 PBL Math session. If you did not teach Math in Class 8 enter 0.'] || '0'),
        total_enrollment: parseInt(row['Derived: Total enrollment across Classes 6-8'] || '0'),
        total_attendance: parseInt(row['Derived: Total attendance across PBL Science and Math sessions'] || '0'),
        attendance_rate: attendanceRate,
        risk_status: classifyRisk(attendanceRate),
      })
      count++
    }
  }
  console.log(`✅ Seeded ${count} PBL responses`)
}

function seedGrantFinance(db: any) {
  db.prepare('DELETE FROM grant_finance').run()
  const insert = db.prepare(`
    INSERT INTO grant_finance (
      grant_id, donor, grant_name, period_start, period_end, covered_districts,
      reporting_month, budget_line, approved_budget_units, monthly_utilized_units,
      cumulative_utilized_units, cumulative_utilization_rate, finance_note
    ) VALUES (
      @grant_id, @donor, @grant_name, @period_start, @period_end, @covered_districts,
      @reporting_month, @budget_line, @approved_budget_units, @monthly_utilized_units,
      @cumulative_utilized_units, @cumulative_utilization_rate, @finance_note
    )
  `)
  const rows = readCsv('grant_finance.csv')
  for (const row of rows) {
    insert.run({
      grant_id: row.grant_id?.trim(),
      donor: row.donor?.trim(),
      grant_name: row.grant_name?.trim(),
      period_start: row.period_start?.trim(),
      period_end: row.period_end?.trim(),
      covered_districts: row.covered_districts?.trim(),
      reporting_month: row.reporting_month?.trim(),
      budget_line: row.budget_line?.trim(),
      approved_budget_units: parseFloat(row.approved_budget_units || '0'),
      monthly_utilized_units: parseFloat(row.monthly_utilized_units || '0'),
      cumulative_utilized_units: parseFloat(row.cumulative_utilized_units || '0'),
      cumulative_utilization_rate: parseFloat(row.cumulative_utilization_rate || '0'),
      finance_note: row.finance_note?.trim(),
    })
  }
  console.log(`✅ Seeded ${rows.length} grant finance rows`)
}

function seedGrantPerformance(db: any) {
  db.prepare('DELETE FROM grant_performance').run()
  const insert = db.prepare(`
    INSERT INTO grant_performance (
      grant_id, donor, grant_name, reporting_month, period_end_date, report_due_date,
      report_status, covered_districts, sampled_school_records, schools_completed_pbl,
      pbl_completion_rate, schools_with_evidence, evidence_submission_rate,
      total_enrollment, total_attendance, attendance_rate, risk_status,
      milestone_summary, draft_report_text
    ) VALUES (
      @grant_id, @donor, @grant_name, @reporting_month, @period_end_date, @report_due_date,
      @report_status, @covered_districts, @sampled_school_records, @schools_completed_pbl,
      @pbl_completion_rate, @schools_with_evidence, @evidence_submission_rate,
      @total_enrollment, @total_attendance, @attendance_rate, @risk_status,
      @milestone_summary, @draft_report_text
    )
  `)
  const rows = readCsv('grant_performance.csv')
  for (const row of rows) {
    insert.run({
      grant_id: row.grant_id?.trim(),
      donor: row.donor?.trim(),
      grant_name: row.grant_name?.trim(),
      reporting_month: row.reporting_month?.trim(),
      period_end_date: row.period_end_date?.trim(),
      report_due_date: row.report_due_date?.trim(),
      report_status: row.report_status?.trim(),
      covered_districts: row.covered_districts?.trim(),
      sampled_school_records: parseInt(row.sampled_school_records || '0'),
      schools_completed_pbl: parseInt(row.schools_completed_pbl || '0'),
      pbl_completion_rate: parseFloat(row.pbl_completion_rate || '0'),
      schools_with_evidence: parseInt(row.schools_with_evidence || '0'),
      evidence_submission_rate: parseFloat(row.evidence_submission_rate || '0'),
      total_enrollment: parseInt(row.total_enrollment || '0'),
      total_attendance: parseInt(row.total_attendance || '0'),
      attendance_rate: parseFloat(row.attendance_rate || '0'),
      risk_status: row.risk_status?.trim(),
      milestone_summary: row.milestone_summary?.trim(),
      draft_report_text: row.draft_report_text?.trim(),
    })
  }
  console.log(`✅ Seeded ${rows.length} grant performance rows`)
}

function seedGrantEvidence(db: any) {
  db.prepare('DELETE FROM grant_evidence').run()
  const insert = db.prepare(`
    INSERT INTO grant_evidence (
      record_id, record_type, grant_id, donor, reporting_month, district,
      title, summary_or_caption, file_name, relative_path, usage_note
    ) VALUES (
      @record_id, @record_type, @grant_id, @donor, @reporting_month, @district,
      @title, @summary_or_caption, @file_name, @relative_path, @usage_note
    )
  `)
  const rows = readCsv('grant_evidence.csv')
  for (const row of rows) {
    insert.run({
      record_id: row.record_id?.trim(),
      record_type: row.record_type?.trim(),
      grant_id: row.grant_id?.trim(),
      donor: row.donor?.trim(),
      reporting_month: row.reporting_month?.trim(),
      district: row.district?.trim(),
      title: row.title?.trim(),
      summary_or_caption: row.summary_or_caption?.trim(),
      file_name: row.file_name?.trim(),
      relative_path: row.relative_path?.trim(),
      usage_note: row.usage_note?.trim(),
    })
  }
  console.log(`✅ Seeded ${rows.length} evidence records`)
}

function main() {
  const db = getDb()
  console.log('🌱 Seeding database...')
  seedPbl(db)
  seedGrantFinance(db)
  seedGrantPerformance(db)
  seedGrantEvidence(db)
  console.log('✅ Database seeded successfully!')
}

main()
