import { useCallback, useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Upload, FileText, CheckCircle, AlertCircle, Loader } from 'lucide-react';
import api from '../api';
import { useAuth } from '../auth';

const Logs = () => {
  const { user } = useAuth();
  const [file, setFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadStatus, setUploadStatus] = useState(null);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [logs, setLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [logsError, setLogsError] = useState(null);
  const canUpload = user?.role === 'admin' || user?.role === 'analyst';

  const fetchLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const response = await api.get('/logs/', { params: { limit: 100, search: search || undefined } });
      setLogs(response.data);
      setLogsError(null);
    } catch (err) {
      setLogsError(err.userMessage || err.message || 'Unable to load recent logs.');
    } finally {
      setLogsLoading(false);
    }
  }, [search]);

  useEffect(() => {
    api.get('/logs/', { params: { limit: 100, search: search || undefined } })
      .then(response => {
        setLogs(response.data)
        setLogsError(null)
      })
      .catch(err => setLogsError(err.userMessage || err.message || 'Unable to load recent logs.'))
      .finally(() => setLogsLoading(false));
  }, [search]);

  const validateFile = selectedFile => {
    if (selectedFile) {
      if (!/\.(csv|json)$/i.test(selectedFile.name)) {
        setFile(null);
        setError('Unsupported file type. Please upload CSV or JSON logs.');
      } else if (selectedFile.size > 10 * 1024 * 1024) {
        setFile(null);
        setError('File exceeds the 10 MiB upload limit.');
      } else {
        setFile(selectedFile);
        setError(null);
      }
    }
  };

  const handleFileChange = e => validateFile(e.target.files?.[0]);

  const handleUpload = async () => {
    if (!file || !canUpload) return;
    
    setIsUploading(true);
    setUploadStatus(null);
    setError(null);
    setUploadProgress(0);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await api.post('/logs/upload', formData, {
        onUploadProgress: event => {
          if (event.total) setUploadProgress(Math.round((event.loaded * 100) / event.total));
        },
      });
      setUploadStatus(response.data);
      await fetchLogs();
    } catch (err) {
      setError(err.userMessage || err.response?.data?.detail || err.message || 'Log upload failed.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="p-8 bg-gray-900 min-h-screen text-white">
      <header className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-400">Detect</p>
        <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">Log Analysis & Ingestion</h1>
        <p className="mt-2 text-sm text-gray-400">Upload real CSV/JSON flow records to persist model predictions and generated alerts.</p>
      </header>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <Card className="bg-gray-800 border-gray-700">
          <CardHeader>
            <CardTitle>Upload Security Logs</CardTitle>
          </CardHeader>
          <CardContent>
            {canUpload ? <div
              onDragOver={event => { event.preventDefault(); setIsDragging(true) }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={event => { event.preventDefault(); setIsDragging(false); validateFile(event.dataTransfer.files?.[0]) }}
              className={`border-2 border-dashed rounded-lg p-10 flex flex-col items-center justify-center bg-gray-900/50 transition-colors ${isDragging ? 'border-blue-400 bg-blue-500/10' : 'border-gray-600 hover:bg-gray-800/80'}`}
            >
              <Upload className="h-10 w-10 text-gray-400 mb-4" />
              <p className="text-gray-300 mb-2">Drop a file here or select it to upload</p>
              <p className="text-sm text-gray-500 mb-6">CSV or JSON · Maximum 10 MiB</p>
              <input
                type="file"
                id="file-upload"
                className="hidden"
                accept=".csv,.json"
                onChange={handleFileChange}
              />
              <label 
                htmlFor="file-upload"
                className="cursor-pointer bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-md font-medium transition-colors"
              >
                Select File
              </label>
            </div> : <p className="rounded-lg border border-gray-700 bg-gray-900 p-4 text-sm text-gray-400">Your role is read-only. Log uploads require analyst or admin permissions.</p>}

            {file && (
              <div className="mt-6 flex items-center justify-between p-4 bg-gray-900 rounded-md border border-gray-700">
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-blue-400" />
                  <span className="max-w-48 truncate text-gray-200">{file.name}</span>
                </div>
                <button
                  onClick={handleUpload}
                  disabled={isUploading}
                  className="bg-green-600 hover:bg-green-700 px-4 py-2 rounded text-sm disabled:opacity-50 flex items-center gap-2"
                >
                  {isUploading ? <Loader className="h-4 w-4 animate-spin" /> : 'Upload & Analyze'}
                </button>
              </div>
            )}
            {isUploading && <div className="mt-4" role="status"><div className="mb-1 flex justify-between text-xs text-gray-400"><span>Uploading and processing</span><span>{uploadProgress}%</span></div><progress className="h-2 w-full accent-blue-500" value={uploadProgress} max="100" /></div>}

            {error && (
              <div className="mt-4 p-4 bg-red-500/10 border border-red-500/50 rounded-md flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-red-500 mt-0.5" />
                <p className="text-red-400 text-sm">{error}</p>
              </div>
            )}

            {uploadStatus && (
              <div className="mt-4 p-4 bg-green-500/10 border border-green-500/50 rounded-md flex items-start gap-3">
                <CheckCircle className="h-5 w-5 text-green-500 mt-0.5" />
                <div className="text-sm">
                  <p className="text-green-400 font-medium mb-1">Upload Successful</p>
                  <p className="text-gray-300">Processed Records: {uploadStatus.processed || 0}</p>
                  <p className="text-gray-300">Threats Detected: {uploadStatus.alerts_generated || 0}</p>
                  <p className="mt-2 text-xs text-gray-400">Predictions and alerts are persisted by the backend and can be reviewed in Alerts and Incidents.</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-gray-800 border-gray-700">
          <CardHeader>
            <CardTitle>Recent Log Events</CardTitle>
          </CardHeader>
          <CardContent>
            <label className="mb-4 block"><span className="sr-only">Search by filename</span><input value={search} onChange={event => { setLogsLoading(true); setSearch(event.target.value) }} placeholder="Search filenames" className="w-full rounded border border-gray-700 bg-gray-900 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none" /></label>
            {logsLoading ? <p role="status" className="py-6 text-center text-gray-400">Loading recent log events…</p>
              : logsError ? <p role="alert" className="py-6 text-red-400">{logsError}</p> : logs.length ? (
              <div className="space-y-3">
                {logs.map(log => {
                  const threats = log.predictions?.filter(prediction => prediction.label !== 'BENIGN') || [];
                  return <article key={log.id} className="rounded-lg border border-gray-700 p-3 text-sm">
                    <div className="flex justify-between gap-3"><span className="truncate text-gray-200">{log.filename}</span><span className="shrink-0 text-gray-400">{log.status}</span></div>
                    <p className="mt-2 text-xs text-gray-500">{log.created_at ? new Date(log.created_at).toLocaleString() : '—'} · {log.predictions?.length || 0} predictions · {log.alert_count} alerts</p>
                    {log.source_ip || log.destination_ip || log.protocol
                      ? <p className="mt-1 truncate font-mono text-xs text-gray-400" title={`${log.source_ip || 'Source not in file'} → ${log.destination_ip || 'Destination not in file'}`}>
                        {log.source_ip || 'Source not in file'} <span className="text-gray-600">→</span> {log.destination_ip || 'Destination not in file'}{log.protocol ? ` · Protocol ${log.protocol}` : ''}
                      </p>
                      : <p className="mt-1 text-xs text-gray-500">IP addresses were not included in this source file.</p>}
                    {threats.length > 0 && <p className="mt-1 text-xs text-orange-300">{threats.map(prediction => `${prediction.label} ${(prediction.confidence * 100).toFixed(1)}%`).join(', ')}</p>}
                  </article>
                })}
              </div>
            ) : (
              <div className="text-center py-12 text-gray-500">No matching log events are available from the backend.</div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Logs;
