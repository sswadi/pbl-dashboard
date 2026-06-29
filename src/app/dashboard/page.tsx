'use client'

import { useState, useEffect, useCallback } from 'react'
import Navbar from '@/components/Navbar'
import KpiCard from '@/components/KpiCard'
import RiskBadge from '@/components/RiskBadge'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, LineChart, Line, Legend
} from 'recharts'

const pct = (n: number) => `${(n * 100).toFixed(1)}%`
const RISK_COLORS: Record<string, string> = {
  'On Track': '#22C55E',
  'Behind': '#F59E0B',
  'At Risk': '#F97316',
  'Critical': '#EF4444',
}

export default function DashboardPage() {
  const [month, setMonth] = useState('2025-09')
  const [district, setDistrict] = useState('')
  const [block, setBlock] = useState('')
  const [grade, setGrade] = useState('')
  const [subject, setSubject] = useState('')
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [summaryOpen, setSummaryOpen] = useState(false)
  const [narrative, setNarrative] = useState('')
  const [genLoading, setGenLoading] = useState(false)

  const fetchData = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ month })
    if (district) params.set('district', district)
    if (block) params.set('block', block)
    if (grade) params.set('grade', grade)
    if (subject) params.set('subject', subject)
    const res = await fetch(`/api/metrics?${params}`)
    const json = await res.json()
    setData(json)
    setLoading(false)
  }, [month, district, block, grade, subject])

  useEffect(() => { fetchData() }, [fetchData])

  const handleGenNarrative = async () => {
    if (!data) return
    setGenLoading(true)
    const distPerf = data.districtPerf || []
    const facts = {
      month,
      ...data.metrics,
      topDistricts: distPerf.slice(0, 2).map((d: any) => d.name).join(', '),
      lowDistricts: [...distPerf].reverse().slice(0, 2).map((d: any) => d.name).join(', '),
    }
    const res = await fetch('/api/narrative', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'program', facts }),
    })
    const json = await res.json()
    setNarrative(json.narrative || json.error || 'Failed to generate')
    setGenLoading(false)
  }

  const m = data?.metrics
  const mom = data?.mom || []
  const participationMom = mom.find((x: any) => x.metric === 'Participation Rate')
  const evidenceMom = mom.find((x: any) => x.metric === 'Evidence Rate')
  const attendanceMom = mom.find((x: any) => x.metric === 'Attendance Rate')

  const districtPerf: any[] = data?.districtPerf || []
  const blockPerf: any[] = data?.blockPerf || []
  const rows: any[] = data?.rows || []
  const filters = data?.filters || {}

  const riskChartData = m ? Object.entries(m.riskBreakdown).map(([k, v]) => ({
    name: k, value: v, color: RISK_COLORS[k]
  })) : []

  const distBarData = districtPerf.map(d => ({
    name: d.name.replace('District ', 'D'),
    participation: parseFloat((d.participationRate * 100).toFixed(1)),
    evidence: parseFloat((d.evidenceRate * 100).toFixed(1)),
    attendance: parseFloat((d.avgAttendanceRate * 100).toFixed(1)),
  }))

  return (
    <div className="min-h-screen bg-surface">
      <Navbar />

      {/* Header */}
      <div className="bg-[#1A1A2E] text-white px-6 py-6">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-2xl font-bold font-display">Program Review Dashboard</h1>
          <p className="text-white/50 text-sm mt-0.5 font-display">
            PBL implementation intelligence · July – September 2025
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">

        {/* Filters */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted mb-3 font-display">Filters</p>
          <div className="flex flex-wrap gap-3">
            <select
              value={month} onChange={e => setMonth(e.target.value)}
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm font-display bg-white focus:outline-none focus:ring-2 focus:ring-[#00B4D8]"
            >
              {(filters.months || ['2025-07', '2025-08', '2025-09']).map((m: string) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>

            <select
              value={district} onChange={e => { setDistrict(e.target.value); setBlock('') }}
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm font-display bg-white focus:outline-none focus:ring-2 focus:ring-[#00B4D8]"
            >
              <option value="">All Districts</option>
              {(filters.districts || []).map((d: string) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>

            <select
              value={block} onChange={e => setBlock(e.target.value)}
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm font-display bg-white focus:outline-none focus:ring-2 focus:ring-[#00B4D8]"
            >
              <option value="">All Blocks</option>
              {(filters.blocks || []).filter((b: string) => !district || b.includes(district)).map((b: string) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>

            <select
              value={grade} onChange={e => setGrade(e.target.value)}
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm font-display bg-white focus:outline-none focus:ring-2 focus:ring-[#00B4D8]"
            >
              <option value="">All Grades</option>
              <option value="Class 6">Class 6</option>
              <option value="Class 7">Class 7</option>
              <option value="Class 8">Class 8</option>
            </select>

            <select
              value={subject} onChange={e => setSubject(e.target.value)}
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm font-display bg-white focus:outline-none focus:ring-2 focus:ring-[#00B4D8]"
            >
              <option value="">All Subjects</option>
              <option value="Math">Math</option>
              <option value="Science">Science</option>
            </select>

            {(district || block || grade || subject) && (
              <button
                onClick={() => { setDistrict(''); setBlock(''); setGrade(''); setSubject('') }}
                className="text-sm text-[#00B4D8] hover:underline font-display"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="text-center py-20 text-muted font-display">Loading data…</div>
        ) : (
          <>
            {/* KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <KpiCard
                label="Total Schools"
                value={m?.totalSchools ?? 0}
                accent
              />
              <KpiCard
                label="Participating Schools"
                value={pct(m?.participationRate ?? 0)}
                sub={`${m?.participatingSchools} of ${m?.totalSchools} schools`}
                delta={participationMom?.delta}
                deltaLabel="vs prev month"
              />
              <KpiCard
                label="Evidence Submitted"
                value={pct(m?.evidenceRate ?? 0)}
                sub={`${m?.evidenceSchools} schools`}
                delta={evidenceMom?.delta}
                deltaLabel="vs prev month"
              />
              <KpiCard
                label="Attendance Rate"
                value={pct(m?.attendanceRate ?? 0)}
                sub={`${m?.totalAttendance?.toLocaleString()} / ${m?.totalEnrollment?.toLocaleString()}`}
                delta={attendanceMom?.delta}
                deltaLabel="vs prev month"
              />
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Risk breakdown */}
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                <h3 className="text-sm font-semibold font-display text-ink mb-4">Risk Distribution</h3>
                <div className="grid grid-cols-2 gap-3">
                  {riskChartData.map(r => (
                    <div key={r.name} className="flex items-center justify-between rounded-lg p-3 border" style={{ borderColor: r.color + '40', backgroundColor: r.color + '10' }}>
                      <span className="text-sm font-display" style={{ color: r.color }}>{r.name}</span>
                      <span className="text-xl font-bold font-mono" style={{ color: r.color }}>{r.value as number}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* District bar chart */}
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                <h3 className="text-sm font-semibold font-display text-ink mb-4">District Comparison (%)</h3>
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={distBarData} barSize={14}>
                    <XAxis dataKey="name" tick={{ fontSize: 11, fontFamily: 'IBM Plex Mono' }} />
                    <YAxis tick={{ fontSize: 10 }} domain={[0, 100]} />
                    <Tooltip formatter={(v: any) => `${v}%`} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="participation" name="Participation" fill="#0F3460" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="evidence" name="Evidence" fill="#00B4D8" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="attendance" name="Attendance" fill="#22C55E" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* District Performance Table */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
              <h3 className="text-sm font-semibold font-display text-ink mb-4">District Performance</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100">
                      <th className="text-left py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">District</th>
                      <th className="text-right py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">Schools</th>
                      <th className="text-right py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">Participation</th>
                      <th className="text-right py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">Evidence</th>
                      <th className="text-right py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">Attendance</th>
                      <th className="text-right py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {districtPerf.map((d, i) => (
                      <tr key={d.name} className={`border-b border-gray-50 ${i === 0 ? 'bg-green-50/40' : districtPerf.length > 1 && i === districtPerf.length - 1 ? 'bg-red-50/30' : ''}`}>
                        <td className="py-2.5 px-3 font-medium font-display">{d.name}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-muted">{d.totalSchools}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{pct(d.participationRate)}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{pct(d.evidenceRate)}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{pct(d.avgAttendanceRate)}</td>
                        <td className="py-2.5 px-3 text-right"><RiskBadge status={d.riskStatus} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {districtPerf.length > 1 && (
                <div className="mt-3 flex gap-4 text-xs text-muted font-display">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-green-100 inline-block"></span> Highest performing</span>
                  <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-red-50 inline-block"></span> Needs follow-up</span>
                </div>
              )}
            </div>

            {/* Block Performance Table */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
              <h3 className="text-sm font-semibold font-display text-ink mb-4">Block Performance</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100">
                      <th className="text-left py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">Block</th>
                      <th className="text-right py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">Schools</th>
                      <th className="text-right py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">Participation</th>
                      <th className="text-right py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">Evidence</th>
                      <th className="text-right py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">Avg Attendance</th>
                      <th className="text-right py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {blockPerf.map((b, i) => (
                      <tr key={b.name} className="border-b border-gray-50">
                        <td className="py-2.5 px-3 font-medium font-display">{b.name}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-muted">{b.totalSchools}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{pct(b.participationRate)}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{pct(b.evidenceRate)}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{pct(b.avgAttendanceRate)}</td>
                        <td className="py-2.5 px-3 text-right"><RiskBadge status={b.riskStatus} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* School-level table */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
              <h3 className="text-sm font-semibold font-display text-ink mb-4">School-Level View ({rows.length} schools)</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100">
                      <th className="text-left py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">School</th>
                      <th className="text-left py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">District</th>
                      <th className="text-left py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">Block</th>
                      <th className="text-center py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">PBL</th>
                      <th className="text-center py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">Evidence</th>
                      <th className="text-right py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">Attendance</th>
                      <th className="text-right py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">Risk</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r: any) => (
                      <tr key={r.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                        <td className="py-2 px-3 font-display">
                          <div>{r.school_name}</div>
                          <div className="text-xs text-muted font-mono">{r.school_code}</div>
                        </td>
                        <td className="py-2 px-3 text-muted font-display text-xs">{r.district}</td>
                        <td className="py-2 px-3 text-muted font-display text-xs">{r.block.split(' - ')[1]}</td>
                        <td className="py-2 px-3 text-center">
                          <span className={`text-xs font-mono ${r.pbl_conducted === 'Yes' ? 'text-green-600' : 'text-red-400'}`}>
                            {r.pbl_conducted === 'Yes' ? '✓' : '✗'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-center">
                          <span className={`text-xs font-mono ${r.evidence_submitted === 'Yes' ? 'text-green-600' : 'text-red-400'}`}>
                            {r.evidence_submitted === 'Yes' ? '✓' : '✗'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-xs">{pct(r.attendance_rate)}</td>
                        <td className="py-2 px-3 text-right"><RiskBadge status={r.risk_status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Monthly Review Summary */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold font-display text-ink">Monthly Review Summary</h3>
                <div className="flex gap-2">
                  <button
                    onClick={() => setSummaryOpen(!summaryOpen)}
                    className="text-sm px-4 py-1.5 rounded-lg border border-gray-200 font-display hover:bg-gray-50 transition-colors"
                  >
                    {summaryOpen ? 'Hide' : 'Show'} Deterministic Summary
                  </button>
                  <button
                    onClick={handleGenNarrative}
                    disabled={genLoading}
                    className="text-sm px-4 py-1.5 rounded-lg bg-[#0F3460] text-white font-display hover:bg-[#16213E] transition-colors disabled:opacity-60"
                  >
                    {genLoading ? 'Generating…' : '✦ Generate AI Narrative'}
                  </button>
                </div>
              </div>

              {summaryOpen && data?.summary && (
                <pre className="text-xs font-mono bg-gray-50 rounded-lg p-4 whitespace-pre-wrap text-ink border border-gray-100 mb-4">
                  {data.summary}
                </pre>
              )}

              {narrative && (
                <div className="border border-[#00B4D8]/30 rounded-lg p-4 bg-[#00B4D8]/5">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs font-mono text-[#00B4D8] uppercase tracking-wider">AI Narrative · Based on computed facts</span>
                  </div>
                  <p className="text-sm font-display text-ink leading-relaxed">{narrative}</p>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
