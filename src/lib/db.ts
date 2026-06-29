// import { createClient, Client } from '@libsql/client'
// import path from 'path'

// let client: Client | null = null

// export function getDb(): Client {
//   if (!client) {
//     client = createClient({ url: `file:${path.join(process.cwd(), 'pbl.db')}` })
//   }
//   return client
// }

// export async function initSchema() {
//   const db = getDb()
//   await db.executeMultiple(`
//     CREATE TABLE IF NOT EXISTS pbl_responses (
//       id INTEGER PRIMARY KEY AUTOINCREMENT,
//       reporting_month TEXT NOT NULL,
//       timestamp TEXT,
//       school_name TEXT NOT NULL,
//       school_code TEXT NOT NULL,
//       district TEXT NOT NULL,
//       block TEXT NOT NULL,
//       pbl_conducted TEXT NOT NULL,
//       evidence_submitted TEXT NOT NULL,
//       classes_conducted TEXT,
//       subjects TEXT,
//       enroll_class6 INTEGER DEFAULT 0,
//       attend_class6_science INTEGER DEFAULT 0,
//       attend_class6_math INTEGER DEFAULT 0,
//       enroll_class7 INTEGER DEFAULT 0,
//       attend_class7_science INTEGER DEFAULT 0,
//       attend_class7_math INTEGER DEFAULT 0,
//       enroll_class8 INTEGER DEFAULT 0,
//       attend_class8_science INTEGER DEFAULT 0,
//       attend_class8_math INTEGER DEFAULT 0,
//       total_enrollment INTEGER DEFAULT 0,
//       total_attendance INTEGER DEFAULT 0,
//       attendance_rate REAL DEFAULT 0,
//       risk_status TEXT DEFAULT 'Critical'
//     );
//     CREATE TABLE IF NOT EXISTS grant_finance (
//       id INTEGER PRIMARY KEY AUTOINCREMENT,
//       grant_id TEXT NOT NULL,
//       donor TEXT NOT NULL,
//       grant_name TEXT NOT NULL,
//       period_start TEXT,
//       period_end TEXT,
//       covered_districts TEXT,
//       reporting_month TEXT NOT NULL,
//       budget_line TEXT,
//       approved_budget_units REAL DEFAULT 0,
//       monthly_utilized_units REAL DEFAULT 0,
//       cumulative_utilized_units REAL DEFAULT 0,
//       cumulative_utilization_rate REAL DEFAULT 0,
//       finance_note TEXT
//     );
//     CREATE TABLE IF NOT EXISTS grant_performance (
//       id INTEGER PRIMARY KEY AUTOINCREMENT,
//       grant_id TEXT NOT NULL,
//       donor TEXT NOT NULL,
//       grant_name TEXT NOT NULL,
//       reporting_month TEXT NOT NULL,
//       period_end_date TEXT,
//       report_due_date TEXT,
//       report_status TEXT,
//       covered_districts TEXT,
//       sampled_school_records INTEGER DEFAULT 0,
//       schools_completed_pbl INTEGER DEFAULT 0,
//       pbl_completion_rate REAL DEFAULT 0,
//       schools_with_evidence INTEGER DEFAULT 0,
//       evidence_submission_rate REAL DEFAULT 0,
//       total_enrollment INTEGER DEFAULT 0,
//       total_attendance INTEGER DEFAULT 0,
//       attendance_rate REAL DEFAULT 0,
//       risk_status TEXT,
//       milestone_summary TEXT,
//       draft_report_text TEXT
//     );
//     CREATE TABLE IF NOT EXISTS grant_evidence (
//       id INTEGER PRIMARY KEY AUTOINCREMENT,
//       record_id TEXT NOT NULL,
//       record_type TEXT,
//       grant_id TEXT NOT NULL,
//       donor TEXT,
//       reporting_month TEXT,
//       district TEXT,
//       title TEXT,
//       summary_or_caption TEXT,
//       file_name TEXT,
//       relative_path TEXT,
//       usage_note TEXT
//     );
//   `)
// }

import { createClient, Client } from "@libsql/client";
import path from "path";

let client: Client | null = null;

export function getDb(): Client {
  if (!client) {
    const dbPath = path.join(process.cwd(), "pbl.db");
    client = createClient({ url: `file:${dbPath}` });
  }
  return client;
}
