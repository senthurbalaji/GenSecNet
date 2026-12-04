import { useEffect, useState } from 'react'
import { Settings, User, Cpu, Globe, Database } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import api from '../api'

export default function SettingsPage() {
  const [profile, setProfile] = useState(null)
  const [users, setUsers] = useState([])
  const [newUser, setNewUser] = useState({ email: '', password: '', role: 'viewer' })
  const [userError, setUserError] = useState('')
  const [userNotice, setUserNotice] = useState('')
  const [creatingUser, setCreatingUser] = useState(false)
  const [modelInfo, setModelInfo] = useState(null)
  const [system, setSystem] = useState(null)
  const [metrics, setMetrics] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const randomForestMetrics = metrics?.random_forest
    || metrics?.splits?.exact_duplicate_grouped?.models?.random_forest

  useEffect(() => {
    Promise.allSettled([
      api.get('/auth/me'),
      api.get('/detection/model-info'),
      api.get('/detection/metrics'),
      api.get('/system/status'),
    ]).then(([profileResult, modelResult, metricsResult, systemResult]) => {
        const failures = []
        if (profileResult.status === 'fulfilled') {
          const currentProfile = profileResult.value.data
          setProfile(currentProfile)
          if (currentProfile.role === 'admin') {
            api.get('/users/')
              .then(response => setUsers(response.data))
              .catch(error => setUserError(error.userMessage || 'Unable to load user accounts.'))
          }
        }
        else failures.push('profile')
        if (modelResult.status === 'fulfilled') setModelInfo(modelResult.value.data)
        else failures.push('model metadata')
        if (metricsResult.status === 'fulfilled') setMetrics(metricsResult.value.data)
        else failures.push('model evaluation metrics')
        if (systemResult.status === 'fulfilled') setSystem(systemResult.value.data)
        else failures.push('system status')
        if (failures.length) setError(`Unable to load backend ${failures.join(', ')}.`)
    }).finally(() => setLoading(false))
  }, [])

  const createUser = async (event) => {
    event.preventDefault()
    setCreatingUser(true)
    setUserError('')
    setUserNotice('')
    try {
      const response = await api.post('/users/', newUser)
      setUsers(current => [...current, response.data].sort((a, b) => a.email.localeCompare(b.email)))
      setNewUser({ email: '', password: '', role: 'viewer' })
      setUserNotice(`Created ${response.data.role} account for ${response.data.email}.`)
    } catch (error) {
      setUserError(error.userMessage || 'Unable to create this account.')
    } finally {
      setCreatingUser(false)
    }
  }

  return (
    <div className="p-8 space-y-8">
      <h1 className="text-3xl font-bold flex items-center gap-3">
        <Settings className="h-8 w-8 text-gray-400" /> Settings
      </h1>
      {loading && <p role="status" className="text-sm text-gray-400">Loading live system and model status…</p>}
      {error && <p role="alert" className="rounded border border-yellow-500/30 bg-yellow-500/10 p-3 text-sm text-yellow-200">{error}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

        {profile?.role === 'admin' && (
          <Card className="bg-gray-800 border-gray-700 lg:col-span-2">
            <CardHeader><CardTitle>User Accounts</CardTitle></CardHeader>
            <CardContent className="space-y-5">
              <p className="text-sm text-gray-400">Create accounts and assign the admin, analyst, or viewer role.</p>
              {userError && <p role="alert" className="rounded border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">{userError}</p>}
              {userNotice && <p role="status" className="rounded border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">{userNotice}</p>}
              <form onSubmit={createUser} className="grid grid-cols-1 gap-3 md:grid-cols-4">
                <label className="text-xs text-gray-400">
                  Email
                  <input
                    type="email"
                    autoComplete="off"
                    required
                    value={newUser.email}
                    onChange={event => setNewUser(current => ({ ...current, email: event.target.value }))}
                    className="mt-1 block h-10 w-full rounded border border-gray-600 bg-gray-900 px-3 text-sm text-white"
                  />
                </label>
                <label className="text-xs text-gray-400">
                  Temporary password
                  <input
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={72}
                    required
                    value={newUser.password}
                    onChange={event => setNewUser(current => ({ ...current, password: event.target.value }))}
                    className="mt-1 block h-10 w-full rounded border border-gray-600 bg-gray-900 px-3 text-sm text-white"
                  />
                </label>
                <label className="text-xs text-gray-400">
                  Role
                  <select
                    value={newUser.role}
                    onChange={event => setNewUser(current => ({ ...current, role: event.target.value }))}
                    className="mt-1 block h-10 w-full rounded border border-gray-600 bg-gray-900 px-3 text-sm text-white"
                  >
                    <option value="admin">Admin</option>
                    <option value="analyst">Analyst</option>
                    <option value="viewer">Viewer</option>
                  </select>
                </label>
                <button
                  type="submit"
                  disabled={creatingUser}
                  className="mt-5 h-10 rounded bg-violet-500 px-4 text-sm font-medium text-white hover:bg-violet-400 disabled:opacity-60 md:self-end"
                >
                  {creatingUser ? 'Creating…' : 'Create account'}
                </button>
              </form>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead><tr className="border-b border-gray-700 text-xs uppercase text-gray-500"><th className="py-2 pr-4">Email</th><th className="py-2 pr-4">Role</th><th className="py-2">Status</th></tr></thead>
                  <tbody>
                    {users.map(account => (
                      <tr key={account.id} className="border-b border-gray-700/60">
                        <td className="py-2 pr-4 text-gray-200">{account.email}</td>
                        <td className="py-2 pr-4 capitalize text-gray-300">{account.role}</td>
                        <td className="py-2 text-gray-400">{account.is_active ? 'Active' : 'Inactive'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* User Profile */}
        <Card className="bg-gray-800 border-gray-700">
          <CardHeader><CardTitle className="flex items-center gap-2"><User className="h-5 w-5" /> User Profile</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm text-gray-400 block mb-1">Email</label>
              <div className="px-3 py-2 bg-gray-900 border border-gray-700 rounded-md text-sm">{profile?.email || 'Unavailable from backend'}</div>
            </div>
            <div>
              <label className="text-sm text-gray-400 block mb-1">Role</label>
              <div className="px-3 py-2 bg-gray-900 border border-gray-700 rounded-md text-sm text-blue-400">{profile?.role || 'Unavailable from backend'}</div>
            </div>
          </CardContent>
        </Card>

        {/* LLM Configuration */}
        <Card className="bg-gray-800 border-gray-700">
          <CardHeader><CardTitle className="flex items-center gap-2"><Globe className="h-5 w-5 text-blue-400" /> LLM Provider</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4 border-b border-gray-700 py-2 text-sm">
              <span className="text-gray-400">Provider</span>
              <span className="font-medium capitalize text-gray-100">{system?.llm?.provider || 'Unknown'}</span>
            </div>
            <div className="flex items-center justify-between gap-4 py-2 text-sm">
              <span className="text-gray-400">Configuration</span>
              <span className={system?.llm?.configured ? 'font-medium text-green-400' : 'font-medium text-yellow-300'}>
                {system?.llm?.configured ? 'Ready' : 'Not configured'}
              </span>
            </div>
            {system?.llm?.configured
              ? <p className="text-xs leading-5 text-gray-400">
                {system.llm.provider === 'openai'
                  ? `OpenAI${system.llm.model ? ` · ${system.llm.model}` : ''} is ready. Analyst/admin incident analysis will use this provider.`
                  : `The ${system.llm.provider} provider is configured on the backend.`}
              </p>
              : <div className="rounded border border-yellow-500/30 bg-yellow-500/10 p-3 text-sm text-yellow-200">
                {system?.llm?.provider === 'openai'
                  ? <>Set <code className="font-mono">OPENAI_API_KEY</code> in <code className="font-mono">backend\.env</code>, then restart the backend. The key stays on the server and must not be entered here.</>
                  : <>Choose a provider and configure its credentials in the backend environment, then restart the backend. Incident analysis will use the ML-only fallback until a provider is ready.</>}
              </div>}
          </CardContent>
        </Card>

        {/* Model Config */}
        <Card className="bg-gray-800 border-gray-700">
          <CardHeader><CardTitle className="flex items-center gap-2"><Cpu className="h-5 w-5 text-green-400" /> ML Model Configuration</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between py-2 border-b border-gray-700">
              <span className="text-gray-400">Active Model</span>
              <span className="text-white">{modelInfo?.model_name || 'Unavailable'}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-gray-700">
              <span className="text-gray-400">Dataset Mode</span>
              <span className="text-yellow-400">{modelInfo?.dataset_mode || 'Unavailable from backend'}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-gray-400">Model Version</span>
              <span className="text-white">{modelInfo?.model_version || 'Unavailable from backend'}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-gray-400">Feature Count</span>
              <span className="text-white">{modelInfo?.feature_count ?? 'Unavailable'}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-gray-400">Class Count</span>
              <span className="text-white">{modelInfo?.classes?.length ?? 'Unavailable'}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-gray-400">Model Status</span>
              <span className={system?.model?.status === 'available' ? 'text-green-400' : 'text-yellow-300'}>{system?.model?.status || 'Unavailable'}</span>
            </div>
            {modelInfo?.dataset_files?.length > 0 && <div className="py-2">
              <span className="mb-1 block text-gray-400">Training dataset files</span>
              <span className="break-words text-xs text-gray-200">{modelInfo.dataset_files.join(', ')}</span>
            </div>}
            {modelInfo?.evaluation_split_methods?.length > 0 && <div className="flex justify-between gap-4 py-2">
              <span className="text-gray-400">Evaluation methodology</span>
              <span className="text-right text-gray-200">{modelInfo.evaluation_split_methods.join(' + ')}</span>
            </div>}
            {system?.model?.training_date && <div className="flex justify-between py-2"><span className="text-gray-400">Training Timestamp</span><span className="text-white">{new Date(system.model.training_date).toLocaleString()}</span></div>}
            {randomForestMetrics && <div className="mt-4 border-t border-gray-700 pt-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                {metrics.evaluation_name || 'Saved model evaluation'}
              </p>
              {[
                ['Accuracy', randomForestMetrics.accuracy],
                ['Macro precision', randomForestMetrics.macro_precision ?? randomForestMetrics.precision],
                ['Macro recall', randomForestMetrics.macro_recall ?? randomForestMetrics.recall],
                ['Macro F1', randomForestMetrics.macro_f1 ?? randomForestMetrics.f1],
              ].filter(([, value]) => Number.isFinite(value)).map(([label, value]) => (
                <div key={label} className="flex justify-between py-1">
                  <span className="text-gray-400">{label}</span>
                  <span className="text-gray-200">{(value * 100).toFixed(2)}%</span>
                </div>
              ))}
              {metrics.splits?.exact_duplicate_grouped && (
                <div className="mt-3 rounded border border-gray-700 p-2">
                  <p className="mb-1 text-xs font-medium text-gray-300">Exact-vector grouped held-out model comparison</p>
                  {Object.entries(metrics.splits.exact_duplicate_grouped.models).map(([name, values]) => (
                    <div key={name} className="flex justify-between gap-3 py-1 text-xs">
                      <span className="text-gray-400">{name.replaceAll('_', ' ')}</span>
                      <span className="text-gray-200">
                        Accuracy {(values.accuracy * 100).toFixed(2)}% · Macro F1 {(values.macro_f1 * 100).toFixed(2)}%
                      </span>
                    </div>
                  ))}
                  <p className="mt-2 text-xs text-yellow-200">RF remains the active production model; XGBoost is an evaluated alternative.</p>
                </div>
              )}
              <p className="mt-2 text-xs text-yellow-200">
                Sampled-subset evaluation only; this is not a full-dataset performance claim.
              </p>
            </div>}
          </CardContent>
        </Card>

        {/* System Status */}
        <Card className="bg-gray-800 border-gray-700">
          <CardHeader><CardTitle className="flex items-center gap-2"><Database className="h-5 w-5 text-purple-400" /> System Status</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            {[
              { label: 'Backend API', status: system?.api || 'Unavailable', color: system?.api ? 'text-green-400' : 'text-yellow-400' },
              { label: 'Database', status: system?.database || 'Unavailable', color: system?.database === 'available' ? 'text-green-400' : 'text-yellow-400' },
              { label: 'ML Model Artifacts', status: system?.model?.status || 'Unavailable', color: system?.model?.status === 'available' ? 'text-green-400' : 'text-yellow-400' },
              { label: 'RAG / ChromaDB', status: system?.rag?.enabled ? `${system.rag.vector_store} · ${system.rag.vector_count} vectors` : 'Unavailable', color: system?.rag?.enabled ? 'text-green-400' : 'text-yellow-400' },
              { label: 'LLM Provider', status: system?.llm?.configured ? `${system.llm.provider} configured` : 'Not configured', color: system?.llm?.configured ? 'text-green-400' : 'text-yellow-400' },
              { label: 'Response execution', status: system?.security?.response_execution_mode || 'Unknown', color: 'text-yellow-400' },
            ].map(s => (
              <div key={s.label} className="flex justify-between py-2 border-b border-gray-700 last:border-0">
                <span className="text-gray-400">{s.label}</span>
                <span className={`font-medium ${s.color}`}>{s.status}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

    </div>
  )
}
