import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { geist, pixelFont } from './fonts'
import './globals.css'

export const metadata: Metadata = {
  title: 'DevOps Office · Boards em pixel art',
  description: 'Visualize os boards do Azure DevOps como um escritório em pixel art: times, estados e work items ganham vida.',
  applicationName: 'DevOps Office',
  authors: [{ name: 'Kyronex', url: 'https://kyronex.com.br' }],
  creator: 'Kyronex',
  publisher: 'Kyronex',
}

export const viewport: Viewport = {
  themeColor: '#0e1a3a',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="pt-BR" className={`${geist.variable} ${pixelFont.variable} bg-background`}>
      <body className="font-sans antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
