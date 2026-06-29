'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

export default function Navbar() {
  const path = usePathname()
  const links = [
    { href: '/dashboard', label: 'Program Review' },
    { href: '/grant-report', label: 'Grant Reporting' },
  ]
  return (
    <nav className="bg-[#1A1A2E] text-white px-6 py-0 flex items-center justify-between h-14 shadow-lg">
      <div className="flex items-center gap-2">
        <span className="text-[#00B4D8] font-bold text-lg font-display tracking-tight">PBL</span>
        <span className="text-white/70 font-display text-sm">Program Intelligence</span>
      </div>
      <div className="flex items-center gap-1">
        {links.map(l => (
          <Link
            key={l.href}
            href={l.href}
            className={`px-4 py-4 text-sm font-medium font-display border-b-2 transition-colors ${
              path.startsWith(l.href)
                ? 'border-[#00B4D8] text-white'
                : 'border-transparent text-white/60 hover:text-white hover:border-white/30'
            }`}
          >
            {l.label}
          </Link>
        ))}
      </div>
      <div className="text-xs text-white/40 font-mono">Mantra4Change · Synthetic Data</div>
    </nav>
  )
}
