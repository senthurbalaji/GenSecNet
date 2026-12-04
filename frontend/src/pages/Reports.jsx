import { useEffect, useState } from 'react'
import { FileText, Download, Printer, Search } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import api from '../api'

const SEV_COLORS = {
  High: 'bg-red-500/10 text-red-400 border-red-500/30',
  Critical: 'bg-red-700/10 text-red-300 border-red-700/30',
  Medium: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30',
  Low: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
}

function Section({ title, children }) {
  return <section className="break-inside-avoid rounded-lg border border-gray-700 p-4">
    <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-blue-300">{title}</h3>
    {children}
  </section>
}

function formatAuditDetails(details) {
  if (details == null) return 'No details'
  return typeof details === 'string' ? details : JSON.stringify(details, null, 2)
}

export default function Reports() {
  const [reports, setReports] = useState([])
  const [selectedReport, setSelectedReport] = useState(null)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [error, setError] = useState('')
  const [detailError, setDetailError] = useState('')

  useEffect(() => {
    api.get('/reports/')
      .then(response => setReports(response.data))
      .catch(err => setError(err.userMessage || err.message || 'Unable to load incident reports.'))
      .finally(() => setLoading(false))
  }, [])

  const loadReport = async id => {
    setDetailLoading(true)
    setDetailError('')
    setSelectedReport(null)
    try {
      const response = await api.get(`/reports/${id}/json`)
      setSelectedReport(response.data)
    } catch (err) {
      setDetailError(err.userMessage || err.message || 'Unable to load this incident report.')
    } finally {
      setDetailLoading(false)
    }
  }

  const downloadJson = async id => {
    try {
      const response = await api.get(`/reports/${id}/json`)
      const blob = new Blob([JSON.stringify(response.data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `incident-report-${id}.json`
      link.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setError(err.userMessage || err.message || 'Report download failed.')
    }
  }

  const matchingReports = reports.filter(report =>
    `${report.title} ${report.id} ${report.severity} ${report.status}`.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <main className="min-h-screen space-y-6 bg-gray-900 p-4 text-white sm:p-6 lg:p-8">
      <style>{`@media print { body * { visibility: hidden !important; } #incident-report-print, #incident-report-print * { visibility: visible !important; } #incident-report-print { position: absolute; inset: 0; width: 100%; color: #111 !important; background: #fff !important; } #incident-report-print .text-white, #incident-report-print .text-gray-100, #incident-report-print .text-gray-200, #incident-report-print .text-gray-300, #incident-report-print .text-gray-400, #incident-report-print .text-gray-500, #incident-report-print .text-blue-300 { color: #111 !important; } #incident-report-print .border-gray-700 { border-color: #aaa !important; } .report-actions, aside { display: none !important; } }`}</style>
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-400">Evidence · Export</p>
        <h1 className="mt-1 flex items-center gap-3 text-2xl font-semibold sm:text-3xl"><FileText className="h-8 w-8 text-blue-400" /> Incident Reports</h1>
        <p className="mt-2 text-sm text-gray-400">Reports are assembled from persisted incident, alert, model, investigation, response, and audit records.</p>
      </header>

      {error && <p role="alert" className="rounded border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
      {detailError && <p role="alert" className="rounded border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{detailError}</p>}

      <Card className="bg-gray-800 border-gray-700">
        <CardHeader><CardTitle>Incident reports</CardTitle></CardHeader>
        <CardContent>
          <label className="mb-4 flex items-center gap-2 rounded border border-gray-700 bg-gray-900 px-3">
            <Search className="h-4 w-4 text-gray-500" />
            <span className="sr-only">Search reports</span>
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search incident, severity, or status" className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none" />
          </label>
          {loading ? <p role="status" className="py-8 text-center text-gray-400">Loading incident reports…</p>
            : !matchingReports.length ? <p className="py-8 text-center text-gray-400">{reports.length ? 'No reports match this search.' : 'No incidents are available as reports yet.'}</p>
              : <div className="space-y-3">{matchingReports.map(report => <article key={report.id} className="flex flex-wrap items-center gap-4 rounded-lg border border-gray-700 p-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-gray-100">{report.title}</p>
                  <p className="mt-1 text-xs text-gray-500">{report.id} · {report.created_at ? new Date(report.created_at).toLocaleString() : 'Date unavailable'} · {report.status}</p>
                </div>
                <span className={`rounded border px-2 py-1 text-xs ${SEV_COLORS[report.severity] || 'border-gray-600 text-gray-300'}`}>{report.severity}</span>
                <div className="report-actions flex gap-2">
                  <button onClick={() => loadReport(report.id)} className="rounded border border-blue-500/40 px-3 py-2 text-xs text-blue-300 hover:bg-blue-500/10">View evidence</button>
                  <button onClick={() => downloadJson(report.id)} aria-label={`Download JSON report ${report.id}`} className="rounded border border-gray-600 p-2 text-gray-300 hover:bg-gray-700"><Download className="h-4 w-4" /></button>
                </div>
              </article>)}</div>}
        </CardContent>
      </Card>

      {detailLoading && <p role="status" className="text-center text-gray-400">Loading report evidence…</p>}
      {selectedReport && <article id="incident-report-print" className="space-y-4 rounded-xl border border-gray-700 bg-gray-800 p-5 sm:p-7">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div><p className="text-xs uppercase tracking-wide text-gray-400">Incident report · {selectedReport.id}</p><h2 className="mt-1 text-xl font-semibold">{selectedReport.title}</h2><p className="mt-1 text-sm text-gray-400">{selectedReport.threat_category} · {selectedReport.severity} · {selectedReport.status}</p></div>
          <div className="report-actions flex gap-2"><button onClick={() => downloadJson(selectedReport.id)} className="inline-flex items-center gap-2 rounded border border-gray-600 px-3 py-2 text-sm"><Download className="h-4 w-4" /> JSON</button><button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded bg-blue-600 px-3 py-2 text-sm hover:bg-blue-500"><Printer className="h-4 w-4" /> Print / Save PDF</button></div>
        </header>
        <div className="grid gap-4 md:grid-cols-2">
          <Section title={`Alerts (${selectedReport.alerts?.length || 0})`}>
            {selectedReport.alerts?.length ? <ul className="space-y-3">{selectedReport.alerts.map(alert => <li key={alert.id} className="border-b border-gray-700 pb-2 last:border-0"><p className="font-medium">{alert.threat_category} · {alert.severity}</p><p className="mt-1 text-xs text-gray-400">Alert {alert.id} · Confidence {(alert.confidence * 100).toFixed(1)}% · {alert.status}</p></li>)}</ul> : <p className="text-sm text-gray-400">No alert records are linked to this incident.</p>}
          </Section>
          <Section title={`ML evidence (${selectedReport.ml_evidence?.length || 0})`}>
            {selectedReport.ml_evidence?.length ? <ul className="space-y-3">{selectedReport.ml_evidence.map(item => <li key={item.prediction_id} className="border-b border-gray-700 pb-2 last:border-0"><p className="font-medium">{item.predicted_label} · {(item.confidence * 100).toFixed(1)}%</p><p className="mt-1 break-all text-xs text-gray-400">Model {item.model_version} · {item.dataset_mode} · {item.latency_ms?.toFixed(2)} ms</p></li>)}</ul> : <p className="text-sm text-gray-400">No prediction evidence is linked to this incident.</p>}
          </Section>
          <Section title="Investigation result">
            {selectedReport.ai_report ? <>
              <p className="whitespace-pre-wrap text-sm">{selectedReport.ai_report.summary}</p>
              <p className="mt-2 text-xs text-gray-400">LLM-generated: {selectedReport.ai_report.is_llm_generated ? 'Yes' : 'No — ML-only fallback'}</p>
              <p className="mt-1 text-xs text-gray-400">RAG context used: {selectedReport.ai_report.rag_context_used ? 'Yes' : 'No'}</p>
              {selectedReport.ai_report.limitations && <p className="mt-2 text-xs text-yellow-200">Limitations: {selectedReport.ai_report.limitations}</p>}
              {selectedReport.ai_report.rag_sources?.length > 0 && <ul className="mt-2 space-y-2 text-xs text-blue-200">
                {selectedReport.ai_report.rag_sources.map((source, index) => (
                  <li key={source.chunk_id || index} className="rounded border border-gray-700 p-2">
                    <p>{source.document_title || 'Unknown source'}</p>
                    {source.content && <p className="mt-1 whitespace-pre-wrap text-gray-300">{source.content}</p>}
                  </li>
                ))}
              </ul>}
            </> : <p className="text-sm text-gray-400">No investigation is persisted for this incident.</p>}
          </Section>
          <Section title={`Response actions (${selectedReport.response_actions?.length || 0})`}>
            {selectedReport.response_actions?.length ? <ul className="space-y-3">{selectedReport.response_actions.map(action => <li key={action.id} className="border-b border-gray-700 pb-2 last:border-0"><p className="font-medium">{action.action_description}</p><p className="mt-1 text-xs text-gray-400">Approval: {action.approval_status} · Execution: {action.execution_status} · Real execution: {String(action.is_real_execution)}</p><p className="mt-1 text-xs text-yellow-200">SIMULATION ONLY — NO REAL SYSTEM COMMAND WAS EXECUTED. {action.simulation_result}</p></li>)}</ul> : <p className="text-sm text-gray-400">No response actions are persisted.</p>}
          </Section>
          <Section title={`Audit events (${selectedReport.audit_logs?.length || 0})`}>
            {selectedReport.audit_logs?.length ? <ul className="space-y-2">{selectedReport.audit_logs.map(entry => <li key={entry.id} className="text-sm"><p>{entry.action}</p><p className="text-xs text-gray-400">{entry.user_id} · {entry.timestamp ? new Date(entry.timestamp).toLocaleString() : 'Timestamp unavailable'}</p><pre className="mt-1 whitespace-pre-wrap break-words text-xs text-gray-400">{formatAuditDetails(entry.details)}</pre></li>)}</ul> : <p className="text-sm text-gray-400">No response audit events are linked to this report.</p>}
          </Section>
          <Section title={`Incident timeline (${selectedReport.timeline?.length || 0})`}>
            {selectedReport.timeline?.length ? <ul className="space-y-2">{selectedReport.timeline.map((item, index) => <li key={`${item.time}-${index}`} className="text-sm"><p>{item.event}</p><p className="text-xs text-gray-400">{item.time} · {item.actor || 'System'}</p></li>)}</ul> : <p className="text-sm text-gray-400">No timeline events are recorded.</p>}
          </Section>
        </div>
        <p className="text-right text-xs text-gray-500">Generated {selectedReport.generated_at ? new Date(selectedReport.generated_at).toLocaleString() : 'time unavailable'}</p>
      </article>}
    </main>
  )
}
