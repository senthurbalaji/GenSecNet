import { useState, useEffect } from 'react'
import { BarChart2, Cpu, Clock, AlertTriangle, CheckCircle, Info } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell
} from 'recharts'
import api from '../api'
import { useAuth } from '../auth'

const COLORS = ['#21d6a1', '#4d8dce', '#ffc928', '#f0444b']

export default function ThreatDetection() {
  const { user } = useAuth()
  const [features, setFeatures] = useState('{}')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [metrics, setMetrics] = useState(null)
  const [modelInfo, setModelInfo] = useState(null)
  const [systemStatus, setSystemStatus] = useState(null)
  const [featureNames, setFeatureNames] = useState(null)
  const [loadingMeta, setLoadingMeta] = useState(true)
  const [metadataError, setMetadataError] = useState('')
  const canPredict = user?.role === 'admin' || user?.role === 'analyst'

  useEffect(() => {
    Promise.allSettled([
      api.get('/detection/metrics'),
      api.get('/detection/model-info'),
      api.get('/system/status'),
    ]).then(([metricsResult, infoResult, statusResult]) => {
      const errors = []
      if (metricsResult.status === 'fulfilled') setMetrics(metricsResult.value.data)
      else errors.push('evaluation metrics')
      if (infoResult.status === 'fulfilled') {
        const info = infoResult.value.data
        setModelInfo(info)
        const feats = Array.isArray(info.features) ? info.features : []
        setFeatureNames(feats)
        if (feats.length) {
          const template = Object.fromEntries(feats.map(feature => [feature, 0]))
          setFeatures(JSON.stringify(template, null, 2))
        } else errors.push('model feature schema')
      } else errors.push('model information')
      if (statusResult.status === 'fulfilled') setSystemStatus(statusResult.value.data)
      else errors.push('model status')
      if (errors.length) setMetadataError(`Unable to load ${errors.join(' and ')} from the backend.`)
    }).finally(() => setLoadingMeta(false))
  }, [])

  const handlePredict = async () => {
    setLoading(true)
    setResult(null)
    setError(null)
    try {
      const parsed = JSON.parse(features)
      const res = await api.post('/detection/predict', { features: parsed })
      setResult(res.data)
    } catch (e) {
      setError(e.userMessage || e.response?.data?.detail || e.message || 'Prediction failed.')
    } finally {
      setLoading(false)
    }
  }

  const evaluationSplit = metrics?.splits?.exact_duplicate_grouped
  const comparisonModels = evaluationSplit?.models || {}
  const rfMetrics = comparisonModels.random_forest || metrics?.random_forest
  const metricCards = rfMetrics ? [
    { label: 'Accuracy', value: Number.isFinite(rfMetrics.accuracy) ? `${(rfMetrics.accuracy * 100).toFixed(2)}%` : '—' },
    { label: 'Macro precision', value: Number.isFinite(rfMetrics.macro_precision ?? rfMetrics.precision) ? `${((rfMetrics.macro_precision ?? rfMetrics.precision) * 100).toFixed(2)}%` : '—' },
    { label: 'Macro recall', value: Number.isFinite(rfMetrics.macro_recall ?? rfMetrics.recall) ? `${((rfMetrics.macro_recall ?? rfMetrics.recall) * 100).toFixed(2)}%` : '—' },
    { label: 'Macro F1', value: Number.isFinite(rfMetrics.macro_f1 ?? rfMetrics.f1) ? `${((rfMetrics.macro_f1 ?? rfMetrics.f1) * 100).toFixed(2)}%` : '—' },
    { label: 'Evaluated flows', value: evaluationSplit?.test_rows ?? metrics.dataset_size ?? '—' },
    { label: 'Classes', value: modelInfo?.classes?.length ?? Object.keys(metrics.sampled_class_distribution || metrics.class_distribution || {}).length },
  ] : []

  const perClassMetrics = Object.entries(rfMetrics?.per_class || {})
    .map(([name, values]) => ({ name, f1: values['f1-score'] }))
  const confusionLabels = rfMetrics?.confusion_matrix_labels || []
  const confusionData = rfMetrics?.confusion_matrix?.length === 2 ? [
    { name: `True ${confusionLabels[0]} · Predicted ${confusionLabels[0]}`, value: rfMetrics.confusion_matrix[0][0] },
    { name: `True ${confusionLabels[0]} · Predicted ${confusionLabels[1]}`, value: rfMetrics.confusion_matrix[0][1] },
    { name: `True ${confusionLabels[1]} · Predicted ${confusionLabels[0]}`, value: rfMetrics.confusion_matrix[1][0] },
    { name: `True ${confusionLabels[1]} · Predicted ${confusionLabels[1]}`, value: rfMetrics.confusion_matrix[1][1] },
  ] : []

  return (
    <div className="p-8 space-y-8 min-h-screen bg-gray-900 text-white">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-400">Detect · Model evidence</p>
        <h1 className="mt-1 flex items-center gap-3 text-2xl font-semibold sm:text-3xl"><BarChart2 className="h-8 w-8 text-blue-400" /> Threat Detection</h1>
      </header>

      {loadingMeta && <p role="status" className="text-gray-400">Loading model info…</p>}
      {metadataError && <p role="alert" className="rounded border border-yellow-500/30 bg-yellow-500/10 p-3 text-sm text-yellow-200">{metadataError}</p>}
      {!loadingMeta && !metrics && <p className="rounded border border-gray-700 p-4 text-sm text-gray-400">No model evaluation metrics are available from the backend.</p>}

      {/* Metrics Grid */}
      {metricCards.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {metricCards.map(m => (
            <Card key={m.label} className="bg-gray-800 border-gray-700">
              <CardContent className="pt-4 pb-3 text-center">
                <p className="text-gray-400 text-xs mb-1">{m.label}</p>
                <p className="text-xl font-bold text-white">{m.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Dataset Mode Warning */}
      {modelInfo && (
        <div className={`flex items-start gap-3 p-4 rounded-lg border text-sm ${
          modelInfo.dataset_mode?.startsWith('cicids2017_subset')
            ? 'bg-yellow-500/10 border-yellow-500/30 text-yellow-300'
            : modelInfo.dataset_mode?.startsWith('cicids2017')
              ? 'bg-yellow-500/10 border-yellow-500/30 text-yellow-300'
              : 'bg-orange-500/10 border-orange-500/30 text-orange-300'
        }`}>
          <Info className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <strong>Active model: {modelInfo.model_name} · {modelInfo.model_version}</strong>
            <p className="text-xs mt-0.5 opacity-80">
              {modelInfo.dataset_mode?.startsWith('cicids2017_subset')
                ? `Subset evaluation on ${metrics?.dataset_size?.toLocaleString() || 'a recorded subset'} flows (${Object.entries(metrics?.class_distribution || {}).map(([name, count]) => `${Number(count).toLocaleString()} ${name}`).join(' / ')}). NOT a full-dataset benchmark.`
                : metrics?.evaluation_name
                  ? `${metrics.evaluation_name}; sampled evaluation only, not full-dataset or deployment accuracy.`
                  : `Dataset mode: ${modelInfo.dataset_mode}. Evaluation details are unavailable.`
              }
            </p>
            <p className="mt-2 text-xs opacity-90">
              Status: {systemStatus?.model?.status || 'Unavailable'} · Features: {modelInfo.feature_count ?? '—'} · Classes: {modelInfo.classes?.length ?? '—'}
            </p>
            {modelInfo.dataset_files?.length > 0 && (
              <p className="mt-1 text-xs opacity-80">Dataset files: {modelInfo.dataset_files.join(', ')}</p>
            )}
            {modelInfo.evaluation_split_methods?.length > 0 && (
              <p className="mt-1 text-xs opacity-80">Evaluation methodology: {modelInfo.evaluation_split_methods.join(' and ')} split</p>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {perClassMetrics.length > 0 && (
          <Card className="bg-gray-800 border-gray-700">
            <CardHeader><CardTitle>Active RF per-class F1 · {evaluationSplit ? 'exact-vector grouped split' : 'saved evaluation'}</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={Math.max(260, perClassMetrics.length * 28)}>
                <BarChart data={perClassMetrics} layout="vertical" margin={{ left: 18, right: 12 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2a354a" />
                  <XAxis type="number" domain={[0, 1]} tick={{ fill: '#7189a8' }} />
                  <YAxis type="category" dataKey="name" width={150} tick={{ fill: '#7189a8', fontSize: 12 }} />
                  <Tooltip formatter={value => Number(value).toFixed(3)} contentStyle={{ background: '#151e2f', border: '1px solid #2b3850', color: '#f4f6fc' }} />
                  <Bar dataKey="f1" fill="#4d8dce" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}
        {Object.keys(comparisonModels).length > 0 && (
          <Card className="bg-gray-800 border-gray-700">
            <CardHeader><CardTitle>Grouped split model comparison</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-gray-400"><tr><th className="py-2">Model</th><th className="py-2">Accuracy</th><th className="py-2">Macro F1</th><th className="py-2">Weighted F1</th></tr></thead>
                <tbody>{Object.entries(comparisonModels).map(([name, values]) => (
                  <tr key={name} className="border-t border-gray-700">
                    <td className="py-2 capitalize">{name.replaceAll('_', ' ')}</td>
                    <td className="py-2">{(values.accuracy * 100).toFixed(2)}%</td>
                    <td className="py-2">{(values.macro_f1 * 100).toFixed(2)}%</td>
                    <td className="py-2">{(values.weighted_f1 * 100).toFixed(2)}%</td>
                  </tr>
                ))}</tbody>
              </table>
              <p className="mt-3 text-xs text-yellow-200">RF remains the active production model; XGBoost is an evaluated alternative.</p>
            </CardContent>
          </Card>
        )}
        {/* Confusion Matrix Bar */}
        {confusionData.length > 0 && (
          <Card className="bg-gray-800 border-gray-700">
            <CardHeader><CardTitle>Confusion Matrix (Test Set)</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={confusionData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2a354a" />
                  <XAxis dataKey="name" tick={{ fill: '#7189a8', fontSize: 12 }} />
                  <YAxis tick={{ fill: '#7189a8' }} />
                  <Tooltip contentStyle={{ background: '#151e2f', border: '1px solid #2b3850', color: '#f4f6fc' }} />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {confusionData.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        {/* Live Predict */}
        <Card className="bg-gray-800 border-gray-700">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Cpu className="h-5 w-5 text-blue-400" /> Manual Prediction Sandbox
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-gray-400">
              {featureNames
                ? `Analysts may submit a ${featureNames.length}-feature JSON vector for model inference. The prefilled zero vector is synthetic, not observed traffic; replace it with real telemetry before drawing conclusions.`
                : 'The backend feature schema is unavailable; inference is disabled until it can be loaded.'}
            </p>
            {!canPredict && <p className="rounded border border-gray-700 p-3 text-sm text-gray-400">Read-only role: manual predictions require analyst or admin permissions.</p>}
            <textarea
              aria-label="Model feature vector JSON"
              disabled={!canPredict || !featureNames?.length}
              className="w-full bg-gray-900 border border-gray-700 rounded-md p-3 font-mono text-sm text-gray-200 h-48 resize-none focus:outline-none focus:border-blue-500"
              value={features}
              onChange={e => setFeatures(e.target.value)}
            />
            <button
              onClick={handlePredict}
              disabled={loading || !canPredict || !featureNames?.length}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 py-2 rounded-md font-medium transition-colors flex items-center justify-center gap-2"
            >
              {loading ? <><Clock className="h-4 w-4 animate-spin" /> Running...</> : 'Run Prediction'}
            </button>

            {error && (
              <div role="alert" className="p-3 bg-red-500/10 border border-red-500/30 rounded text-red-400 text-sm whitespace-pre-wrap">
                {Array.isArray(error) ? error.map(e => e.msg).join('\n') : error}
              </div>
            )}

            {result && (
              <div className={`p-4 rounded-lg border ${result.prediction === 'BENIGN' ? 'bg-green-500/10 border-green-500/30' : 'bg-red-500/10 border-red-500/30'}`}>
                <div className="flex items-center gap-3 mb-2">
                  {result.prediction === 'BENIGN'
                    ? <CheckCircle className="h-6 w-6 text-green-500" />
                    : <AlertTriangle className="h-6 w-6 text-red-500" />
                  }
                  <span className="text-lg font-bold">{result.prediction}</span>
                </div>
                <p className="text-sm text-gray-400">Confidence: <span className="text-white">{(result.confidence * 100).toFixed(1)}%</span></p>
                <p className="text-sm text-gray-400">Latency: <span className="text-white">{result.latency_ms.toFixed(1)} ms</span></p>
                <p className="text-sm text-gray-400">Model: <span className="text-white">{result.model_version}</span></p>
                <p className="text-sm text-gray-400">Dataset Mode: <span className="text-yellow-300">{result.dataset_mode}</span></p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
