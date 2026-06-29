'use client'

import { useState, useEffect, useCallback } from 'react'
import Navbar from '@/components/Navbar'
import KpiCard from '@/components/KpiCard'
import RiskBadge from '@/components/RiskBadge'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend, CartesianGrid, ReferenceLine
} from 'recharts'

const pct = (n: number) => n == null ? '—' : `${Math.min(n * 100, 100).toFixed(1)}%`
const RISK_COLORS: Record<string, string> = {
  'On Track': '#22C55E', 'Behind': '#F59E0B', 'At Risk': '#F97316', 'Critical': '#EF4444',
}
const RISK_ORDER = ['On Track', 'Behind', 'At Risk', 'Critical']
type SortDir = 'asc' | 'desc'

function SortableHeader({ label, field, sort, onSort }: {
  label: string, field: string,
  sort: { field: string, dir: SortDir },
  onSort: (f: string) => void
}) {
  const active = sort.field === field
  return (
    <th className="text-right py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display cursor-pointer select-none hover:text-ink whitespace-nowrap"
      onClick={() => onSort(field)}>
      {label} {active ? (sort.dir === 'asc' ? '↑' : '↓') : <span className="text-gray-300">↕</span>}
    </th>
  )
}

function sortRows<T>(rows: T[], field: string, dir: SortDir): T[] {
  return [...rows].sort((a: any, b: any) => {
    const av = a[field] ?? 0, bv = b[field] ?? 0
    return dir === 'asc' ? av - bv : bv - av
  })
}

// Contribution pill — shows "what makes up this number"
function ContribPill({ label, value, color }: { label: string, value: string, color: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-display px-2 py-0.5 rounded-full border"
      style={{ borderColor: color + '40', backgroundColor: color + '10', color }}>
      <span className="font-semibold">{value}</span>
      <span className="text-xs opacity-70">{label}</span>
    </span>
  )
}

