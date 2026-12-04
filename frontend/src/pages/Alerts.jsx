import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Search, ChevronLeft, ChevronRight, X } from 'lucide-react'
import api from '../api'
import { useAuth } from '../auth'

const PAGE_SIZE = 25
const SEVERITIES = ['Informational', 'Low', 'Medium', 'High', 'Critical']

const severityClass = severity => ({
  Critical: 'border-red-500/40 bg-red-500/10 text-red-300',
  High: 'border-orange-500/40 bg-orange-500/10 text-orange-300',
  Medium: 'border-yellow-500/40 bg-yellow-500/10 text-yellow-300',
  Low: 'border-blue-500/40 bg-blue-500/10 text-blue-300',
  Informational: 'border-gray-600 bg-gray-700/50 text-gray-300',
}[severity] || 'border-gray-700 bg-gray-800 text-gray-300')

export default function Alerts() {
  const { user } = useAuth()
  const [search, setSearch] = useState('')
  const [severity, setSeverity] = useState('')
  const [status, setStatus] = useState('')
  const [date, setDate] = useState('')
  const [alerts, setAlerts] = useState([])
  const [selected, setSelected] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [creatingId, setCreatingId] = useState(null)
  const [page, setPage] = useState(0)

  useEffect(() => {
    const params = { limit: 500, offset: 0 }
    if (search.trim()) params.search = search.trim()
    if (severity) params.severity = severity
    if (status) params.status = status
    if (date) params.since = `${date}T00:00:00`
    api.get('/alerts/', { params })
      .then(response => {
        setAlerts(response.data)
        setError('')
      })
      .catch(err => setError(err.userMessage || err.message || 'Unable to load alerts.'))
      .finally(() => setLoading(false))
  }, [date, search, severity, status])
  const updateFilter = setter => event => {
    setLoading(true)
    setError('')
    setPage(0)
    setter(event.target.value)
  }

  const createIncident = async alert => {
    setCreatingId(alert.id)
    setActionError('')
    try {
      const response = await api.post('/incidents/', {
        title: `${alert.threat_category} alert ${alert.id.slice(0, 8)}`,
        threat_category: alert.threat_category,
        severity: alert.severity,
        alert_ids: [alert.id],
      })
      window.location.assign(`/incident/${response.data.incident_id}`)
    } catch (err) {
      setActionError(err.userMessage || err.message || 'Incident creation failed.')
    } finally {
      setCreatingId(null)
    }
  }

  const effectivePage = Math.min(page, Math.max(0, Math.ceil(alerts.length / PAGE_SIZE) - 1))
  const start = effectivePage * PAGE_SIZE
  const visibleAlerts = alerts.slice(start, start + PAGE_SIZE)

  return (
    <section className="min-h-full space-y-6 p-4 text-white sm:p-6 lg:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-400">Detect</p>
          <h1 className="mt-1 flex items-center gap-3 text-2xl font-semibold sm:text-3xl"><AlertTriangle className="h-7 w-7 text-orange-400" /> Live Alerts</h1>
          <p className="mt-2 text-sm text-gray-400">Model-backed alerts persisted from uploaded flow records.</p>
        </div>
        <span className="rounded-full border border-gray-700 px-3 py-1 text-xs text-gray-300">{alerts.length} loaded</span>
      </header>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-gray-800 bg-gray-800 p-4 sm:grid-cols-2 xl:grid-cols-4">
        <label className="relative sm:col-span-2 xl:col-span-1">
          <span className="sr-only">Search alerts</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
          <input value={search} onChange={updateFilter(setSearch)} placeholder="Search ID, type, or IP"
            className="w-full rounded-lg border border-gray-700 bg-gray-900 py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30" />
        </label>
        <label><span className="sr-only">Filter severity</span><select value={severity} onChange={updateFilter(setSeverity)} className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"><option value="">All severities</option>{SEVERITIES.map(value => <option key={value}>{value}</option>)}</select></label>
        <label><span className="sr-only">Filter status</span><select value={status} onChange={updateFilter(setStatus)} className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"><option value="">All statuses</option><option value="open">Open</option><option value="investigating">Investigating</option><option value="resolved">Resolved</option></select></label>
        <label><span className="sr-only">From date</span><input aria-label="Filter alerts since date" type="date" value={date} onChange={updateFilter(setDate)} className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-gray-300 focus:border-blue-500 focus:outline-none" /></label>
      </div>
      {actionError && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{actionError}</p>}

      <div className="overflow-hidden rounded-xl border border-gray-800 bg-gray-800">
        {loading ? <div role="status" className="p-10 text-center text-gray-400">Loading alerts…</div>
          : error ? <div role="alert" className="p-8 text-center text-red-300">{error}</div>
            : !alerts.length ? <div className="p-10 text-center"><p className="font-medium text-gray-200">No alerts match these filters</p><p className="mt-1 text-sm text-gray-500">Try changing the filters or upload CICIDS2017 flow records.</p></div>
              : <>
                <div className="max-w-full overflow-x-auto">
                  <table className="w-full min-w-[920px] text-left text-sm">
                    <thead className="border-b border-gray-700 bg-gray-900/60 text-xs uppercase tracking-wide text-gray-500">
                      <tr><th className="px-4 py-3">Severity</th><th className="px-4 py-3">Alert type</th><th className="px-4 py-3">Source</th><th className="px-4 py-3">Destination</th><th className="px-4 py-3">Confidence</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Created</th><th className="sticky right-0 z-20 min-w-[176px] border-l border-gray-700 bg-gray-900 px-3 py-3">Actions</th></tr>
                    </thead>
                    <tbody className="divide-y divide-gray-700/70">
                      {visibleAlerts.map(alert => (
                        <tr key={alert.id} className="group hover:bg-gray-700/30">
                          <td className="px-4 py-3"><span className={`rounded border px-2 py-1 text-xs font-medium ${severityClass(alert.severity)}`}>{alert.severity}</span></td>
                          <td className="px-4 py-3"><span className="font-medium text-gray-100">{alert.threat_category}</span><span className="block font-mono text-xs text-gray-500">{alert.id.slice(0, 8)}</span></td>
                          <td className="px-4 py-3 font-mono text-xs text-gray-300">{alert.source_ip || <span className="font-sans text-gray-500" title="The uploaded record did not include source IP metadata">Not in source</span>}</td>
                          <td className="px-4 py-3 font-mono text-xs text-gray-300">{alert.destination_ip || <span className="font-sans text-gray-500" title="The uploaded record did not include destination IP metadata">Not in source</span>}</td>
                          <td className="px-4 py-3 text-gray-300">{Number.isFinite(alert.confidence) ? `${(alert.confidence * 100).toFixed(1)}%` : '—'}</td>
                          <td className="px-4 py-3 text-gray-300">{alert.status}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-gray-400">{alert.timestamp ? new Date(alert.timestamp).toLocaleString() : '—'}</td>
                          <td className="sticky right-0 z-10 min-w-[176px] border-l border-gray-700/70 bg-gray-800 px-3 py-2.5 shadow-[-12px_0_16px_-16px_rgba(0,0,0,0.85)] group-hover:bg-[#293548]">
                            <div className="flex items-center gap-2 whitespace-nowrap">
                              <button onClick={() => setSelected(alert)} className="rounded border border-gray-600 px-2 py-1 text-xs text-gray-200 hover:border-gray-400 hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400">Details</button>
                              {alert.incident_id
                                ? <Link className="rounded border border-blue-400/30 px-2 py-1 text-xs text-blue-200 hover:border-blue-300 hover:bg-blue-400/10" to={`/incident/${alert.incident_id}`}>Investigate</Link>
                                : user?.role === 'admin' || user?.role === 'analyst'
                                  ? <button disabled={creatingId === alert.id} onClick={() => createIncident(alert)} className="rounded border border-blue-400/30 px-2 py-1 text-xs text-blue-200 hover:border-blue-300 hover:bg-blue-400/10 disabled:opacity-50">{creatingId === alert.id ? 'Creating…' : 'Create incident'}</button>
                                  : <span className="text-xs text-gray-500">Unassigned</span>}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex items-center justify-between border-t border-gray-700 px-4 py-3 text-sm text-gray-400">
                  <span>{start + 1}–{Math.min(start + PAGE_SIZE, alerts.length)} of {alerts.length}</span>
                  <div className="flex gap-2">
                    <button aria-label="Previous alerts page" disabled={!effectivePage} onClick={() => setPage(value => Math.max(value - 1, 0))} className="rounded border border-gray-700 p-2 hover:bg-gray-700 disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
                    <button aria-label="Next alerts page" disabled={start + PAGE_SIZE >= alerts.length} onClick={() => setPage(value => value + 1)} className="rounded border border-gray-700 p-2 hover:bg-gray-700 disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
                  </div>
                </div>
              </>}
      </div>

      {selected && <div role="presentation" className="fixed inset-0 z-50 flex justify-end bg-black/60" onClick={() => setSelected(null)}>
        <section role="dialog" aria-modal="true" aria-labelledby="alert-details-title" className="h-full w-full max-w-lg overflow-y-auto border-l border-gray-700 bg-gray-900 p-6 shadow-xl" onClick={event => event.stopPropagation()}>
          <div className="flex items-start justify-between"><div><p className="text-xs uppercase tracking-widest text-blue-400">Alert detail</p><h2 id="alert-details-title" className="mt-1 text-xl font-semibold">{selected.threat_category}</h2></div><button aria-label="Close alert details" onClick={() => setSelected(null)} className="rounded p-2 hover:bg-gray-800"><X className="h-5 w-5" /></button></div>
          <dl className="mt-6 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            {[['ID', selected.id], ['Severity', selected.severity], ['Status', selected.status], ['Confidence', `${(selected.confidence * 100).toFixed(1)}%`], ['Original model label', selected.original_ml_label], ['Source', selected.source_ip || 'Not recorded'], ['Destination', selected.destination_ip || 'Not recorded'], ['Created', selected.timestamp ? new Date(selected.timestamp).toLocaleString() : 'Not recorded']].map(([label, value]) => <div key={label} className="rounded-lg border border-gray-800 bg-gray-850 p-3"><dt className="text-xs text-gray-500">{label}</dt><dd className="mt-1 break-all text-gray-200">{value}</dd></div>)}
          </dl>
          {selected.incident_id && <Link to={`/incident/${selected.incident_id}`} className="mt-6 inline-flex rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium hover:bg-blue-500">Open linked incident</Link>}
        </section>
      </div>}
    </section>
  )
}
