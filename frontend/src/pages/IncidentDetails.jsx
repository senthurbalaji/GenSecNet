import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Brain, FileText, AlertTriangle, RefreshCw, Save } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import api from '../api'
import { useAuth } from '../auth'

const STATUSES = ['open', 'investigating', 'resolved', 'closed']

export default function IncidentDetails() {
  const { id } = useParams()
  const { user } = useAuth()
  const [incident, setIncident] = useState(null)
  const [timeline, setTimeline] = useState([])
  const [report, setReport] = useState(null)
  const [actions, setActions] = useState([])
  const [model, setModel] = useState(null)
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const canInvestigate = user?.role === 'admin' || user?.role === 'analyst'

  const fetchIncident = useCallback(async () => {
    if (!id || id === 'new') return null
    const [incidentResponse, timelineResponse, actionResponse, modelResponse] = await Promise.all([
        api.get(`/incidents/${id}`),
        api.get(`/incidents/${id}/timeline`),
        api.get('/actions/', { params: { incident_id: id } }),
        api.get('/detection/model-info').catch(() => null),
    ])
    let investigation = null
    try {
      const reportResponse = await api.get(`/incidents/${id}/analysis`)
      investigation = reportResponse.data
    } catch (analysisError) {
      if (analysisError.response?.status !== 404) throw analysisError
    }
    return {
      incident: incidentResponse.data,
      timeline: timelineResponse.data,
      actions: actionResponse.data,
      model: modelResponse?.data || null,
      report: investigation,
    }
  }, [id])

  const applyIncident = data => {
    if (!data) return
    setIncident(data.incident)
    setStatus(data.incident.status)
    setTimeline(data.timeline)
    setActions(data.actions)
    setModel(data.model)
    setReport(data.report)
  }

  const loadIncident = async () => {
    setLoading(true)
    setError('')
    try {
      applyIncident(await fetchIncident())
    } catch (err) {
      setError(err.userMessage || err.message || 'Unable to load this incident.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!id || id === 'new') return
    fetchIncident()
      .then(data => {
        applyIncident(data)
        setError('')
      })
      .catch(err => setError(err.userMessage || err.message || 'Unable to load this incident.'))
      .finally(() => setLoading(false))
  }, [fetchIncident, id])

  const updateIncident = async event => {
    event.preventDefault()
    if (!incident || status === incident.status) return
    setWorking(true)
    setError('')
    setSuccess('')
    try {
      await api.put(`/incidents/${incident.id}`, { status })
      setSuccess('Incident status updated.')
      await loadIncident()
    } catch (err) {
      setError(err.userMessage || err.message || 'Incident update failed.')
    } finally {
      setWorking(false)
    }
  }

  const investigate = async () => {
    if (!incident) return
    setWorking(true)
    setError('')
    setSuccess('')
    try {
      await api.post(`/incidents/${incident.id}/analyze`)
      setSuccess('Investigation saved.')
      await loadIncident()
    } catch (err) {
      setError(err.userMessage || err.message || 'Investigation failed.')
    } finally {
      setWorking(false)
    }
  }

  const createRecommendation = async () => {
    if (!incident) return
    setWorking(true)
    setError('')
    setSuccess('')
    try {
      await api.post('/actions/', {
        incident_id: incident.id,
        action_type: 'review_and_contain',
        action_description: `Review and contain ${incident.threat_category} activity`,
        reason: `Recommendation based on incident ${incident.id} and its linked detection evidence.`,
        priority: incident.severity,
      })
      setSuccess('Response recommendation recorded. Execution remains simulation-only.')
      await loadIncident()
    } catch (err) {
      setError(err.userMessage || err.message || 'Recommendation could not be created.')
    } finally {
      setWorking(false)
    }
  }

  if (!id || id === 'new') return <div className="space-y-4 p-8 text-white"><p>Select an alert to create an incident.</p><Link to="/incidents" className="text-blue-300 underline">Open incident list</Link></div>
  if (loading || incident?.id !== id) return <div role="status" className="p-8 text-gray-300">Loading incident data…</div>
  if (!incident) return <div className="space-y-4 p-8 text-white"><p role={error ? 'alert' : undefined} className={error ? 'text-red-300' : 'text-gray-300'}>{error || (id === 'new' ? 'Select an alert to create an incident.' : 'No incident selected.')}</p><Link to="/incidents" className="text-blue-300 underline">Open incident list</Link></div>

  return (
    <section className="min-h-full space-y-6 p-4 text-white sm:p-6 lg:p-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link to="/incidents" className="text-sm text-blue-300 hover:text-blue-200">← Incidents</Link>
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.18em] text-blue-400">Investigate</p>
          <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">{incident.title}</h1>
          <p className="mt-2 break-all font-mono text-xs text-gray-500">{incident.id}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded border border-orange-500/30 bg-orange-500/10 px-3 py-1 text-sm text-orange-200">{incident.severity}</span>
          <span className="rounded border border-gray-700 px-3 py-1 text-sm text-gray-300">{incident.status}</span>
        </div>
      </header>

      {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
      {success && <p role="status" className="rounded-lg border border-green-500/30 bg-green-500/10 p-3 text-sm text-green-300">{success}</p>}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="border-gray-800 bg-gray-800 xl:col-span-1">
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><AlertTriangle className="h-5 w-5 text-orange-400" /> Incident context</CardTitle></CardHeader>
          <CardContent className="space-y-4 text-sm">
            <p><span className="block text-xs text-gray-500">Threat category</span><span className="mt-1 block text-gray-100">{incident.threat_category}</span></p>
            <p><span className="block text-xs text-gray-500">Assignment</span><span className="mt-1 block text-gray-100">Assignment is not recorded for this incident.</span></p>
            <p><span className="block text-xs text-gray-500">Created</span><span className="mt-1 block text-gray-100">{incident.created_at ? new Date(incident.created_at).toLocaleString() : '—'}</span></p>
            <p><span className="block text-xs text-gray-500">Summary</span><span className="mt-1 block text-gray-300">{incident.summary || 'No summary recorded.'}</span></p>
            {canInvestigate && <form onSubmit={updateIncident} className="flex gap-2 border-t border-gray-700 pt-4">
              <label className="sr-only" htmlFor="incident-status">Incident status</label>
              <select id="incident-status" value={status} onChange={event => setStatus(event.target.value)} className="min-w-0 flex-1 rounded border border-gray-700 bg-gray-900 px-2 py-2 text-sm">
                {STATUSES.map(value => <option key={value}>{value}</option>)}
              </select>
              <button disabled={working || status === incident.status} className="inline-flex items-center gap-2 rounded bg-blue-600 px-3 py-2 text-sm hover:bg-blue-500 disabled:opacity-50"><Save className="h-4 w-4" /> Update</button>
            </form>}
          </CardContent>
        </Card>

        <Card className="border-gray-800 bg-gray-800 xl:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2 text-base"><Brain className="h-5 w-5 text-blue-400" /> Investigation</CardTitle>
            {canInvestigate && <button onClick={investigate} disabled={working} className="inline-flex items-center gap-2 rounded bg-blue-600 px-3 py-2 text-sm hover:bg-blue-500 disabled:opacity-50">
              {working ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Brain className="h-4 w-4" />}{report ? 'Refresh investigation' : 'Generate investigation'}
            </button>}
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded-full border border-gray-700 px-3 py-1 text-gray-300">ML: {model?.model_name || 'Unavailable'} {model?.model_version || ''}</span>
              <span className={`rounded-full border px-3 py-1 ${report?.is_llm_generated ? 'border-green-500/30 text-green-300' : 'border-yellow-500/30 text-yellow-200'}`}>LLM: {report?.is_llm_generated ? 'Active' : 'Unavailable / ML fallback'}</span>
              <span className={`rounded-full border px-3 py-1 ${report?.rag_context_used ? 'border-blue-500/30 text-blue-200' : 'border-gray-700 text-gray-400'}`}>RAG: {report?.rag_context_used ? 'Context retrieved' : report ? 'No context used' : 'Not run'}</span>
              <span className="rounded-full border border-gray-700 px-3 py-1 text-gray-300">Mode: {model?.dataset_mode || 'Unavailable'}</span>
            </div>
            {!report ? <p className="rounded-lg border border-dashed border-gray-700 p-6 text-sm text-gray-400">No investigation has been persisted for this incident.</p> : <>
              <div><h2 className="font-medium text-gray-100">Analysis summary</h2><p className="mt-2 text-sm leading-relaxed text-gray-300">{report.summary}</p></div>
              <div><h2 className="font-medium text-gray-100">Detection evidence</h2>
                {report.evidence?.length ? <div className="mt-2 overflow-x-auto rounded-lg border border-gray-700"><table className="w-full min-w-[520px] text-left text-sm"><thead className="bg-gray-900 text-xs text-gray-500"><tr><th className="px-3 py-2">Prediction</th><th className="px-3 py-2">Confidence</th><th className="px-3 py-2">Model</th><th className="px-3 py-2">Latency</th></tr></thead><tbody>{report.evidence.map((item, index) => <tr key={item.alert_id || index} className="border-t border-gray-700"><td className="px-3 py-2">{item.predicted_label}</td><td className="px-3 py-2">{(item.confidence * 100).toFixed(1)}%</td><td className="px-3 py-2">{item.model_version}</td><td className="px-3 py-2">{Number(item.latency_ms).toFixed(2)} ms</td></tr>)}</tbody></table></div> : <p className="mt-2 text-sm text-gray-500">No linked model evidence was returned.</p>}
              </div>
              <div><h2 className="font-medium text-gray-100">Limitations</h2><p className="mt-2 border-l-2 border-yellow-500 pl-3 text-sm text-yellow-100">{report.limitations}</p></div>
              {report.rag_sources_used?.length > 0 && <div>
                <h2 className="font-medium text-gray-100">Retrieved context · source attribution</h2>
                <ul className="mt-2 space-y-3 text-sm text-gray-300">
                  {report.rag_sources_used.map((source, index) => (
                    <li key={source.chunk_id || index} className="rounded border border-gray-700 p-3">
                      <p className="font-medium text-blue-200">{source.document_title || 'Unknown source'}</p>
                      {Number.isFinite(source.similarity_score) && <p className="mt-1 text-xs text-gray-500">Similarity: {source.similarity_score.toFixed(3)}</p>}
                      {source.content && <p className="mt-2 whitespace-pre-wrap text-xs text-gray-300">{source.content}</p>}
                    </li>
                  ))}
                </ul>
              </div>}
            </>}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Card className="border-gray-800 bg-gray-800">
          <CardHeader className="flex flex-row items-center justify-between"><CardTitle className="text-base">Incident timeline</CardTitle><span className="text-xs text-gray-500">{timeline.length} events</span></CardHeader>
          <CardContent>{timeline.length ? <ol className="space-y-4">{timeline.map(event => <li key={event.id} className="relative border-l border-gray-700 pl-4"><span className="absolute -left-1 top-1 h-2 w-2 rounded-full bg-blue-400" /><p className="text-sm text-gray-200">{event.description}</p><p className="mt-1 text-xs text-gray-500">{event.timestamp ? new Date(event.timestamp).toLocaleString() : '—'}{event.actor ? ` · ${event.actor}` : ''}</p></li>)}</ol> : <p className="text-sm text-gray-500">No timeline events are recorded.</p>}</CardContent>
        </Card>
        <Card className="border-gray-800 bg-gray-800">
          <CardHeader className="flex flex-row items-center justify-between"><CardTitle className="text-base">Response actions</CardTitle><span className="text-xs text-gray-500">{actions.length} recorded</span></CardHeader>
          <CardContent className="space-y-3">
            {canInvestigate && <button disabled={working} onClick={createRecommendation} className="rounded border border-blue-500/40 px-3 py-2 text-sm text-blue-200 hover:bg-blue-500/10 disabled:opacity-50">Create response recommendation</button>}
            {actions.map(action => <div key={action.id} className="rounded-lg border border-gray-700 p-3">
              <p className="font-medium text-gray-100">{action.action_description}</p><p className="mt-1 text-xs text-gray-400">{action.action_type} · {action.priority} · {action.approval_status} · {action.execution_status}</p><p className="mt-2 text-sm text-gray-300">{action.reason}</p>
              {action.execution_status === 'simulated' && <p className="mt-2 text-xs font-semibold text-yellow-200">SIMULATION ONLY — NO REAL SYSTEM COMMAND WAS EXECUTED</p>}
            </div>)}
            {!actions.length && <p className="text-sm text-gray-500">No response recommendations are recorded.</p>}
            {report && <Link to="/reports" className="inline-flex items-center gap-2 text-sm text-blue-300 hover:text-blue-200"><FileText className="h-4 w-4" /> View incident reports</Link>}
          </CardContent>
        </Card>
      </div>
    </section>
  )
}
