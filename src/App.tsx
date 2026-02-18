import './App.css'
import { ThemeProvider } from './context/ThemeContext'
import { ThemeToggle } from './components/ThemeToggle'

function App() {
  return (
    <ThemeProvider>
      <div className="min-h-screen bg-gradient-to-br from-slate-100 via-slate-50 to-slate-100 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 transition-colors duration-200">
        <header className="p-6">
          <div className="flex items-center justify-between max-w-7xl mx-auto">
            <div className="flex-1" />
            <div className="text-center flex-1">
              <h1 className="text-4xl font-bold text-slate-900 dark:text-white">
                OpenClaw Session Monitor
              </h1>
              <p className="text-slate-600 dark:text-slate-400 mt-2">
                Real-time visualization of active OpenClaw sessions
              </p>
            </div>
            <div className="flex-1 flex justify-end">
              <ThemeToggle />
            </div>
          </div>
        </header>
        <main className="container mx-auto px-4 py-8">
          <div className="grid gap-4">
            <div className="bg-white/50 dark:bg-slate-800/50 rounded-lg p-6 border border-slate-200 dark:border-slate-700 transition-colors duration-200">
              <p className="text-slate-700 dark:text-slate-300 text-center">
                Session visualization coming soon...
              </p>
            </div>
          </div>
        </main>
      </div>
    </ThemeProvider>
  )
}

export default App