export default function DashboardPage() {
  const [month, setMonth] = useState('2025-09')
  const [district, setDistrict] = useState('')
  const [block, setBlock] = useState('')
  const [grade, setGrade] = useState('')
  const [subject, setSubject] = useState('')
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [activeRisk, setActiveRisk] = useState<string | null>(null)
  const [drillDistrict, setDrillDistrict] = useState<string | null>(null)
  const [drillBlock, setDrillBlock] = useState<string | null>(null)
  const [distSort, setDistSort] = useState<{ field: string, dir: SortDir }>({ field: 'avgAttendanceRate', dir: 'desc' })
  const [blockSort, setBlockSort] = useState<{ field: string, dir: SortDir }>({ field: 'avgAttendanceRate', dir: 'desc' })
  const [schoolSort, setSchoolSort] = useState<{ field: string, dir: SortDir }>({ field: 'attendance_rate', dir: 'desc' })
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
  useEffect(() => { setDrillDistrict(null); setDrillBlock(null); setActiveRisk(null) }, [month, district, block])

  const toggleSort = (setter: any) => (field: string) => {
    setter((prev: any) => ({ field, dir: prev.field === field && prev.dir === 'desc' ? 'asc' : 'desc' }))
  }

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
  const filters = data?.filters || {}
  const allRows: any[] = data?.rows || []
  const districtPerf: any[] = data?.districtPerf || []
  const blockPerf: any[] = data?.blockPerf || []
  const monthTrends: any[] = data?.monthTrends || []

  // Risk filter
  const filterByRisk = (rows: any[], riskField = 'riskStatus') =>
    activeRisk ? rows.filter((r: any) => r[riskField] === activeRisk) : rows

  const visibleDistricts = filterByRisk(districtPerf)
  const visibleBlocks = filterByRisk(
    drillDistrict ? blockPerf.filter((b: any) => b.name.startsWith(drillDistrict)) : blockPerf
  )
  const visibleSchools = allRows.filter((r: any) => {
    if (activeRisk && r.risk_status !== activeRisk) return false
    if (drillDistrict && r.district !== drillDistrict) return false
    if (drillBlock && r.block !== drillBlock) return false
    return true
  })

  const sortedDistricts = sortRows(visibleDistricts, distSort.field, distSort.dir)
  const sortedBlocks = sortRows(visibleBlocks, blockSort.field, blockSort.dir)
  const sortedSchools = sortRows(visibleSchools, schoolSort.field, schoolSort.dir)

  // Chart data
  const distBarData = districtPerf.map(d => ({
    name: d.name.replace('District ', 'D'),
    fullName: d.name,
    participation: parseFloat((d.participationRate * 100).toFixed(1)),
    evidence: parseFloat((d.evidenceRate * 100).toFixed(1)),
    attendance: parseFloat((d.avgAttendanceRate * 100).toFixed(1)),
    faded: activeRisk ? d.riskStatus !== activeRisk : false,
  }))

  // Line chart — use monthTrends when "all", otherwise build from MoM
  const trendData = month === 'all' && monthTrends.length > 0
    ? monthTrends.map(t => ({
        month: t.month.replace('2025-', ''),
        participation: parseFloat((t.participationRate * 100).toFixed(1)),
        evidence: parseFloat((t.evidenceRate * 100).toFixed(1)),
        attendance: parseFloat((t.attendanceRate * 100).toFixed(1)),
      }))
    : (() => {
        if (!m) return []
        const momMap: any = {}
        mom.forEach((x: any) => { momMap[x.metric] = x })
        const prevP = momMap['Participation Rate'] ? m.participationRate - momMap['Participation Rate'].delta : null
        const prevE = momMap['Evidence Rate'] ? m.evidenceRate - momMap['Evidence Rate'].delta : null
        const prevA = momMap['Attendance Rate'] ? m.attendanceRate - momMap['Attendance Rate'].delta : null
        const prevLabel = month === '2025-09' ? 'Aug' : month === '2025-08' ? 'Jul' : null
        const currLabel = month === '2025-09' ? 'Sep' : month === '2025-08' ? 'Aug' : 'Jul'
        const pts = []
        if (prevLabel && prevP !== null) pts.push({ month: prevLabel, participation: parseFloat((prevP * 100).toFixed(1)), evidence: prevE !== null ? parseFloat((prevE * 100).toFixed(1)) : null, attendance: prevA !== null ? parseFloat((prevA * 100).toFixed(1)) : null })
        pts.push({ month: currLabel, participation: parseFloat((m.participationRate * 100).toFixed(1)), evidence: parseFloat((m.evidenceRate * 100).toFixed(1)), attendance: parseFloat((m.attendanceRate * 100).toFixed(1)) })
        return pts
      })()

  const getStoryLine = () => {
    if (!m) return ''
    if (drillBlock) {
      const s = visibleSchools
      const onT = s.filter((r: any) => r.risk_status === 'On Track').length
      return `${drillBlock.split(' - ')[1] || drillBlock}: ${s.length} schools · ${onT} on track · ${s.length - onT} need attention`
    }
    if (drillDistrict) {
      const db2 = blockPerf.filter(b => b.name.startsWith(drillDistrict))
      const best = db2[0], worst = db2[db2.length - 1]
      return `${drillDistrict}: ${db2.length} blocks · Best: ${best?.name?.split(' - ')[1]} (${pct(best?.avgAttendanceRate)}) · Needs work: ${worst?.name?.split(' - ')[1]} (${pct(worst?.avgAttendanceRate)})`
    }
    const crit = m.riskBreakdown['Critical'] || 0
    const atRisk = m.riskBreakdown['At Risk'] || 0
    return `${pct(m.participationRate)} of ${m.totalSchools} schools participated · Attendance avg ${pct(m.attendanceRate)} · ${crit + atRisk} schools need follow-up${activeRisk ? ` · Showing: ${activeRisk} only` : ''}`
  }

  const riskCounts = m ? RISK_ORDER.map(r => ({ status: r, count: m.riskBreakdown[r] || 0 })) : []

  return (
    <div className="min-h-screen bg-surface">
      <Navbar />

      <div className="bg-[#1A1A2E] text-white px-6 py-5">
        <div className="max-w-7xl mx-auto flex items-end justify-between flex-wrap gap-2">
          <div>
            <h1 className="text-2xl font-bold font-display">Program Review Dashboard</h1>
            <p className="text-white/50 text-sm mt-0.5 font-display">PBL implementation intelligence · July – September 2025</p>
          </div>
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-sm font-display text-white/60">
            <button className={`hover:text-white transition-colors ${!drillDistrict ? 'text-[#00B4D8]' : ''}`}
              onClick={() => { setDrillDistrict(null); setDrillBlock(null) }}>All Districts</button>
            {drillDistrict && <><span>›</span>
              <button className={`hover:text-white transition-colors ${drillDistrict && !drillBlock ? 'text-[#00B4D8]' : ''}`}
                onClick={() => setDrillBlock(null)}>{drillDistrict}</button></>}
            {drillBlock && <><span>›</span><span className="text-[#00B4D8]">{drillBlock.split(' - ')[1]}</span></>}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6 space-y-5">

        {/* Filters */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted mb-3 font-display">Filters</p>
          <div className="flex flex-wrap gap-4 items-end">
            {/* Month with All option */}
            <div>
              <label className="block text-xs text-muted mb-1 font-display">Month</label>
              <select value={month} onChange={e => setMonth(e.target.value)}
                className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm font-display bg-white focus:outline-none focus:ring-2 focus:ring-[#00B4D8]">
                <option value="all">All Months</option>
                {(filters.months || ['2025-07','2025-08','2025-09']).map((m: string) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-muted mb-1 font-display">District</label>
              <select value={district} onChange={e => { setDistrict(e.target.value); setBlock('') }}
                className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm font-display bg-white focus:outline-none focus:ring-2 focus:ring-[#00B4D8]">
                <option value="">All Districts</option>
                {(filters.districts || []).map((d: string) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-muted mb-1 font-display">Block</label>
              <select value={block} onChange={e => setBlock(e.target.value)}
                className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm font-display bg-white focus:outline-none focus:ring-2 focus:ring-[#00B4D8]">
                <option value="">All Blocks</option>
                {(filters.blocks || []).filter((b: string) => !district || b.includes(district.replace('District ', ''))).map((b: string) => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-muted mb-1 font-display">Grade</label>
              <select value={grade} onChange={e => setGrade(e.target.value)}
                className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm font-display bg-white focus:outline-none focus:ring-2 focus:ring-[#00B4D8]">
                <option value="">All Grades</option>
                <option value="Class 6">Class 6</option>
                <option value="Class 7">Class 7</option>
                <option value="Class 8">Class 8</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-muted mb-1 font-display">Subject</label>
              <select value={subject} onChange={e => setSubject(e.target.value)}
                className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm font-display bg-white focus:outline-none focus:ring-2 focus:ring-[#00B4D8]">
                <option value="">All Subjects</option>
                <option value="Math">Math</option>
                <option value="Science">Science</option>
              </select>
            </div>
            {(district || block || grade || subject) && (
              <button onClick={() => { setDistrict(''); setBlock(''); setGrade(''); setSubject('') }}
                className="text-sm text-[#00B4D8] hover:underline font-display self-end pb-1.5">Clear ×</button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="text-center py-20 text-muted font-display">Loading data…</div>
        ) : (
          <>
            {/* Story line */}
            <div className="bg-[#0F3460]/8 border border-[#0F3460]/20 rounded-lg px-4 py-2.5 flex items-center gap-2">
              <span className="text-[#00B4D8]">●</span>
              <p className="text-sm font-display text-[#0F3460] font-medium">{getStoryLine()}</p>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <KpiCard label="Total Schools" value={m?.totalSchools ?? 0} accent />
              <KpiCard label="Participation" value={pct(m?.participationRate ?? 0)}
                sub={`${m?.participatingSchools} of ${m?.totalSchools} schools`}
                delta={participationMom?.delta} deltaLabel="vs prev month" />
              <KpiCard label="Evidence Submitted" value={pct(m?.evidenceRate ?? 0)}
                sub={`${m?.evidenceSchools} schools submitted`}
                delta={evidenceMom?.delta} deltaLabel="vs prev month" />
              <KpiCard label="Attendance Rate" value={pct(m?.attendanceRate ?? 0)}
                sub={`weighted avg · ${m?.totalSchools} schools`}
                delta={attendanceMom?.delta} deltaLabel="vs prev month" />
            </div>

            {/* Attendance contribution explainer */}
            {m?.attendanceBreakdown && (
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm px-5 py-3">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted mb-2 font-display">
                  What drives the {pct(m.attendanceRate)} attendance rate
                </p>
                <div className="flex flex-wrap gap-2 items-center">
                  <ContribPill
                    label={`schools on track (avg ${pct(m.attendanceBreakdown.avgOnTrack)})`}
                    value={String(m.attendanceBreakdown.onTrackSchools)}
                    color="#22C55E"
                  />
                  <span className="text-muted text-xs font-display">+</span>
                  <ContribPill
                    label={`schools below threshold (avg ${pct(m.attendanceBreakdown.avgBelowThreshold)})`}
                    value={String(m.attendanceBreakdown.belowThresholdSchools)}
                    color="#F97316"
                  />
                  <span className="text-xs text-muted font-display ml-2">
                    → If below-threshold schools reached 75%, overall rate would be ~{pct(
                      m.attendanceBreakdown.onTrackSchools > 0
                        ? (m.attendanceBreakdown.onTrackSchools * m.attendanceBreakdown.avgOnTrack + m.attendanceBreakdown.belowThresholdSchools * 0.75) / m.totalSchools
                        : 0.75
                    )}
                  </span>
                </div>
              </div>
            )}

            {/* Risk Distribution — clickable */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-sm font-semibold font-display text-ink">Risk Distribution</h3>
                {activeRisk && (
                  <button onClick={() => setActiveRisk(null)}
                    className="text-xs text-[#00B4D8] hover:underline font-display">Clear filter ×</button>
                )}
              </div>
              <p className="text-xs text-muted font-display mb-3">Click a status to filter all charts and tables below · based on school attendance rate</p>
              <div className="grid grid-cols-4 gap-3">
                {riskCounts.map(r => (
                  <button key={r.status}
                    onClick={() => setActiveRisk(activeRisk === r.status ? null : r.status)}
                    className={`flex items-center justify-between rounded-xl p-4 border-2 transition-all cursor-pointer text-left ${
                      activeRisk === r.status ? 'scale-105 shadow-md' :
                      activeRisk && activeRisk !== r.status ? 'opacity-35' : 'hover:shadow-sm'
                    }`}
                    style={{
                      borderColor: activeRisk === r.status ? RISK_COLORS[r.status] : RISK_COLORS[r.status] + '40',
                      backgroundColor: RISK_COLORS[r.status] + (activeRisk === r.status ? '18' : '08'),
                    }}>
                    <div>
                      <p className="text-xs font-display font-semibold" style={{ color: RISK_COLORS[r.status] }}>{r.status}</p>
                      <p className="text-xs text-muted font-display mt-0.5">≥{r.status === 'On Track' ? '75%' : r.status === 'Behind' ? '60%' : r.status === 'At Risk' ? '35%' : '<35%'}</p>
                    </div>
                    <span className="text-3xl font-bold font-mono" style={{ color: RISK_COLORS[r.status] }}>{r.count}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                <h3 className="text-sm font-semibold font-display text-ink mb-1">District Comparison</h3>
                <p className="text-xs text-muted font-display mb-3">Click a bar to drill into that district's blocks</p>
                <ResponsiveContainer width="100%" height={190}>
                  <BarChart data={distBarData} barSize={12} onClick={(e) => {
                    if (e?.activePayload?.[0]?.payload?.fullName) {
                      setDrillDistrict(e.activePayload[0].payload.fullName); setDrillBlock(null)
                    }
                  }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fontFamily: 'IBM Plex Mono' }} />
                    <YAxis tick={{ fontSize: 10 }} domain={[0, 100]} unit="%" />
                    <ReferenceLine y={75} stroke="#22C55E" strokeDasharray="4 2" label={{ value: '75%', position: 'right', fontSize: 9, fill: '#22C55E' }} />
                    <Tooltip formatter={(v: any) => `${v}%`} labelFormatter={(_l, p) => p?.[0]?.payload?.fullName || _l} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="participation" name="Participation %" fill="#0F3460" radius={[3,3,0,0]}
                      opacity={activeRisk ? 0.4 : 1} />
                    <Bar dataKey="evidence" name="Evidence %" fill="#00B4D8" radius={[3,3,0,0]}
                      opacity={activeRisk ? 0.4 : 1} />
                    <Bar dataKey="attendance" name="Attendance %" fill="#22C55E" radius={[3,3,0,0]}
                      opacity={activeRisk ? 0.4 : 1} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                <h3 className="text-sm font-semibold font-display text-ink mb-1">
                  {month === 'all' ? 'All-Month Trend (Jul–Sep)' : 'Month-over-Month Trend'}
                </h3>
                <p className="text-xs text-muted font-display mb-3">
                  {month === 'all' ? 'How key metrics moved across the 3-month program' : 'Change from previous month'}
                </p>
                <ResponsiveContainer width="100%" height={190}>
                  <LineChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 10 }} domain={[0, 100]} unit="%" />
                    <ReferenceLine y={75} stroke="#22C55E" strokeDasharray="4 2" />
                    <Tooltip formatter={(v: any) => `${v}%`} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="participation" name="Participation %" stroke="#0F3460" strokeWidth={2} dot={{ r: 4 }} />
                    <Line type="monotone" dataKey="evidence" name="Evidence %" stroke="#00B4D8" strokeWidth={2} dot={{ r: 4 }} />
                    <Line type="monotone" dataKey="attendance" name="Attendance %" stroke="#22C55E" strokeWidth={2} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* DISTRICT TABLE */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-sm font-semibold font-display text-ink">
                  District Performance
                  {activeRisk && <span className="ml-2 text-xs font-normal text-muted">· {activeRisk} only</span>}
                </h3>
                <p className="text-xs text-muted font-display">Click a row to drill into blocks →</p>
              </div>
              <p className="text-xs text-muted font-display mb-3">Hover "what contributed" column for breakdown · sort by any number column</p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100">
                      <th className="text-left py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">District</th>
                      <SortableHeader label="Schools" field="totalSchools" sort={distSort} onSort={toggleSort(setDistSort)} />
                      <SortableHeader label="Participation" field="participationRate" sort={distSort} onSort={toggleSort(setDistSort)} />
                      <SortableHeader label="Evidence" field="evidenceRate" sort={distSort} onSort={toggleSort(setDistSort)} />
                      <SortableHeader label="Attendance" field="avgAttendanceRate" sort={distSort} onSort={toggleSort(setDistSort)} />
                      <th className="text-left py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">Contributed by</th>
                      <th className="text-right py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedDistricts.map((d, i) => (
                      <tr key={d.name}
                        className={`border-b border-gray-50 cursor-pointer hover:bg-blue-50/40 transition-colors ${i === 0 && !activeRisk ? 'bg-green-50/40' : ''}`}
                        onClick={() => { setDrillDistrict(d.name); setDrillBlock(null) }}>
                        <td className="py-2.5 px-3 font-medium font-display">
                          <div className="flex items-center gap-1.5">{d.name} <span className="text-xs text-[#00B4D8]">→</span></div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">{d.totalSchools}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{pct(d.participationRate)}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{pct(d.evidenceRate)}</td>
                        <td className="py-2.5 px-3 text-right font-mono">{pct(d.avgAttendanceRate)}</td>
                        <td className="py-2.5 px-3">
                          <div className="flex flex-wrap gap-1">
                            <ContribPill label="participated" value={d.participationContrib.split(' of ')[0]} color="#0F3460" />
                            <ContribPill label="evidence" value={d.evidenceContrib.split(' of ')[0]} color="#00B4D8" />
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right"><RiskBadge status={d.riskStatus} /></td>
                      </tr>
                    ))}
                    {sortedDistricts.length === 0 && (
                      <tr><td colSpan={7} className="py-6 text-center text-muted font-display text-sm">No districts match this filter</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* BLOCK TABLE — shown when drilling into a district */}
            {drillDistrict && (
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="text-sm font-semibold font-display text-ink">
                    Blocks in {drillDistrict}
                    {activeRisk && <span className="ml-2 text-xs font-normal text-muted">· {activeRisk} only</span>}
                  </h3>
                  <button onClick={() => { setDrillDistrict(null); setDrillBlock(null) }}
                    className="text-xs text-[#00B4D8] hover:underline font-display">← All districts</button>
                </div>

                {/* Block mini bar */}
                <div className="my-3">
                  <ResponsiveContainer width="100%" height={110}>
                    <BarChart data={sortedBlocks.map(b => ({
                      name: b.name.split(' - ')[1] || b.name, fullName: b.name,
                      participation: parseFloat((b.participationRate * 100).toFixed(1)),
                      evidence: parseFloat((b.evidenceRate * 100).toFixed(1)),
                      attendance: parseFloat((b.avgAttendanceRate * 100).toFixed(1)),
                    }))} barSize={18} onClick={(e) => {
                      if (e?.activePayload?.[0]?.payload?.fullName) setDrillBlock(e.activePayload[0].payload.fullName)
                    }}>
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 9 }} domain={[0, 100]} unit="%" width={30} />
                      <ReferenceLine y={75} stroke="#22C55E" strokeDasharray="3 2" />
                      <Tooltip formatter={(v: any) => `${v}%`} />
                      <Bar dataKey="participation" name="Part%" fill="#0F3460" radius={[2,2,0,0]} />
                      <Bar dataKey="evidence" name="Evid%" fill="#00B4D8" radius={[2,2,0,0]} />
                      <Bar dataKey="attendance" name="Att%" fill="#22C55E" radius={[2,2,0,0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-100">
                        <th className="text-left py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">Block</th>
                        <SortableHeader label="Schools" field="totalSchools" sort={blockSort} onSort={toggleSort(setBlockSort)} />
                        <SortableHeader label="Participation" field="participationRate" sort={blockSort} onSort={toggleSort(setBlockSort)} />
                        <SortableHeader label="Evidence" field="evidenceRate" sort={blockSort} onSort={toggleSort(setBlockSort)} />
                        <SortableHeader label="Attendance" field="avgAttendanceRate" sort={blockSort} onSort={toggleSort(setBlockSort)} />
                        <th className="text-left py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">Contributed by</th>
                        <th className="text-right py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedBlocks.map(b => (
                        <tr key={b.name}
                          className="border-b border-gray-50 cursor-pointer hover:bg-blue-50/40 transition-colors"
                          onClick={() => setDrillBlock(b.name)}>
                          <td className="py-2.5 px-3 font-medium font-display">
                            <div className="flex items-center gap-1.5">{b.name.split(' - ')[1] || b.name} <span className="text-xs text-[#00B4D8]">→</span></div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">{b.totalSchools}</td>
                          <td className="py-2.5 px-3 text-right font-mono">{pct(b.participationRate)}</td>
                          <td className="py-2.5 px-3 text-right font-mono">{pct(b.evidenceRate)}</td>
                          <td className="py-2.5 px-3 text-right font-mono">{pct(b.avgAttendanceRate)}</td>
                          <td className="py-2.5 px-3">
                            <div className="flex flex-wrap gap-1">
                              <ContribPill label="participated" value={b.participationContrib.split(' of ')[0]} color="#0F3460" />
                              <ContribPill label="evidence" value={b.evidenceContrib.split(' of ')[0]} color="#00B4D8" />
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right"><RiskBadge status={b.riskStatus} /></td>
                        </tr>
                      ))}
                      {sortedBlocks.length === 0 && (
                        <tr><td colSpan={7} className="py-6 text-center text-muted font-display text-sm">No blocks match this filter</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* SCHOOL TABLE */}
            {(drillBlock || drillDistrict || activeRisk) && (
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="text-sm font-semibold font-display text-ink">
                    Schools{drillBlock ? ` · ${drillBlock.split(' - ')[1]}` : drillDistrict ? ` · ${drillDistrict}` : ''}
                    {activeRisk && <span className="ml-2 text-xs font-normal text-muted">· {activeRisk} only</span>}
                    <span className="ml-1 text-xs font-normal text-muted">({sortedSchools.length})</span>
                  </h3>
                  {drillBlock && (
                    <button onClick={() => setDrillBlock(null)}
                      className="text-xs text-[#00B4D8] hover:underline font-display">← Blocks</button>
                  )}
                </div>
                <div className="overflow-x-auto mt-3">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-100">
                        <th className="text-left py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">School</th>
                        <th className="text-left py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">Block</th>
                        <th className="text-center py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">PBL</th>
                        <th className="text-center py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">Evidence</th>
                        <SortableHeader label="Enrollment" field="total_enrollment" sort={schoolSort} onSort={toggleSort(setSchoolSort)} />
                        <SortableHeader label="Attendance %" field="attendance_rate" sort={schoolSort} onSort={toggleSort(setSchoolSort)} />
                        <th className="text-left py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">What contributes</th>
                        <th className="text-right py-2 px-3 text-xs font-semibold text-muted uppercase tracking-wider font-display">Risk</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedSchools.map((r: any) => (
                        <tr key={r.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                          <td className="py-2 px-3 font-display">
                            <div className="font-medium">{r.school_name}</div>
                            <div className="text-xs text-muted font-mono">{r.school_code}</div>
                          </td>
                          <td className="py-2 px-3 text-muted font-display text-xs">{r.block?.split(' - ')[1]}</td>
                          <td className="py-2 px-3 text-center">
                            <span className={`text-sm ${r.pbl_conducted === 'Yes' ? 'text-green-600' : 'text-red-400'}`}>
                              {r.pbl_conducted === 'Yes' ? '✓' : '✗'}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-center">
                            <span className={`text-sm ${r.evidence_submitted === 'Yes' ? 'text-green-600' : 'text-red-400'}`}>
                              {r.evidence_submitted === 'Yes' ? '✓' : '✗'}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-xs">{r.total_enrollment?.toLocaleString()}</td>
                          <td className="py-2 px-3 text-right font-mono text-xs">{pct(r.attendance_rate)}</td>
                          <td className="py-2 px-3">
                            <div className="flex flex-wrap gap-1">
                              {r.pbl_conducted !== 'Yes' && <ContribPill label="no PBL" value="!" color="#EF4444" />}
                              {r.pbl_conducted === 'Yes' && r.evidence_submitted !== 'Yes' && <ContribPill label="no evidence" value="!" color="#F59E0B" />}
                              {r.subjects && <ContribPill label={r.subjects} value="" color="#64748B" />}
                            </div>
                          </td>
                          <td className="py-2 px-3 text-right"><RiskBadge status={r.risk_status} /></td>
                        </tr>
                      ))}
                      {sortedSchools.length === 0 && (
                        <tr><td colSpan={8} className="py-6 text-center text-muted font-display text-sm">No schools match this filter</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Monthly Review Summary */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold font-display text-ink">Monthly Review Summary</h3>
                <div className="flex gap-2">
                  <button onClick={() => setSummaryOpen(!summaryOpen)}
                    className="text-sm px-4 py-1.5 rounded-lg border border-gray-200 font-display hover:bg-gray-50 transition-colors">
                    {summaryOpen ? 'Hide' : 'Show'} Deterministic Summary
                  </button>
                  <button onClick={handleGenNarrative} disabled={genLoading}
                    className="text-sm px-4 py-1.5 rounded-lg bg-[#0F3460] text-white font-display hover:bg-[#16213E] transition-colors disabled:opacity-60">
                    {genLoading ? 'Generating…' : '✦ Generate AI Narrative'}
                  </button>
                </div>
              </div>
              {summaryOpen && data?.summary && (
                <pre className="text-xs font-mono bg-gray-50 rounded-lg p-4 whitespace-pre-wrap text-ink border border-gray-100 mb-4">{data.summary}</pre>
              )}
              {narrative && (
                <div className="border border-[#00B4D8]/30 rounded-lg p-4 bg-[#00B4D8]/5">
                  <p className="text-xs font-mono text-[#00B4D8] uppercase tracking-wider mb-2">AI Narrative · Based on computed facts only</p>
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
