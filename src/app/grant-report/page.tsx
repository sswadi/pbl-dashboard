'use client'

import { useState, useEffect } from 'react'
import Navbar from '@/components/Navbar'
import RiskBadge from '@/components/RiskBadge'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine, Legend } from 'recharts'

const pct = (n: number) => n == null ? '—' : `${Math.min(n * 100, 100).toFixed(1)}%`

function ContribBar({ label, value, total, color }: { label: string, value: number, total: number, color: string }) {
  const width = total > 0 ? Math.min((value / total) * 100, 100) : 0
  return (
    <div className="flex items-center gap-3 py-1">
      <span className="text-xs font-display text-muted w-36 shrink-0">{label}</span>
      <div className="flex-1 bg-gray-100 rounded-full h-2">
        <div className="h-2 rounded-full transition-all" style={{ width: `${width}%`, backgroundColor: color }} />
      </div>
      <span className="text-xs font-mono w-12 text-right" style={{ color }}>{pct(value / (total || 1))}</span>
      <span className="text-xs text-muted font-display">{value} of {total}</span>
    </div>
  )
}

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
    if (!grantId) return
    setLoading(true)
    setNarrative('')
    const params = new URLSearchParams({ grant_id: grantId })
    if (month && month !== 'all') params.set('month', month)
    else params.set('month', 'all')
    const res = await fetch(`/api/grants?${params}`)
    const json = await res.json()
    setGrantData(json)
    setLoading(false)
  }

  const handleGenerate = async () => {
    if (!grantData?.performance) return
    setGenLoading(true)
    const p = grantData.performance
    const facts = { ...p, finance: grantData.finance || [], evidence: grantData.evidence || [] }
    const res = await fetch('/api/narrative', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'grant', facts }),
    })
    const json = await res.json()
    setNarrative(json.narrative || json.error || 'Error')
    setGenLoading(false)
  }

  const handleCopy = () => {
    if (!grantData?.performance) return
    const p = grantData.performance
    const text = `GRANT REPORT — ${p.grant_name} (${p.donor})
Period: ${p.reporting_month} | Districts: ${p.covered_districts}
Status: ${p.risk_status} | Report: ${p.report_status}

PERFORMANCE
PBL Completion: ${pct(p.pbl_completion_rate)} (${p.schools_completed_pbl}/${p.sampled_school_records} schools)
Evidence: ${pct(p.evidence_submission_rate)} (${p.schools_with_evidence} schools)
Attendance: ${pct(p.attendance_rate)}
Enrollment: ${p.total_enrollment?.toLocaleString()}

FINANCE
${(grantData.finance || []).map((f: any) => `${f.budget_line}: ${pct(f.cumulative_utilization_rate)} utilized — ${f.finance_note}`).join('\n')}

MILESTONES
${p.milestone_summary}

${narrative ? `AI NARRATIVE\n${narrative}` : ''}`
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const p = grantData?.performance
  const finance: any[] = grantData?.finance || []
  const evidence: any[] = grantData?.evidence || []
  const allPerf: any[] = grantData?.allPerf || []

  // Trend data across months
  const trendData = allPerf.map((ap: any) => ({
    month: ap.reporting_month.replace('2025-', ''),
    completion: parseFloat((ap.pbl_completion_rate * 100).toFixed(1)),
    evidence: parseFloat((ap.evidence_submission_rate * 100).toFixed(1)),
    attendance: parseFloat((ap.attendance_rate * 100).toFixed(1)),
  }))

  return (
    <div className="min-h-screen bg-surface">
      <Navbar />

      <div className="bg-[#1A1A2E] text-white px-6 py-5">
        <div className="max-w-5xl mx-auto">
          <h1 className="text-2xl font-bold font-display">Grant Reporting Assistant</h1>
          <p className="text-white/50 text-sm mt-0.5 font-display">Select a grant and month to build a report-ready section</p>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-6 space-y-5">

        {/* Selection */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted mb-3 font-display">Select Grant & Month</p>
          <div className="flex flex-wrap gap-3 items-end">
            <div>
              <label className="block text-xs text-muted mb-1 font-display">Grant</label>
              <select value={grantId} onChange={e => setGrantId(e.target.value)}
                className="border border-gray-200 rounded-lg px-3 py-2 text-sm font-display bg-white focus:outline-none focus:ring-2 focus:ring-[#00B4D8] min-w-[240px]">
                <option value="">Select a grant…</option>
                {grants.map((g: any) => (
                  <option key={g.grant_id} value={g.grant_id}>{g.grant_name} ({g.donor})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-muted mb-1 font-display">Reporting Month</label>
              <select value={month} onChange={e => setMonth(e.target.value)}
                className="border border-gray-200 rounded-lg px-3 py-2 text-sm font-display bg-white focus:outline-none focus:ring-2 focus:ring-[#00B4D8]">
                <option value="all">All Months</option>
                {months.map((m: string) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <button onClick={handleFetch} disabled={!grantId}
              className="px-5 py-2 rounded-lg bg-[#0F3460] text-white text-sm font-display hover:bg-[#16213E] disabled:opacity-40 transition-colors">
              Load Report Data
            </button>
          </div>
        </div>

        {loading && <div className="text-center py-12 text-muted font-display">Loading grant data…</div>}

        {p && !loading && (
          <>
            {/* Grant header */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h2 className="text-lg font-bold font-display text-ink">{p.grant_name}</h2>
                  <p className="text-sm text-muted font-display">{p.donor} · {p.covered_districts}</p>
                  <p className="text-xs text-muted font-display mt-0.5">{p.reporting_month}</p>
                </div>
                <div className="text-right">
                  <RiskBadge status={p.risk_status} size="md" />
                  <p className="text-xs text-muted mt-1 font-display">{p.report_status}</p>
                </div>
              </div>

              {/* KPI grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
                {[
                  { label: 'PBL Completion', value: pct(p.pbl_completion_rate), sub: `${p.schools_completed_pbl} of ${p.sampled_school_records} schools` },
                  { label: 'Evidence Rate', value: pct(p.evidence_submission_rate), sub: `${p.schools_with_evidence} schools` },
                  { label: 'Attendance', value: pct(p.attendance_rate), sub: 'weighted avg' },
                  { label: 'Enrollment', value: p.total_enrollment?.toLocaleString(), sub: 'total students' },
                ].map(k => (
                  <div key={k.label} className="rounded-lg border border-gray-100 p-3 bg-gray-50">
                    <p className="text-xs text-muted font-display uppercase tracking-wider">{k.label}</p>
                    <p className="text-2xl font-bold font-mono text-ink mt-0.5">{k.value}</p>
                    <p className="text-xs text-muted mt-0.5 font-display">{k.sub}</p>
                  </div>
                ))}
              </div>

              {/* What contributed to these numbers */}
              <div className="border-t border-gray-100 pt-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted mb-3 font-display">
                  What contributed to these percentages
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted font-display mb-2">PBL Completion ({pct(p.pbl_completion_rate)})</p>
                    <ContribBar label="Schools completed PBL" value={p.schools_completed_pbl} total={p.sampled_school_records} color="#0F3460" />
                    <ContribBar label="Schools did NOT complete" value={p.sampled_school_records - p.schools_completed_pbl} total={p.sampled_school_records} color="#EF4444" />
                  </div>
                  <div>
                    <p className="text-xs text-muted font-display mb-2">Evidence Submission ({pct(p.evidence_submission_rate)})</p>
                    <ContribBar label="Submitted evidence" value={p.schools_with_evidence} total={p.sampled_school_records} color="#00B4D8" />
                    <ContribBar label="Missing evidence" value={p.sampled_school_records - p.schools_with_evidence} total={p.sampled_school_records} color="#F97316" />
                    <p className="text-xs text-muted font-display mt-1">
                      Note: {p.schools_completed_pbl - p.schools_with_evidence > 0
                        ? `${p.schools_completed_pbl - p.schools_with_evidence} schools completed PBL but did not submit evidence`
                        : 'All schools that completed PBL submitted evidence'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Trend across months */}
              {trendData.length > 1 && (
                <div className="border-t border-gray-100 pt-4 mt-4">
                  <p className="text-xs font-semibold uppercase tracking-widest text-muted mb-3 font-display">
                    Trend across reporting months
                  </p>
                  <ResponsiveContainer width="100%" height={160}>
                    <LineChart data={trendData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 10 }} domain={[0, 100]} unit="%" />
                      <ReferenceLine y={75} stroke="#22C55E" strokeDasharray="4 2" label={{ value: '75%', position: 'right', fontSize: 9, fill: '#22C55E' }} />
                      <Tooltip formatter={(v: any) => `${v}%`} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line type="monotone" dataKey="completion" name="PBL Completion %" stroke="#0F3460" strokeWidth={2} dot={{ r: 4 }} />
                      <Line type="monotone" dataKey="evidence" name="Evidence %" stroke="#00B4D8" strokeWidth={2} dot={{ r: 4 }} />
                      <Line type="monotone" dataKey="attendance" name="Attendance %" stroke="#22C55E" strokeWidth={2} dot={{ r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Monthly breakdown table — shown in "all months" view */}
              {p.monthlyBreakdown && (
                <div className="border-t border-gray-100 pt-4 mt-4">
                  <p className="text-xs font-semibold uppercase tracking-widest text-muted mb-3 font-display">Month-by-Month Breakdown</p>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-100">
                        {['Month', 'PBL Completion', 'Evidence Rate', 'Attendance', 'Risk', 'Report Status'].map(h => (
                          <th key={h} className="text-left py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {p.monthlyBreakdown.map((mb: any) => (
                        <tr key={mb.month} className="border-b border-gray-50">
                          <td className="py-2 px-3 font-mono text-xs">{mb.month}</td>
                          <td className="py-2 px-3 font-mono text-xs">{pct(mb.pbl_completion_rate)}</td>
                          <td className="py-2 px-3 font-mono text-xs">{pct(mb.evidence_submission_rate)}</td>
                          <td className="py-2 px-3 font-mono text-xs">{pct(mb.attendance_rate)}</td>
                          <td className="py-2 px-3"><RiskBadge status={mb.risk_status} /></td>
                          <td className="py-2 px-3 text-xs font-display text-muted">{mb.report_status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Finance */}
            {finance.length > 0 && (
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted mb-4 font-display">Finance Utilization</p>
                <div className="space-y-3">
                  {finance.map((f: any, i: number) => (
                    <div key={i}>
                      <div className="flex items-center gap-3 mb-1">
                        <span className="text-sm font-display text-ink w-44 shrink-0">{f.budget_line}</span>
                        <div className="flex-1 bg-gray-100 rounded-full h-2.5">
                          <div className="h-2.5 rounded-full transition-all"
                            style={{ width: `${Math.min(f.cumulative_utilization_rate * 100, 100)}%`, backgroundColor: f.cumulative_utilization_rate >= 0.9 ? '#22C55E' : f.cumulative_utilization_rate >= 0.6 ? '#00B4D8' : '#F59E0B' }} />
                        </div>
                        <span className="text-sm font-mono text-ink w-12 text-right">{pct(f.cumulative_utilization_rate)}</span>
                        <span className="text-xs text-muted font-display w-28">{f.finance_note}</span>
                      </div>
                      <p className="text-xs text-muted font-display ml-44 pl-3">
                        {f.cumulative_utilized_units} of {f.approved_budget_units} units used this month
                      </p>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted font-display mt-3 border-t border-gray-100 pt-3">
                  What drives utilization: each budget line shows cumulative spend vs approved. Green = fully/near utilized. Amber = lagging.
                </p>
              </div>
            )}

            {/* Milestones */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-muted mb-3 font-display">Milestones</p>
              {p.milestone_summary?.split(' | ').map((m: string, i: number) => {
                const [label, status] = m.split(': ')
                const done = status?.trim() === 'Completed'
                return (
                  <div key={i} className={`flex items-start gap-3 py-2 border-b border-gray-50 last:border-0`}>
                    <span className={`text-base mt-0.5 ${done ? 'text-green-500' : 'text-orange-400'}`}>{done ? '✓' : '⚠'}</span>
                    <div>
                      <p className="text-sm font-display text-ink font-medium">{label}</p>
                      <p className={`text-xs font-mono mt-0.5 ${done ? 'text-green-600' : 'text-orange-500'}`}>{status}</p>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Evidence assets */}
            {evidence.length > 0 && (
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted mb-3 font-display">Evidence Assets ({evidence.length})</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {evidence.map((e: any) => (
                    <div key={e.record_id} className="border border-gray-100 rounded-lg p-3 bg-gray-50 flex gap-3">
                      <div className={`w-9 h-9 rounded flex items-center justify-center shrink-0 ${e.record_type === 'image' ? 'bg-blue-100 text-blue-600' : 'bg-amber-100 text-amber-600'}`}>
                        {e.record_type === 'image' ? '🖼' : '📄'}
                      </div>
                      <div>
                        <p className="text-sm font-medium font-display text-ink">{e.title}</p>
                        <p className="text-xs text-muted font-display">{e.district} · {e.reporting_month}</p>
                        <p className="text-xs text-muted font-mono mt-0.5">{e.file_name}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Narrative */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold font-display text-ink">Report Section</h3>
                <div className="flex gap-2">
                  {narrative && (
                    <button onClick={handleCopy}
                      className="text-sm px-4 py-1.5 rounded-lg border border-gray-200 font-display hover:bg-gray-50">
                      {copied ? '✓ Copied!' : 'Copy Report'}
                    </button>
                  )}
                  <button onClick={handleGenerate} disabled={genLoading}
                    className="text-sm px-4 py-1.5 rounded-lg bg-[#0F3460] text-white font-display hover:bg-[#16213E] disabled:opacity-60">
                    {genLoading ? 'Generating…' : '✦ Generate Report Section'}
                  </button>
                </div>
              </div>
              {!narrative && !genLoading && (
                <div className="text-center py-8 text-muted font-display text-sm border border-dashed border-gray-200 rounded-lg">
                  Click "Generate Report Section" to produce a narrative from the facts above.
                  <br /><span className="text-xs text-gray-400 mt-1 block">AI only cites facts shown in this panel — no hallucination.</span>
                </div>
              )}
              {narrative && (
                <div>
                  <div className="border border-[#00B4D8]/30 rounded-lg p-5 bg-[#00B4D8]/5 mb-3">
                    <p className="text-xs font-mono text-[#00B4D8] uppercase tracking-wider mb-2">AI-Generated · Sources: metrics, finance, milestones, evidence</p>
                    <p className="text-sm font-display text-ink leading-relaxed">{narrative}</p>
                  </div>
                  <p className="text-xs text-muted font-display">⚠ Verify against fact panel before external submission. All data is synthetic.</p>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
