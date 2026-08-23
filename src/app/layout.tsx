import type { Metadata, Viewport } from 'next'
import { Inter, Poppins } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })
const poppins = Poppins({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-poppins',
})

export const metadata: Metadata = {
  title: {
    default: 'PULSE — The web changes. Scrapers break. PULSE heals.',
    template: '%s · PULSE',
  },
  description:
    'A reliability layer for web data. PULSE detects extraction breakage, triggers Bright Data AI self-healing, and refuses to trust any repair until the recovered data re-passes validation.',
  applicationName: 'PULSE',
  openGraph: {
    title: 'PULSE — The web changes. Scrapers break. PULSE heals.',
    description:
      'Detect the break. Heal the collector. Prove the recovery. A reliability layer for web data, powered by Bright Data.',
    type: 'website',
    images: ['/og.jpg'],
  },
}

export const viewport: Viewport = {
  themeColor: '#050607',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`${inter.variable} ${poppins.variable}`}>
      <body
        style={{
          margin: 0,
          background: '#000',
          overflowX: 'hidden',
        }}
      >
        {children}
      </body>
    </html>
  )
}