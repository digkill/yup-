import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'YupMessager',
  description: 'Modern messaging platform',
  icons: {
    icon: '/logo-icon.svg',
    shortcut: '/logo-icon.svg',
    apple: '/logo-icon.svg',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <div className="min-h-screen flex flex-col">
          <div className="flex-1 flex flex-col">{children}</div>
          <footer className="w-full border-t bg-white text-center text-xs text-gray-600 py-3">
            Все права защищены. Разработано компанией MediaRise (mediarise.ru / mediarise.org), 2025.
          </footer>
        </div>
      </body>
    </html>
  )
}
