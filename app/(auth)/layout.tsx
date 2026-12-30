import { StatusBar } from '@/components/patterns/StatusBar'

// Sign-in pages: no navigation, only the status bar (offline / test system)
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <StatusBar />
      <main id="main" className="grid flex-1 grid-cols-1">
        {children}
      </main>
    </div>
  )
}
