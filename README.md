# PBL Program Intelligence & Grant Reporting Assistant

A full stack web application that converts school level PBL implementation data into program review insights and grant ready reports.

## Quick Start

```bash
# Install dependencies
npm install

# Seed the database
node src/lib/seed.mjs

# Add your Anthropic API key
echo "ANTHROPIC_API_KEY=sk-ant-your-key-here" > .env.local

# Start the development server
npm run dev
```

Open `http://localhost:3000`. The app redirects to the dashboard.

## Tech Stack

Frontend: Next.js 14, React, Tailwind CSS

Backend: Next.js API Routes

Database: SQLite using `@libsql/client`

Language: TypeScript

AI: Anthropic Claude Sonnet 4.6

## Project Structure

```text
src/
├── app/
│   ├── dashboard/page.tsx
│   ├── grant-report/page.tsx
│   └── api/
│       ├── metrics/route.ts
│       ├── grants/route.ts
│       └── narrative/route.ts
├── lib/
│   ├── analytics.ts
│   ├── db.ts
│   └── seed.mjs
├── components/
│   ├── KpiCard.tsx
│   ├── RiskBadge.tsx
│   └── Navbar.tsx
└── data/
    ├── pbl_july_2025.csv
    ├── pbl_august_2025.csv
    ├── pbl_september_2025.csv
    ├── grant_finance.csv
    ├── grant_performance.csv
    └── grant_evidence.csv
```

## How It Works

1. CSV files are imported into a local SQLite database using the seed script.

2. API routes read the database and compute all metrics using pure functions in `analytics.ts`.

3. The dashboard and grant report consume only computed values instead of raw database rows.

4. When an AI narrative is requested, only structured facts are sent to Claude. Raw CSV data is never shared with the model.

## Data Model

### pbl_responses

Stores one record per school per reporting month.

Fields:

- reporting_month
- school_name
- school_code
- district
- block
- pbl_conducted
- evidence_submitted
- enroll_class6
- enroll_class7
- enroll_class8
- attend_class6_science
- attend_class6_math
- attend_class7_science
- attend_class7_math
- attend_class8_science
- attend_class8_math
- total_enrollment (derived)
- total_attendance (derived)
- attendance_rate (derived)
- risk_status (derived)

### grant_finance

Stores grant utilization by reporting month.

Fields:

- grant_id
- grant_name
- donor
- reporting_month
- budget_line
- approved_budget_units
- cumulative_utilized_units
- cumulative_utilization_rate (derived)

### grant_performance

Stores monthly program outcomes for each grant.

### grant_evidence

Stores evidence references associated with grants.

## Risk Classification

Risk is calculated inside `src/lib/analytics.ts`.

```typescript
function classifyRisk(rate: number): RiskStatus {
  if (rate >= 0.75) return "On Track";
  if (rate >= 0.6) return "Behind";
  if (rate >= 0.35) return "At Risk";
  return "Critical";
}
```

School risk is based on attendance rate.

District and block risk are based on participation rate.

## Metrics Calculated

- Participation Rate = participating schools / total schools
- Evidence Rate = schools with evidence / total schools
- Attendance Rate = total attendance / total enrollment
- Month over Month change = current month metric minus previous month metric

All calculations are deterministic and do not require AI.

## AI Narrative Generation

When a user requests a review summary or grant report:

- Deterministic metrics are calculated first.
- A structured facts object is created.
- The facts are sent to the `/api/narrative` endpoint.
- Claude generates a narrative using only those facts.
- The generated summary is displayed along with the source facts used.

### AI Safety

The prompt explicitly instructs Claude to:

- Use only the supplied facts.
- Do not invent achievements, locations or numbers.
- Clearly distinguish factual information from generated explanations.

If the Anthropic API key is unavailable, the application continues to work normally. Only the AI narrative feature is disabled.

Add your API key in:

```bash
ANTHROPIC_API_KEY=sk-ant-your-key-here
```

## Moving to Production

The current implementation uses SQLite because it is simple to set up and works well for local development.

For production, SQLite can be replaced with Turso by updating the database connection string. Since both use `@libsql/client`, no application code changes are required.

Supabase is another option, although it would require replacing the database client and updating SQL queries.

The application can be deployed directly to Vercel, where the API routes run as serverless functions.

Authentication can be added using NextAuth with Google OAuth or email based login.

CSV uploads can replace the seed script for monthly data ingestion without changing the analytics layer.

## Assumptions

- A school participated if `pbl_conducted = "Yes"`.
- School risk is based on attendance rate.
- District and block risk are based on participation rate.
- Evidence rate is calculated across all schools.
- Month over month comparisons always use the same filters.

## Limitations

- No authentication.
- SQLite is intended for local development.
- AI summaries require an Anthropic API key.
- CSV schema is assumed to remain consistent.
- Unit tests are not included.

## Future Improvements

- Recommended actions engine
- PDF and DOCX report export
- Monthly CSV upload interface
- Trend charts
- Unit tests
- Authentication and role based access
- Email or Slack alerts for high risk districts

## Notes for Review

- `pbl_responses` is the core table, with one record per school per reporting month.
- All business logic is implemented inside `analytics.ts`.
- Dashboard metrics are calculated using pure functions, making them easy to test.
- The AI narrative only receives structured facts and never accesses raw CSV data directly.
- Removing the `ANTHROPIC_API_KEY` disables only the AI summary. All metrics, risk calculations and reports continue to work.
