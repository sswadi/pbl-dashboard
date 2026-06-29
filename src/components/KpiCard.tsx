'use client'

interface KpiCardProps {
  label: string
  value: string | number
  sub?: string
  delta?: number
  deltaLabel?: string
  accent?: boolean
}

export default function KpiCard({ label, value, sub, delta, deltaLabel, accent }: KpiCardProps) {
  const hasDelta = delta !== undefined
  const up = (delta ?? 0) > 0
  const flat = delta === 0

  return (
    <div className={`rounded-xl p-5 border ${accent ? 'bg-[#0F3460] text-white border-[#0F3460]' : 'bg-white border-gray-200'} shadow-sm`}>
      <p className={`text-xs font-medium uppercase tracking-widest font-display ${accent ? 'text-blue-200' : 'text-muted'}`}>
        {label}
      </p>
      <p className={`mt-1 text-3xl font-bold font-display tabular-nums ${accent ? 'text-white' : 'text-ink'}`}>
        {value}
      </p>
      {sub && <p className={`text-xs mt-0.5 ${accent ? 'text-blue-200' : 'text-muted'}`}>{sub}</p>}
      {hasDelta && (
        <div className={`mt-2 flex items-center gap-1 text-xs font-mono ${flat ? 'text-gray-400' : up ? 'text-green-500' : 'text-red-400'}`}>
          <span>{flat ? '→' : up ? '↑' : '↓'}</span>
          <span>{flat ? 'No change' : `${up ? '+' : ''}${(delta! * 100).toFixed(1)}pp ${deltaLabel || 'vs prev month'}`}</span>
        </div>
      )}
    </div>
  )
}
