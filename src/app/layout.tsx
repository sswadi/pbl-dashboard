import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'PBL Program Intelligence',
  description: 'Program review and grant reporting for PBL implementation',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-surface">{children}</body>
    </html>
  )
}
