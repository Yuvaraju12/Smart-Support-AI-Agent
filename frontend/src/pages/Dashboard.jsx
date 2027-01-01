
import {
  MessageSquare,
  CheckCircle,
  Timer,
  ShieldCheck,
  Activity,
  Wrench
} from 'lucide-react'

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts'

import StatCard from '../components/StatCard'

export default function Dashboard({
  executions = [],
  online = false
}) {
  const completed = executions.filter(
    item => item.status === 'completed'
  )

  const successRate = executions.length
    ? `${((completed.length / executions.length) * 100).toFixed(1)}%`
    : '—'

  const timed = completed.filter(
    item => Number.isFinite(item.time)
  )

  const averageTime = timed.length
    ? `${(
        timed.reduce((sum, item) => sum + item.time, 0)
        / timed.length
      ).toFixed(2)}s`
    : '—'

  const chartData = timed.slice(-10).map((item, index) => ({
    name: `Request ${index + 1}`,
    latency: item.time
  }))

  return (
    <div className="p-6 lg:p-8 space-y-8">

      {/* Dashboard Header */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>
          <p className="text-indigo-400 text-sm mb-2">
            SMART SUPPORT AI
          </p>

          <h1 className="text-3xl font-bold">
            Dashboard Overview
          </h1>

          <p className="text-slate-400 mt-2">
            Monitor your AI agent performance and activity.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 px-4 py-3 rounded-xl">

          <span className={`w-2 h-2 rounded-full ${
            online ? 'bg-green-400' : 'bg-red-400'
          }`} />

          <span className="text-sm">
            {online ? 'Backend online' : 'Backend offline'}
          </span>

        </div>

      </div>

      {/* Statistics Cards */}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">

        <StatCard
          title="Total Requests"
          value={executions.length}
          icon={MessageSquare}
          color="#818cf8"
          description="Requests in this session"
        />

        <StatCard
          title="Success Rate"
          value={successRate}
          icon={CheckCircle}
          color="#4ade80"
          description="Completed API requests"
        />

        <StatCard
          title="Average Latency"
          value={averageTime}
          icon={Timer}
          color="#38bdf8"
          description="Average execution time"
        />

        <StatCard
          title="Pending Approvals"
          value="—"
          icon={ShieldCheck}
          color="#fbbf24"
          description="Approval API not connected"
        />

      </div>

      {/* Analytics Chart */}

      <section className="bg-[#151e30] border border-slate-800 rounded-2xl p-6">

        <div className="flex items-center gap-3 mb-2">
          <Activity className="text-indigo-400" />
          <h2 className="text-lg font-semibold">
            Agent Performance
          </h2>
        </div>

        <p className="text-sm text-slate-400 mb-6">
          Response latency for recent requests
        </p>

        {chartData.length ? (

          <ResponsiveContainer width="100%" height={280}>

            <AreaChart data={chartData}>

              <defs>
                <linearGradient id="latencyFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#818cf8" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#818cf8" stopOpacity={0} />
                </linearGradient>
              </defs>

              <CartesianGrid
                stroke="#334155"
                strokeDasharray="3 3"
                vertical={false}
              />

              <XAxis
                dataKey="name"
                stroke="#94a3b8"
                fontSize={11}
              />

              <YAxis
                stroke="#94a3b8"
                unit="s"
                fontSize={12}
              />

              <Tooltip
                contentStyle={{
                  background: '#101727',
                  border: '1px solid #334155',
                  borderRadius: '12px'
                }}
              />

              <Area
                type="monotone"
                dataKey="latency"
                stroke="#818cf8"
                strokeWidth={3}
                fill="url(#latencyFill)"
              />

            </AreaChart>

          </ResponsiveContainer>

        ) : (

          <div className="h-64 flex flex-col items-center justify-center text-slate-500 gap-3">
            <Activity size={42} />
            <p>No execution data yet</p>
            <small>Send a message to your AI assistant.</small>
          </div>

        )}

      </section>

      {/* Recent Executions */}

      <section className="bg-[#151e30] border border-slate-800 rounded-2xl p-6">

        <h2 className="text-lg font-semibold mb-6">
          Recent Executions
        </h2>

        {executions.length === 0 ? (

          <div className="text-center text-slate-500 py-10">
            No agent executions recorded yet.
          </div>

        ) : (

          <div className="overflow-x-auto">

            <table className="w-full text-left text-sm">

              <thead className="text-slate-400 border-b border-slate-700">
                <tr>
                  <th className="p-3">Request</th>
                  <th className="p-3">Tools</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Latency</th>
                </tr>
              </thead>

              <tbody>

                {executions.slice(-5).reverse().map((item, index) => (

                  <tr
                    key={item.id || index}
                    className="border-b border-slate-800 hover:bg-slate-800/40"
                  >

                    <td className="p-3">
                      {item.question}
                    </td>

                    <td className="p-3 text-indigo-300">
                      <div className="flex items-center gap-2">
                        <Wrench size={14} />
                        {item.tools?.join(', ') || 'None'}
                      </div>
                    </td>

                    <td className={`p-3 ${
                      item.status === 'completed'
                        ? 'text-green-400'
                        : 'text-red-400'
                    }`}>
                      {item.status}
                    </td>

                    <td className="p-3 text-slate-400">
                      {Number.isFinite(item.time)
                        ? `${item.time}s`
                        : '—'}
                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        )}

      </section>

    </div>
  )
}
