import { useState, useEffect } from 'react'
import { ShieldCheck, CheckCircle, Clock } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import api from '../api'
import { useAuth } from '../auth'

const PRIORITY_COLORS = {
  Critical: 'text-red-500 bg-red-500/10 border-red-500/30',
  High: 'text-orange-400 bg-orange-500/10 border-orange-500/30',
  Medium: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30',
  Low: 'text-blue-400 bg-blue-500/10 border-blue-500/30',
}

export default function Playbooks() {
  const { user } = useAuth()
  const [actions, setActions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [workingId, setWorkingId] = useState(null)
  const canApprove = user?.role === 'admin' || user?.role === 'analyst'

  const fetchActions = async () => {
    try {
      const res = await api.get('/actions/')
      setActions(res.data)
      setError('')
    } catch (err) {
      setError(err.userMessage || err.message || 'Unable to load response actions.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    api.get('/actions/')
      .then(response => setActions(response.data))
      .catch(err => setError(err.userMessage || err.message || 'Unable to load response actions.'))
      .finally(() => setLoading(false))
  }, [])

  const handleApproveAndSimulate = async action => {
    const confirmed = window.confirm(
      `Approve "${action.action_description}" and run its non-executing simulation? No real system command will run.`
    )
    if (!confirmed) return
    setWorkingId(action.id)
    setError('')
    setNotice('')
    try {
      await api.post(`/actions/${action.id}/approve`)
      const res = await api.post(`/actions/${action.id}/simulate`)
      setNotice(res.data.simulation_result)
      await fetchActions()
    } catch (err) {
      setError(err.userMessage || err.message || 'The response workflow failed.')
      await fetchActions()
    } finally {
      setWorkingId(null)
    }
  }

  if (loading) return <div role="status" className="p-8 text-white">Loading response actions…</div>

  return (
    <div className="min-h-screen space-y-6 bg-gray-900 p-4 text-white sm:p-6 lg:p-8">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-400">Decide · Respond</p>
        <h1 className="mt-1 flex items-center gap-3 text-2xl font-semibold sm:text-3xl">
          <ShieldCheck className="h-8 w-8 text-green-400" /> Response Center
        </h1>
      </header>
      <div role="note" className="rounded-lg border border-yellow-500/30 bg-yellow-500/10 p-4 text-sm text-yellow-100">
        <strong>SIMULATION ONLY — NO REAL SYSTEM COMMAND WAS EXECUTED.</strong>
        <p className="mt-1 text-yellow-100/80">Approval records analyst intent; simulation does not change firewalls, accounts, or network controls.</p>
      </div>
      {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
      {notice && <p role="status" className="rounded-lg border border-green-500/30 bg-green-500/10 p-3 text-sm text-green-300">{notice}</p>}

      <div className="space-y-4">
        {actions.length === 0 ? <p className="rounded-xl border border-gray-800 p-8 text-center text-gray-400">No response actions are recorded. Open an incident to review evidence and create a recommendation.</p> : actions.map(action => (
          <Card key={action.id} className="bg-gray-800 border-gray-700">
            <CardContent className="pt-6 pb-5">
              <div className="flex flex-wrap items-start gap-4">
                <span className={`px-2 py-0.5 rounded text-xs font-medium border ${PRIORITY_COLORS[action.priority] || PRIORITY_COLORS.Medium}`}>
                  {action.priority}
                </span>

                <div className="flex-1 min-w-0">
                  <p className="text-white font-semibold text-base mb-1">{action.action_description}</p>
                  <p className="text-gray-400 text-sm mb-1">
                    <span className="text-gray-500">Reason: </span>{action.reason}
                  </p>
                  <p className="text-gray-400 text-sm">
                    <span className="text-gray-500">Type: </span>
                    <span className="font-mono text-xs text-blue-300">{action.action_type}</span>
                  </p>
                </div>

                <div className="flex flex-col items-end gap-2 shrink-0">
                  <div className="flex gap-2 items-center text-xs">
                    <span className={`px-2 py-0.5 rounded border text-xs ${
                      action.approval_status === 'approved' ? 'bg-green-500/10 text-green-400 border-green-500/30'
                      : 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30'
                    }`}>
                      {action.approval_status}
                    </span>
                    <span className="text-gray-400">{action.execution_status}</span>
                  </div>

                  {canApprove && action.approval_status === 'pending' && (
                    <div className="flex gap-2 mt-1">
                      <button
                        disabled={workingId === action.id}
                        onClick={() => handleApproveAndSimulate(action)}
                        className="flex items-center gap-1 px-3 py-1.5 bg-green-600/20 hover:bg-green-600/40 text-green-400 border border-green-600/40 rounded text-xs transition-colors"
                      >
                        {workingId === action.id ? <Clock className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle className="h-3.5 w-3.5" />} Approve & Simulate
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-gray-700 pt-3 text-xs text-gray-500">
                <span>ID: <span className="text-gray-400">{action.id}</span></span>
                <span>Incident: <span className="text-blue-400">{action.incident_id}</span></span>
                {action.requested_by && <span>Requested by: <span className="text-gray-400">{action.requested_by}</span></span>}
                {action.approved_by && <span>Approved by: <span className="text-gray-400">{action.approved_by}</span></span>}
                {action.created_at && <span>Created: <span className="text-gray-400">{new Date(action.created_at).toLocaleString()}</span></span>}
              </div>
              {action.execution_status === 'simulated' && <p className="mt-3 rounded border border-yellow-500/30 bg-yellow-500/10 p-2 text-xs font-semibold text-yellow-200">SIMULATION ONLY — NO REAL SYSTEM COMMAND WAS EXECUTED. {action.simulation_result}</p>}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
