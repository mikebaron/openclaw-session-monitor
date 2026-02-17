import './App.css'

function App() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <header className="p-6">
        <h1 className="text-4xl font-bold text-white text-center">
          OpenClaw Session Monitor
        </h1>
        <p className="text-slate-400 text-center mt-2">
          Real-time visualization of active OpenClaw sessions
        </p>
      </header>
      <main className="container mx-auto px-4 py-8">
        <div className="grid gap-4">
          <div className="bg-slate-800/50 rounded-lg p-6 border border-slate-700">
            <p className="text-slate-300 text-center">
              Session visualization coming soon...
            </p>
          </div>
        </div>
      </main>
    </div>
  )
}

export default App
