import { useEffect, useState } from 'react'
import { Activity, AlertTriangle, ShieldAlert, CheckCircle, Clock } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend
} from 'recharts'
import api from '../api'

const THREAT_COLORS = ['#f0444b', '#ffc928', '#a78bfa', '#21d6a1', '#4d8dce']

function StatCard({ icon: Icon, label, value, sub, iconColor, iconBackground }) {
  return (
    <Card className="min-h-[122px] border-[#20283a] bg-[#111729] shadow-[0_4px_18px_rgba(0,0,0,0.12)]">
      <CardContent className="pt-5 pb-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight text-white">{value}</p>
            {sub && <p className="mt-2 text-[11px] text-slate-500">{sub}</p>}
          </div>
          <div className={`rounded-xl p-2.5 ${iconBackground}`}>
            <Icon className={`h-5 w-5 ${iconColor}`} />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default function Dashboard() {
  const [summary, setSummary] = useState(null)
  const [trendData, setTrendData] = useState([])
  const [threatDistribution, setThreatDistribution] = useState([])
  const [recentIncidents, setRecentIncidents] = useState([])
  const [recentAlerts, setRecentAlerts] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      api.get('/dashboard/summary'),
      api.get('/dashboard/trends'),
      api.get('/dashboard/threat-distribution'),
      api.get('/incidents/'),
      api.get('/alerts/', { params: { limit: 5 } }),
    ])
      .then(([summaryResponse, trendsResponse, distributionResponse, incidentsResponse, alertsResponse]) => {
        setSummary(summaryResponse.data)
        setTrendData(Array.isArray(trendsResponse.data) ? trendsResponse.data : [])
        setThreatDistribution(
          (Array.isArray(distributionResponse.data) ? distributionResponse.data : [])
            .map((entry, index) => ({ ...entry, color: THREAT_COLORS[index % THREAT_COLORS.length] }))
        )
        setRecentIncidents(Array.isArray(incidentsResponse.data) ? incidentsResponse.data.slice(0, 5) : [])
        setRecentAlerts(Array.isArray(alertsResponse.data) ? alertsResponse.data : [])
      })
      .catch(err => setError(err.userMessage || err.message || 'Unable to load live dashboard data.'))
      .finally(() => setLoading(false))
  }, [])

  const stats = summary || {}

  return (
    <div className="space-y-6 p-6 min-[1200px]:px-10 min-[1200px]:pt-6">
      {error && <div role="alert" className="rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-sm text-amber-200">{error} Live system data is not displayed.</div>}
      {loading && <p role="status" className="text-sm text-gray-400">Loading live dashboard data…</p>}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard icon={Activity} label="Total Events" value={stats.total_events ?? '—'} sub="Persisted flow records" iconColor="text-cyan-300" iconBackground="bg-cyan-400/10" />
        <StatCard icon={AlertTriangle} label="Active Alerts" value={stats.active_alerts ?? '—'} sub="Currently open" iconColor="text-amber-300" iconBackground="bg-amber-400/10" />
        <StatCard icon={ShieldAlert} label="High Severity" value={stats.high_severity ?? '—'} sub="High or critical alerts" iconColor="text-rose-300" iconBackground="bg-rose-400/10" />
        <StatCard icon={Activity} label="Open Incidents" value={stats.open_incidents ?? '—'} sub="Require investigation" iconColor="text-violet-300" iconBackground="bg-violet-400/10" />
        <StatCard icon={CheckCircle} label="Resolved Incidents" value={stats.resolved_incidents ?? '—'} sub="Persisted resolved cases" iconColor="text-emerald-300" iconBackground="bg-emerald-400/10" />
        <StatCard icon={Clock} label="Avg Detection Latency" value={typeof stats.avg_latency_ms === 'number' ? `${stats.avg_latency_ms} ms` : '—'} sub="Across recorded predictions" iconColor="text-indigo-300" iconBackground="bg-indigo-400/10" />
      </div>

      {/* Charts Row */}
      <div className="mt-6 grid grid-cols-1 gap-6 min-[900px]:grid-cols-[2fr_1fr]">
        {/* Alert Trend */}
        <div>
          <Card className="h-full border-[#20283a] bg-[#111729]">
            <CardHeader><CardTitle className="text-sm font-semibold text-slate-100">Alert Trend · 7 days</CardTitle></CardHeader>
            <CardContent>
              {trendData.length ? <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={trendData}>
                  <defs>
                    <linearGradient id="alertGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4d8dce" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#4d8dce" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2a354a" />
                  <XAxis dataKey="day" tick={{ fill: '#7189a8', fontSize: 12 }} />
                  <YAxis tick={{ fill: '#7189a8', fontSize: 12 }} />
                  <Tooltip contentStyle={{ background: '#151e2f', border: '1px solid #2b3850', color: '#f4f6fc' }} />
                  <Area type="monotone" dataKey="alerts" stroke="#4d8dce" fill="url(#alertGrad)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer> : <p className="py-20 text-center text-gray-500">No trend data is available from the backend.</p>}
            </CardContent>
          </Card>
        </div>

        {/* Threat Distribution */}
        <Card className="border-[#20283a] bg-[#111729]">
          <CardHeader><CardTitle className="text-sm font-semibold text-slate-100">Threat Distribution</CardTitle></CardHeader>
          <CardContent>
            {threatDistribution.length ? <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={threatDistribution} cx="50%" cy="50%" innerRadius={55} outerRadius={80} paddingAngle={3} dataKey="value">
                  {threatDistribution.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '12px', color: '#7189a8' }} />
                <Tooltip contentStyle={{ background: '#151e2f', border: '1px solid #2b3850', color: '#f4f6fc' }} />
              </PieChart>
            </ResponsiveContainer> : <p className="py-20 text-center text-gray-500">No alert distribution data is available.</p>}
          </CardContent>
        </Card>
      </div>

      <Card className="border-[#20283a] bg-[#111729]">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Alerts</CardTitle>
          <a href="/alerts" className="text-sm text-blue-300 hover:text-blue-200">View all</a>
        </CardHeader>
        <CardContent className="p-0">
          {recentAlerts.length ? <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm">
            <thead><tr className="border-b border-gray-700 text-xs uppercase text-gray-500"><th className="px-5 py-3">Severity</th><th className="px-5 py-3">Threat</th><th className="px-5 py-3">Source</th><th className="px-5 py-3">Confidence</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Created</th></tr></thead>
            <tbody>{recentAlerts.map(alert => <tr key={alert.id} className="border-b border-gray-700/50"><td className="px-5 py-3">{alert.severity}</td><td className="px-5 py-3">{alert.threat_category}</td><td className="px-5 py-3 font-mono text-xs">{alert.source_ip || '—'}</td><td className="px-5 py-3">{Number.isFinite(alert.confidence) ? `${(alert.confidence * 100).toFixed(1)}%` : '—'}</td><td className="px-5 py-3">{alert.status}</td><td className="px-5 py-3 text-gray-400">{alert.timestamp ? new Date(alert.timestamp).toLocaleString() : '—'}</td></tr>)}</tbody>
          </table></div> : <p className="p-6 text-sm text-gray-500">No alerts are available from the backend.</p>}
        </CardContent>
      </Card>

      {/* Recent Incidents Table */}
      <Card className="border-[#20283a] bg-[#111729]">
        <CardHeader><CardTitle>Recent Incidents</CardTitle></CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-gray-700 text-gray-400 text-sm">
                <th className="px-6 py-3 font-medium">Incident</th>
                <th className="px-6 py-3 font-medium">Title</th>
                <th className="px-6 py-3 font-medium">Severity</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium">Time</th>
              </tr>
            </thead>
            <tbody>
              {recentIncidents.map(inc => (
                <tr key={inc.id} className="border-b border-gray-700/50 text-sm hover:bg-white/[0.025]">
                  <td className="px-6 py-3 text-blue-400 font-mono">{inc.id}</td>
                  <td className="px-6 py-3 text-gray-200">{inc.title}</td>
                  <td className="px-6 py-3">
                    <span className={`px-2 py-0.5 rounded text-xs ${
                      inc.severity === 'High' ? 'bg-red-500/10 text-red-400'
                      : inc.severity === 'Medium' ? 'bg-yellow-500/10 text-yellow-400'
                      : 'bg-gray-500/10 text-gray-400'
                    }`}>{inc.severity}</span>
                  </td>
                  <td className="px-6 py-3">
                    <span className={`px-2 py-0.5 rounded text-xs ${
                      inc.status === 'open' ? 'bg-blue-500/10 text-blue-400'
                      : inc.status === 'resolved' ? 'bg-green-500/10 text-green-400'
                      : 'bg-purple-500/10 text-purple-400'
                    }`}>{inc.status}</span>
                  </td>
                  <td className="px-6 py-3 text-gray-500">{inc.created_at ? new Date(inc.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</td>
                </tr>
              ))}
              {!recentIncidents.length && (
                <tr><td colSpan={5} className="px-6 py-8 text-center text-gray-500">No incidents are available from the backend.</td></tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  )
}
