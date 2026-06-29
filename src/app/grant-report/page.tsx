'use client'

import { useState, useEffect } from 'react'
import Navbar from '@/components/Navbar'
import RiskBadge from '@/components/RiskBadge'

const pct = (n: number) => `${(n * 100).toFixed(1)}%`

export default function GrantReportPage() {
  const [grants, setGrants] = useState<any[]>([])
  const [months, setMonths] = useState<string[]>([])
  const [grantId, setGrantId] = useState('')
  const [month, setMonth] = useState('')
  const [grantData, setGrantData] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [narrative, setNarrative] = useState('')
  const [genLoading, setGenLoading] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    fetch('/api/grants').then(r => r.json()).then(d => {
      setGrants(d.grants || [])
      setMonths(d.months || [])
    })
  }, [])

  const handleFetch = async () => {
    if (!grantId || !month) return
    setLoading(true)
    setNarrative('')
    const res = await fetch(`/api/grants?grant_id=${grantId}&month=${month}`)
    const json = await res.json()
    setGrantData(json)
    setLoading(false)
  }

  const handleGenerate = async () => {
    if (!grantData?.performance) return
    setGenLoading(true)
    const p = grantData.performance
    const facts = {
      ...p,
      finance: grantData.finance || [],
      evidence: grantData.evidence || [],
    }
    const res = await fetch('/api/narrative', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'grant', facts }),
    })
    const json = await res.json()
    setNarrative(json.narrative || json.error || 'Error generating')
    setGenLoading(false)
  }

  const handleCopy = () => {
    const text = buildPlainText()
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const buildPlainText = () => {
    if (!grantData?.performance) return ''
    const p = grantData.performance
    const finance = grantData.finance || []
    const evidence = grantData.evidence || []
    return `GRANT REPORT — ${p.grant_name} (${p.donor})
Reporting Month: ${p.reporting_month}
Covered Districts: ${p.covered_districts}
Report Status: ${p.report_status}
Risk Status: ${p.risk_status}

PERFORMANCE
PBL Completion: ${pct(p.pbl_completion_rate)} (${p.schools_completed_pbl}/${p.sampled_school_records} schools)
Evidence Submission: ${pct(p.evidence_submission_rate)} (${p.schools_with_evidence} schools)
Enrollment: ${p.total_enrollment?.toLocaleString()}
Attendance: ${pct(p.attendance_rate)}

FINANCE
${finance.map((f: any) => `${f.budget_line}: ${pct(f.cumulative_utilization_rate)} utilized — ${f.finance_note}`).join('\n')}

MILESTONES
${p.milestone_summary}

EVIDENCE ASSETS
${evidence.map((e: any) => `[${e.record_type}] ${e.title} — ${e.district} (${e.reporting_month})`).join('\n')}

${narrative ? `AI NARRATIVE\n${narrative}` : ''}`
  }

  const p = grantData?.performance
  const finance: any[] = grantData?.finance || []
  const evidence: any[] = grantData?.evidence || []

  return (
    <div className="min-h-screen bg-surface">
      <Navbar />

      <div className="bg-[#1A1A2E] text-white px-6 py-6">
        <div className="max-w-5xl mx-auto">
          <h1 className="text-2xl font-bold font-display">Grant Reporting Assistant</h1>
          <p className="text-white/50 text-sm mt-0.5 font-display">Select a grant and month to build a report-ready section</p>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-6 space-y-6">

        {/* Selection */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted mb-3 font-display">Select Grant & Month</p>
          <div className="flex flex-wrap gap-3 items-end">
            <div>
              <label className="block text-xs text-muted mb-1 font-display">Grant</label>
              <select
                value={grantId} onChange={e => setGrantId(e.target.value)}
                className="border border-gray-200 rounded-lg px-3 py-2 text-sm font-display bg-white focus:outline-none focus:ring-2 focus:ring-[#00B4D8] min-w-[240px]"
              >
                <option value="">Select a grant…</option>
                {grants.map((g: any) => (
                  <option key={g.grant_id} value={g.grant_id}>{g.grant_name} ({g.donor})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-muted mb-1 font-display">Reporting Month</label>
              <select
                value={month} onChange={e => setMonth(e.target.value)}
                className="border border-gray-200 rounded-lg px-3 py-2 text-sm font-display bg-white focus:outline-none focus:ring-2 focus:ring-[#00B4D8]"
              >
                <option value="">Select month…</option>
                {months.map((m: string) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <button
              onClick={handleFetch}
              disabled={!grantId || !month}
              className="px-5 py-2 rounded-lg bg-[#0F3460] text-white text-sm font-display hover:bg-[#16213E] disabled:opacity-40 transition-colors"
            >
              Load Report Data
            </button>
          </div>
        </div>

        {loading && <div className="text-center py-12 text-muted font-display">Loading grant data…</div>}

        {p && !loading && (
          <>
            {/* Fact Panel */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-5">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-lg font-bold font-display text-ink">{p.grant_name}</h2>
                  <p className="text-sm text-muted font-display">{p.donor} · {p.covered_districts}</p>
                </div>
                <div className="text-right">
                  <RiskBadge status={p.risk_status} size="md" />
                  <p className="text-xs text-muted mt-1 font-display">{p.report_status}</p>
                </div>
              </div>

              {/* Performance metrics */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-muted mb-3 font-display">Performance Metrics</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    { label: 'PBL Completion', value: pct(p.pbl_completion_rate), sub: `${p.schools_completed_pbl}/${p.sampled_school_records} schools` },
                    { label: 'Evidence Rate', value: pct(p.evidence_submission_rate), sub: `${p.schools_with_evidence} schools` },
                    { label: 'Attendance', value: pct(p.attendance_rate), sub: `${p.total_attendance?.toLocaleString()} students` },
                    { label: 'Total Enrollment', value: p.total_enrollment?.toLocaleString(), sub: 'across covered districts' },
                  ].map(kpi => (
                    <div key={kpi.label} className="rounded-lg border border-gray-100 p-3 bg-gray-50">
                      <p className="text-xs text-muted font-display uppercase tracking-wider">{kpi.label}</p>
                      <p className="text-2xl font-bold font-mono text-ink mt-0.5">{kpi.value}</p>
                      <p className="text-xs text-muted mt-0.5 font-display">{kpi.sub}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Finance */}
              {finance.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-muted mb-3 font-display">Finance Utilization</p>
                  <div className="space-y-2">
                    {finance.map((f: any, i: number) => (
                      <div key={i} className="flex items-center gap-3">
                        <span className="text-sm font-display text-ink w-48 shrink-0">{f.budget_line}</span>
                        <div className="flex-1 bg-gray-100 rounded-full h-2">
                          <div
                            className="h-2 rounded-full bg-[#0F3460] transition-all"
                            style={{ width: `${Math.min(f.cumulative_utilization_rate * 100, 100)}%` }}
                          />
                        </div>
                        <span className="text-sm font-mono text-ink w-12 text-right">{pct(f.cumulative_utilization_rate)}</span>
                        <span className="text-xs text-muted font-display">{f.finance_note}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Milestones */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-muted mb-2 font-display">Milestones</p>
                <div className="text-sm font-display text-ink bg-gray-50 rounded-lg p-3 border border-gray-100">
                  {p.milestone_summary?.split(' | ').map((m: string, i: number) => {
                    const [label, status] = m.split(': ')
                    return (
                      <div key={i} className="flex items-center gap-2 py-1">
                        <span className={`text-xs font-mono ${status?.trim() === 'Completed' ? 'text-green-600' : 'text-orange-500'}`}>
                          {status?.trim() === 'Completed' ? '✓' : '⚠'}
                        </span>
                        <span className="text-muted">{label}:</span>
                        <span className="font-medium">{status}</span>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Evidence */}
              {evidence.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-muted mb-3 font-display">Evidence Assets</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {evidence.map((e: any) => (
                      <div key={e.record_id} className="border border-gray-100 rounded-lg p-3 bg-gray-50 flex gap-3">
                        <div className={`w-8 h-8 rounded flex items-center justify-center shrink-0 text-sm ${e.record_type === 'image' ? 'bg-blue-100 text-blue-600' : 'bg-amber-100 text-amber-600'}`}>
                          {e.record_type === 'image' ? '🖼' : '📄'}
                        </div>
                        <div>
                          <p className="text-sm font-medium font-display text-ink">{e.title}</p>
                          <p className="text-xs text-muted font-display mt-0.5">{e.district} · {e.reporting_month}</p>
                          <p className="text-xs text-muted font-mono mt-0.5">{e.file_name}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Narrative Generation */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold font-display text-ink">Grant Report Section</h3>
                <div className="flex gap-2">
                  {narrative && (
                    <button
                      onClick={handleCopy}
                      className="text-sm px-4 py-1.5 rounded-lg border border-gray-200 font-display hover:bg-gray-50 transition-colors"
                    >
                      {copied ? '✓ Copied!' : 'Copy Report'}
                    </button>
                  )}
                  <button
                    onClick={handleGenerate}
                    disabled={genLoading}
                    className="text-sm px-4 py-1.5 rounded-lg bg-[#0F3460] text-white font-display hover:bg-[#16213E] transition-colors disabled:opacity-60"
                  >
                    {genLoading ? 'Generating…' : '✦ Generate Report Section'}
                  </button>
                </div>
              </div>

              {!narrative && !genLoading && (
                <div className="text-center py-8 text-muted font-display text-sm border border-dashed border-gray-200 rounded-lg">
                  Click "Generate Report Section" to produce a narrative using the computed facts above.
                  <br />
                  <span className="text-xs mt-1 block text-gray-400">The report will cite only facts shown in the Fact Panel — no hallucination.</span>
                </div>
              )}

              {genLoading && (
                <div className="text-center py-8 text-muted font-display text-sm">
                  Generating narrative from computed facts…
                </div>
              )}

              {narrative && (
                <div>
                  <div className="border border-[#00B4D8]/30 rounded-lg p-5 bg-[#00B4D8]/5 mb-3">
                    <p className="text-xs font-mono text-[#00B4D8] uppercase tracking-wider mb-2">AI-Generated · Sources: computed metrics, finance, milestones, evidence</p>
                    <p className="text-sm font-display text-ink leading-relaxed">{narrative}</p>
                  </div>
                  <p className="text-xs text-muted font-display">
                    ⚠ This narrative is generated from the fact panel above. Verify before external submission.
                    All data is synthetic and for assessment use only.
                  </p>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
