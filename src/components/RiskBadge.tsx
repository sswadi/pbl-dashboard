'use client'

type RiskStatus = 'On Track' | 'Behind' | 'At Risk' | 'Critical'

const classMap: Record<RiskStatus, string> = {
  'On Track': 'bg-green-100 text-green-800 border border-green-200',
  'Behind': 'bg-amber-100 text-amber-800 border border-amber-200',
  'At Risk': 'bg-orange-100 text-orange-800 border border-orange-200',
  'Critical': 'bg-red-100 text-red-800 border border-red-200',
}

export default function RiskBadge({ status, size = 'sm' }: { status: string; size?: 'sm' | 'md' }) {
  const cls = classMap[status as RiskStatus] ?? 'bg-gray-100 text-gray-800 border border-gray-200'
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium font-mono ${cls} ${size === 'md' ? 'text-sm px-3 py-1' : ''}`}>
      {status}
    </span>
  )
}
