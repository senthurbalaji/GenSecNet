import { useEffect, useState } from 'react'
import { ClipboardList, Search, ChevronLeft, ChevronRight } from 'lucide-react'
import api from '../api'

const PAGE_SIZE = 25

export default function AuditLogs() {
  const [query, setQuery] = useState('')
  const [action, setAction] = useState('')
  const [page, setPage] = useState(0)
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const params = { limit: PAGE_SIZE, offset: page * PAGE_SIZE }
    if (query.trim()) params.search = query.trim()
    if (action) params.action = action
    api.get('/audit/', { params })
      .then(response => {
        setItems(response.data.items)
        setTotal(response.data.total)
        setError('')
      })
      .catch(err => setError(err.userMessage || err.message || 'Unable to load audit events.'))
      .finally(() => setLoading(false))
  }, [action, page, query])
  const updateFilter = (setter, value) => {
    setLoading(true)
    setError('')
    setPage(0)
    setter(value)
  }

  return (
    <section className="min-h-full space-y-6 p-4 text-white sm:p-6 lg:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-400">Governance</p>
          <h1 className="mt-1 flex items-center gap-3 text-2xl font-semibold sm:text-3xl">
            <ClipboardList className="h-7 w-7 text-blue-400" /> Audit Log
          </h1>
          <p className="mt-2 text-sm text-gray-400">Recorded response and investigation actions from the backend.</p>
        </div>
        <span className="rounded-full border border-gray-700 px-3 py-1 text-xs text-gray-300">{total} events</span>
      </header>

      <div className="flex flex-col gap-3 rounded-xl border border-gray-800 bg-gray-850 p-4 sm:flex-row">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Search audit events</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
          <input value={query} onChange={event => updateFilter(setQuery, event.target.value)}
            placeholder="Search user, action, or resource"
            className="w-full rounded-lg border border-gray-700 bg-gray-900 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30" />
        </label>
        <label className="text-sm">
          <span className="sr-only">Filter by action</span>
          <select value={action} onChange={event => updateFilter(setAction, event.target.value)}
            className="w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 focus:border-blue-500 focus:outline-none">
            <option value="">All actions</option>
            <option value="approve_response">Approve response</option>
            <option value="simulate_response">Simulate response</option>
          </select>
        </label>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-800 bg-gray-850">
        {loading ? <div role="status" className="p-10 text-center text-sm text-gray-400">Loading audit events…</div>
          : error ? <div role="alert" className="p-8 text-center text-sm text-red-300">{error}</div>
            : !items.length ? <div className="p-10 text-center">
              <p className="font-medium text-gray-200">No audit events found</p>
              <p className="mt-1 text-sm text-gray-500">Response approvals and simulations will be recorded here.</p>
            </div> : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="border-b border-gray-800 bg-gray-900/70 text-xs uppercase tracking-wide text-gray-500">
                      <tr><th className="px-4 py-3">Timestamp</th><th className="px-4 py-3">User</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">Resource</th><th className="px-4 py-3">Details</th></tr>
                    </thead>
                    <tbody className="divide-y divide-gray-800">
                      {items.map(item => (
                        <tr key={item.id} className="hover:bg-gray-800/50">
                          <td className="whitespace-nowrap px-4 py-3 text-gray-400">{item.timestamp ? new Date(item.timestamp).toLocaleString() : '—'}</td>
                          <td className="px-4 py-3"><span className="block text-gray-200">{item.user_email || 'System'}</span><span className="text-xs text-gray-500">{item.user_role || '—'}</span></td>
                          <td className="px-4 py-3 font-medium text-blue-300">{item.action}</td>
                          <td className="px-4 py-3"><span className="text-gray-300">{item.resource_type || '—'}</span><span className="block max-w-48 truncate font-mono text-xs text-gray-500">{item.resource_id || ''}</span></td>
                          <td className="max-w-sm px-4 py-3 text-xs text-gray-400">{item.details ? JSON.stringify(item.details) : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex items-center justify-between border-t border-gray-800 px-4 py-3 text-sm text-gray-400">
                  <span>{total ? `${page * PAGE_SIZE + 1}–${Math.min((page + 1) * PAGE_SIZE, total)} of ${total}` : '0 events'}</span>
                  <div className="flex gap-2">
                    <button aria-label="Previous page" disabled={!page || loading} onClick={() => { setLoading(true); setPage(value => Math.max(0, value - 1)) }}
                      className="rounded border border-gray-700 p-2 hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
                    <button aria-label="Next page" disabled={(page + 1) * PAGE_SIZE >= total || loading} onClick={() => { setLoading(true); setPage(value => value + 1) }}
                      className="rounded border border-gray-700 p-2 hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
                  </div>
                </div>
              </>
            )}
      </div>
    </section>
  )
}
