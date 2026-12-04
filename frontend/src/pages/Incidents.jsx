import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, ShieldAlert } from 'lucide-react'
import api from '../api'

export default function Incidents() {
  const [incidents, setIncidents] = useState([])
  const [alerts, setAlerts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([api.get('/incidents/'), api.get('/alerts/')])
      .then(([incidentResponse, alertResponse]) => {
        setIncidents(incidentResponse.data)
        setAlerts(alertResponse.data)
      })
      .catch(err => setError(err.userMessage || err.message || 'Unable to load incidents.'))
      .finally(() => setLoading(false))
  }, [])

  const alertCounts = alerts.reduce((counts, alert) => {
    if (alert.incident_id) counts[alert.incident_id] = (counts[alert.incident_id] || 0) + 1
    return counts
  }, {})

  return (
    <section className="min-h-full space-y-6 p-4 text-white sm:p-6 lg:p-8">
      <header className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-400">Investigate</p>
          <h1 className="mt-1 flex items-center gap-3 text-2xl font-semibold sm:text-3xl"><ShieldAlert className="h-7 w-7 text-blue-400" /> Incidents</h1>
          <p className="mt-2 text-sm text-gray-400">Cases correlated from persisted alert and investigation evidence.</p>
        </div>
        <span className="rounded-full border border-gray-700 px-3 py-1 text-xs text-gray-300">{incidents.length} incidents</span>
      </header>
      <div className="overflow-hidden rounded-xl border border-gray-800 bg-gray-800">
        {loading ? <div role="status" className="p-10 text-center text-gray-400">Loading incidents…</div>
          : error ? <div role="alert" className="p-8 text-center text-red-300">{error}</div>
            : !incidents.length ? <div className="p-10 text-center">
              <p className="font-medium text-gray-200">No incidents recorded</p>
              <p className="mt-1 text-sm text-gray-500">Create a case from an alert after reviewing its detection evidence.</p>
            </div> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-sm">
                  <thead className="border-b border-gray-700 bg-gray-900/60 text-xs uppercase tracking-wide text-gray-500">
                    <tr><th className="px-4 py-3">Incident</th><th className="px-4 py-3">Title</th><th className="px-4 py-3">Severity</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Alerts</th><th className="px-4 py-3">Created</th><th className="px-4 py-3"></th></tr>
                  </thead>
                  <tbody className="divide-y divide-gray-700/70">
                    {incidents.map(incident => (
                      <tr key={incident.id} className="hover:bg-gray-700/30">
                        <td className="px-4 py-3 font-mono text-xs text-blue-300">{incident.id}</td>
                        <td className="max-w-sm truncate px-4 py-3 font-medium text-gray-100">{incident.title}</td>
                        <td className="px-4 py-3"><span className="rounded border border-gray-600 px-2 py-1 text-xs">{incident.severity}</span></td>
                        <td className="px-4 py-3 text-gray-300">{incident.status}</td>
                        <td className="px-4 py-3 text-gray-300">{alertCounts[incident.id] || 0}</td>
                        <td className="px-4 py-3 text-gray-400">{incident.created_at ? new Date(incident.created_at).toLocaleString() : '—'}</td>
                        <td className="px-4 py-3"><Link aria-label={`View incident ${incident.id}`} to={`/incident/${incident.id}`} className="inline-flex items-center gap-1 text-blue-300 hover:text-blue-200">Open <ChevronRight className="h-4 w-4" /></Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
      </div>
    </section>
  )
}
