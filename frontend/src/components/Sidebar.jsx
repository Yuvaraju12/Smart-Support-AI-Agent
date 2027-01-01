
import {
  Bot,
  LayoutDashboard,
  MessageSquare,
  Package,
  ShieldCheck,
  BarChart3,
  ScrollText,
  Settings,
  Activity
} from 'lucide-react'

import { NavLink } from 'react-router-dom'

const menu = [
  { name: 'Overview', path: '/', icon: LayoutDashboard },
  { name: 'AI Assistant', path: '/chat', icon: MessageSquare },
  { name: 'Orders', path: '/orders', icon: Package },
  { name: 'Approvals', path: '/approvals', icon: ShieldCheck },
  { name: 'Analytics', path: '/analytics', icon: BarChart3 },
  { name: 'Execution Logs', path: '/logs', icon: ScrollText },
  { name: 'Settings', path: '/settings', icon: Settings }
]

export default function Sidebar() {
  return (
    <aside className="w-64 bg-[#101727] border-r border-slate-800 p-5 flex flex-col min-h-screen">

      <div className="flex items-center gap-3 mb-10">
        <div className="bg-indigo-600 p-3 rounded-xl">
          <Bot size={26} />
        </div>

        <div>
          <h2 className="font-bold text-lg">
            Smart Support
          </h2>
          <p className="text-xs text-slate-400">
            Agentic AI Platform
          </p>
        </div>
      </div>

      <p className="text-xs text-slate-500 tracking-widest mb-4">
        WORKSPACE
      </p>

      <nav className="flex flex-col gap-2">
        {menu.map(item => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${
                isActive
                  ? 'bg-indigo-600/20 text-indigo-300'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`
            }
          >
            <item.icon size={19} />
            <span className="text-sm">{item.name}</span>
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto pt-8">
        <div className="border border-slate-700 rounded-xl p-4">
          <Activity size={20} className="text-indigo-400" />

          <p className="text-sm mt-3">
            Agentic AI Engine
          </p>

          <p className="text-xs text-slate-400 mt-2">
            LangGraph + Groq + FastAPI
          </p>
        </div>
      </div>

    </aside>
  )
}
