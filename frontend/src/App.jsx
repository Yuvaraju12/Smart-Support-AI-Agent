import { useState, useEffect } from 'react'

import {
  Bot,
  LayoutDashboard,
  MessageSquare,
  ShieldCheck,
  Activity
} from 'lucide-react'

import Dashboard from './pages/Dashboard'
import Chat from './pages/Chat'
import Approvals from './pages/Approvals'
import { checkHealth } from './services/api'

export default function App() {

  const [page, setPage] = useState('dashboard')
  const [online, setOnline] = useState(false)
  const [executions, setExecutions] = useState([])

  // Backend health monitoring
  useEffect(() => {

    let active = true

    async function verifyBackend() {
      try {
        const status = await checkHealth()

        if (active) {
          setOnline(status)
        }
      } catch {
        if (active) {
          setOnline(false)
        }
      }
    }

    verifyBackend()

    const interval = setInterval(
      verifyBackend,
      10000
    )

    return () => {
      active = false
      clearInterval(interval)
    }

  }, [])

  // Store execution metrics
  function handleExecution(execution) {

    setExecutions(previous => [
      ...previous,
      execution
    ])

  }

  const navigation = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard
    },
    {
      id: 'chat',
      label: 'AI Assistant',
      icon: MessageSquare
    },
    {
      id: 'approvals',
      label: 'Approvals',
      icon: ShieldCheck
    }
  ]

  return (

    <div className="flex h-dvh overflow-hidden bg-[#090e1a] text-slate-100">

      {/* Sidebar */}

      <aside className="w-16 md:w-64 shrink-0 bg-[#111827] border-r border-slate-800 flex flex-col p-3 md:p-5">

        <div className="flex items-center gap-3 mb-10">

          <div className="bg-indigo-600 p-3 rounded-xl">
            <Bot size={24} />
          </div>

          <div className="hidden md:block">

            <h1 className="font-bold">
              Smart Support
            </h1>

            <p className="text-xs text-slate-400">
              Agentic AI Platform
            </p>

          </div>

        </div>

        <p className="hidden md:block text-xs tracking-widest text-slate-500 mb-4">
          WORKSPACE
        </p>

        <nav className="space-y-3">

          {navigation.map(item => (

            <button
              key={item.id}
              onClick={() => setPage(item.id)}
              title={item.label}
              aria-label={item.label}
              aria-current={
                page === item.id ? 'page' : undefined
              }
              className={`w-full flex items-center gap-3 p-3 rounded-xl transition-colors ${
                page === item.id
                  ? 'bg-indigo-600/20 text-indigo-300'
                  : 'text-slate-400 hover:bg-slate-800'
              }`}
            >

              <item.icon size={20} />

              <span className="hidden md:block">
                {item.label}
              </span>

            </button>

          ))}

        </nav>

        {/* Security information */}

        <div className="hidden md:block mt-10 border border-slate-700 rounded-xl p-4">

          <ShieldCheck
            className="text-indigo-400 mb-3"
            size={24}
          />

          <p className="text-sm font-medium">
            Controlled AI Execution
          </p>

          <p className="text-xs text-slate-400 mt-2">
            Secure tools and approval workflows
          </p>

        </div>

        {/* Sidebar footer */}

        <div className="mt-auto hidden md:block">

          <div className="flex items-center gap-2 text-xs text-slate-400">

            <Activity size={16} />

            LangGraph + FastAPI

          </div>

          <p className="text-xs text-slate-500 mt-2">
            Smart Support AI · V2.0
          </p>

        </div>

      </aside>

      {/* Main Workspace */}

      <main className="flex-1 min-w-0 min-h-0 overflow-hidden">

        {/* Dashboard */}

        {page === 'dashboard' && (

          <div className="h-full overflow-y-auto">

            <Dashboard
              executions={executions}
              online={online}
            />

          </div>

        )}

        {/* AI Assistant */}

        <div className={
          page === 'chat'
            ? 'h-full'
            : 'hidden'
        }>

          <Chat
            online={online}
            onExecution={handleExecution}
          />

        </div>

        {/* Human Approvals */}

        {page === 'approvals' && (

          <div className="h-full overflow-y-auto">

            <Approvals />

          </div>

        )}

      </main>

    </div>

  )

}
