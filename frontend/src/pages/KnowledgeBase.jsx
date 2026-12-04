import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BookOpen, UploadCloud, Search, RefreshCw } from 'lucide-react';
import api from '../api';
import { useAuth } from '../auth';

const KnowledgeBase = () => {
  const { user } = useAuth();
  const [isUploading, setIsUploading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [documents, setDocuments] = useState([]);
  const [status, setStatus] = useState(null);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const canUpload = user?.role === 'admin' || user?.role === 'analyst';
  const chooseFile = selected => {
    if (!selected) return;
    if (!/\.(txt|md|pdf)$/i.test(selected.name)) {
      setFile(null);
      setError('Unsupported file type. Upload a TXT, MD, or PDF file.');
    } else if (selected.size > 10 * 1024 * 1024) {
      setFile(null);
      setError('File exceeds the 10 MiB upload limit.');
    } else {
      setError('');
      setFile(selected);
    }
  };

  const loadKnowledge = async () => {
    setLoading(true);
    setError('');
    try {
      const [documentsResponse, statusResponse] = await Promise.all([
        api.get('/knowledge/'),
        api.get('/knowledge/status'),
      ]);
      setDocuments(documentsResponse.data);
      setStatus(statusResponse.data);
    } catch (err) {
      setError(err.userMessage || err.message || 'Unable to load the knowledge base.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    Promise.all([api.get('/knowledge/'), api.get('/knowledge/status')])
      .then(([documentsResponse, statusResponse]) => {
        setDocuments(documentsResponse.data);
        setStatus(statusResponse.data);
      })
      .catch(err => setError(err.userMessage || err.message || 'Unable to load the knowledge base.'))
      .finally(() => setLoading(false));
  }, []);

  const handleUpload = async () => {
    if (!file) return;
    setIsUploading(true);
    const formData = new FormData();
    formData.append("file", file);
    try {
      const response = await api.post('/knowledge/upload', formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      setNotice(`Document indexed: ${response.data.chunks_indexed} chunks.`);
      await loadKnowledge();
    } catch(err) {
      setError(err.userMessage || err.response?.data?.detail || err.message || 'Document upload failed.');
    } finally {
      setIsUploading(false);
      setFile(null);
    }
  };

  const searchKnowledge = async event => {
    event.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    setError('');
    try {
      const response = await api.post('/knowledge/search', { query: searchQuery.trim(), top_k: 5 });
      setSearchResults(response.data);
      setHasSearched(true);
    } catch (err) {
      setError(err.userMessage || err.message || 'Knowledge search failed.');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="min-h-screen space-y-6 bg-gray-900 p-4 text-white sm:p-6 lg:p-8">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-400">Knowledge retrieval</p>
        <h1 className="mt-1 flex items-center gap-3 text-2xl font-semibold sm:text-3xl"><BookOpen className="h-8 w-8 text-blue-400" /> Knowledge Base</h1>
      </header>
      {status && <div className="flex flex-wrap gap-3 text-xs">
        <span className={`rounded-full border px-3 py-1 ${status.enabled ? 'border-green-500/30 text-green-300' : 'border-yellow-500/30 text-yellow-200'}`}>RAG {status.enabled ? 'Enabled' : 'Unavailable'}</span>
        <span className="rounded-full border border-gray-700 px-3 py-1 text-gray-300">{status.vector_store || 'No vector store'}</span>
        <span className="rounded-full border border-gray-700 px-3 py-1 text-gray-300">Embedding: {status.embedding_model || 'Unavailable'}</span>
        <span className="rounded-full border border-gray-700 px-3 py-1 text-gray-300">{status.indexed_documents} indexed · {status.chunks} chunks</span>
      </div>}
      {error && <p role="alert" className="rounded border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
      {notice && <p role="status" className="rounded border border-green-500/30 bg-green-500/10 p-3 text-sm text-green-300">{notice}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="space-y-6">
          <Card className="bg-gray-800 border-gray-700">
            <CardHeader>
              <CardTitle>Ingest Documents</CardTitle>
            </CardHeader>
            <CardContent>
              {canUpload ? <div className="border-2 border-dashed border-gray-600 rounded-lg p-8 flex flex-col items-center justify-center text-center">
                <UploadCloud className="h-10 w-10 text-gray-400 mb-4" />
                <p className="text-sm text-gray-300 mb-4">Upload text knowledge sources (.txt, .md, .pdf · max 10 MiB).</p>
                <input 
                  type="file" 
                  accept=".txt,.md,.pdf" 
                  onChange={e => chooseFile(e.target.files?.[0])}
                  className="mb-4 text-sm text-gray-400"
                />
                <button 
                  onClick={handleUpload}
                  disabled={isUploading || !file}
                  className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 px-6 py-2 rounded-md font-medium flex items-center gap-2"
                >
                  {isUploading ? <RefreshCw className="h-4 w-4 animate-spin" /> : 'Upload File'}
                </button>
              </div> : <p className="rounded-lg border border-gray-700 p-4 text-sm text-gray-400">Knowledge document uploads require analyst or admin permissions.</p>}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-2">
          <Card className="bg-gray-800 border-gray-700 h-full">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Indexed Documents</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? <p role="status" className="text-gray-400">Loading indexed documents…</p> : documents.length === 0 ? <p className="text-gray-500">No documents indexed. Upload a TXT or MD source to build the retrieval index.</p> : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-700 text-gray-400">
                    <th className="pb-3 font-medium">Title</th>
                    <th className="pb-3 font-medium">Format</th>
                    <th className="pb-3 font-medium">Chunks</th>
                    <th className="pb-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {documents.map((doc) => (
                    <tr key={doc.id} className="border-b border-gray-700/50 hover:bg-gray-750">
                      <td className="py-4 text-gray-200">{doc.title}</td>
                      <td className="py-4 text-gray-400 text-sm">{doc.file_type}</td>
                      <td className="py-4 text-gray-400 text-sm">{doc.chunk_count}</td>
                      <td className="py-4">
                        <span className={`px-2 py-1 rounded text-xs ${doc.is_indexed ? 'bg-green-500/10 text-green-500' : 'bg-yellow-500/10 text-yellow-500'}`}>
                          {doc.is_indexed ? "Indexed" : "Failed/ML-Only"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
      <Card className="bg-gray-800 border-gray-700">
        <CardHeader><CardTitle>Search indexed knowledge</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={searchKnowledge} className="flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="knowledge-search">Knowledge search query</label>
            <input id="knowledge-search" value={searchQuery} onChange={event => setSearchQuery(event.target.value)} placeholder="Search indexed source text" className="min-w-0 flex-1 rounded border border-gray-700 bg-gray-900 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none" />
            <button disabled={searching || !searchQuery.trim()} className="inline-flex items-center justify-center gap-2 rounded bg-blue-600 px-4 py-2 text-sm hover:bg-blue-500 disabled:opacity-50"><Search className="h-4 w-4" />{searching ? 'Searching…' : 'Search'}</button>
          </form>
          {searchResults.length > 0 && <ul className="mt-4 space-y-3">{searchResults.map(result => <li key={result.chunk_id} className="rounded border border-gray-700 p-4"><div className="flex flex-wrap justify-between gap-2"><strong className="text-sm text-gray-100">{result.document_title}</strong><span className="text-xs text-gray-400">Relevance {Number(result.similarity_score).toFixed(3)}</span></div><p className="mt-2 whitespace-pre-wrap text-sm text-gray-300">{result.content}</p><p className="mt-2 break-all font-mono text-xs text-gray-500">Source chunk: {result.chunk_id}</p></li>)}</ul>}
          {!searching && hasSearched && searchResults.length === 0 && <p className="mt-4 text-sm text-gray-500">No matching source chunks were returned.</p>}
        </CardContent>
      </Card>
    </div>
  );
};

export default KnowledgeBase;
