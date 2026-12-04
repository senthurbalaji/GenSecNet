import { useEffect, useState } from 'react'
import { BrowserRouter as Router, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom'
import {
  Shield, LayoutDashboard, Bell, FileText, Settings as SettingsIcon,
  BookOpen, ShieldCheck, BarChart2, Search, LogOut, Menu, X, ClipboardList,
  Activity, ChevronRight
} from 'lucide-react'
import Dashboard from './pages/Dashboard'
import Alerts from './pages/Alerts'
import Logs from './pages/Logs'
import Incidents from './pages/Incidents'
import IncidentDetails from './pages/IncidentDetails'
import KnowledgeBase from './pages/KnowledgeBase'
import ThreatDetection from './pages/ThreatDetection'
import Playbooks from './pages/Playbooks'
import Reports from './pages/Reports'
import AuditLogs from './pages/AuditLogs'
import SettingsPage from './pages/SettingsPage'
import Login from './pages/Login'
import Register from './pages/Register'
import api from './api'
import { AuthContext } from './auth'

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard', section: 'Monitor' },
  { to: '/alerts', icon: Bell, label: 'Live Alerts' },
  { to: '/logs', icon: FileText, label: 'Log Ingestion' },
  { to: '/incidents', icon: Shield, label: 'Incidents', section: 'Investigate' },
  { to: '/detection', icon: BarChart2, label: 'Threat Detection' },
  { to: '/knowledge', icon: BookOpen, label: 'Knowledge Base', section: 'Respond' },
  { to: '/playbooks', icon: ShieldCheck, label: 'Playbooks' },
  { to: '/audit', icon: ClipboardList, label: 'Audit Logs', section: 'Governance' },
  { to: '/reports', icon: Search, label: 'Reports' },
  { to: '/settings', icon: SettingsIcon, label: 'Settings' },
]

const PAGE_INFO = [
  { match: /^\/$/, title: 'Security Dashboard', description: 'Operational overview of detections, incidents, and response activity.' },
  { match: /^\/alerts/, title: 'Live Alerts', description: 'Review model-backed detections and route confirmed alerts into incidents.' },
  { match: /^\/logs/, title: 'Log Ingestion', description: 'Upload real flow records for model inference and persistent alerting.' },
  { match: /^\/incidents/, title: 'Incidents', description: 'Track investigations and cases linked to persisted alert evidence.' },
  { match: /^\/incident\//, title: 'Incident Investigation', description: 'Review timeline, model evidence, retrieved context, and response actions.' },
  { match: /^\/detection/, title: 'Threat Detection', description: 'Inspect the active model and run an explicitly labelled inference.' },
  { match: /^\/knowledge/, title: 'Knowledge Base', description: 'Index and retrieve attributed response and investigation sources.' },
  { match: /^\/playbooks/, title: 'Response Center', description: 'Review approved response actions and simulation outcomes.' },
  { match: /^\/audit/, title: 'Audit Logs', description: 'Inspect persisted investigation and response activity.' },
  { match: /^\/reports/, title: 'Incident Reports', description: 'Generate evidence-backed reports from persisted incident records.' },
  { match: /^\/settings/, title: 'System & Model Status', description: 'View live service configuration and active model metadata.' },
]

function NavLink({ to, icon: Icon, label, onClick, section }) {
  const location = useLocation()
  const active = to === '/' ? location.pathname === to : location.pathname === to || location.pathname.startsWith(`${to}/`)
  return (
    <>
    {section && <p className="mb-2 mt-6 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-600 first:mt-0">{section}</p>}
    <Link
      to={to}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      aria-label={label}
      title={label}
      className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] transition-colors
        ${active
          ? 'bg-violet-500/15 font-semibold text-violet-200 ring-1 ring-inset ring-violet-400/20'
          : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
        }`}
    >
      <Icon className={`h-[17px] w-[17px] shrink-0 ${active ? 'text-violet-300' : 'text-slate-500 group-hover:text-slate-300'}`} />
      {label}
      {active && <ChevronRight className="ml-auto h-3.5 w-3.5 text-violet-300" />}
    </Link>
    </>
  )
}

function Layout({ setAuth, setUser, user }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [systemStatus, setSystemStatus] = useState(null)
  const [statusLoading, setStatusLoading] = useState(true)
  const location = useLocation()
  const pageInfo = PAGE_INFO.find(page => page.match.test(location.pathname)) || PAGE_INFO[0]

  useEffect(() => {
    api.get('/system/status')
      .then(response => setSystemStatus(response.data))
      .catch(() => setSystemStatus(null))
      .finally(() => setStatusLoading(false))
  }, [])

  const logout = () => {
    localStorage.removeItem('token')
    setUser(null)
    setAuth(false)
  }

  return (
    <AuthContext.Provider value={{ user }}>
      <div className="flex h-dvh min-h-[560px] overflow-hidden bg-[#080b14] text-slate-100">
        {menuOpen && <button aria-label="Close navigation" onClick={() => setMenuOpen(false)} className="fixed inset-0 z-30 bg-slate-950/80 backdrop-blur-sm md:hidden" />}
        <aside className={`app-sidebar fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col border-r border-[#171e2b] bg-[#0b0f1b] shadow-2xl shadow-black/20 transition-transform duration-200 md:static md:w-16 md:translate-x-0 lg:w-[264px] ${menuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
          <div className="app-sidebar-header flex min-h-[82px] items-center justify-between gap-3 border-b border-[#171e2b] px-5">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-violet-400 shadow-[0_0_18px_rgba(139,92,246,0.28)]">
                <Shield className="h-5 w-5 text-white" />
              </div>
              <div className="app-sidebar-brand-copy">
                <span className="block text-[15px] font-bold tracking-wide text-white">GenSecNet</span>
                <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-[0.15em] text-slate-500">Threat Mitigation</span>
              </div>
            </div>
            <button aria-label="Close navigation" className="rounded-lg p-2 text-slate-400 hover:bg-white/5 md:hidden" onClick={() => setMenuOpen(false)}><X className="h-5 w-5" /></button>
          </div>
          <div className="mx-4 mt-4 flex items-center gap-2 rounded-lg border border-[#3c2d68] bg-[#201a3a] px-3 py-2">
            <Activity className="h-3.5 w-3.5 text-violet-300" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-violet-200/80">Security Operations Center</span>
          </div>
          <nav aria-label="Main navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
            {navItems.map(item => <NavLink key={item.to} {...item} onClick={() => setMenuOpen(false)} />)}
          </nav>
          <div className="border-t border-[#171e2b] p-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-slate-600 to-slate-800 text-xs font-bold text-white">{user?.email?.slice(0, 1).toUpperCase() || 'U'}</div>
              <div className="app-sidebar-user-details min-w-0 flex-1">
                <span className="block truncate text-xs font-medium text-slate-200">{user?.email || 'Validating account'}</span>
                <span className="mt-0.5 block text-[10px] uppercase tracking-wider text-slate-500">{user?.role || 'Role unavailable'}</span>
              </div>
              <button aria-label="Log out" onClick={logout} title="Log out" className="rounded-lg p-2 text-slate-500 transition hover:bg-white/5 hover:text-slate-200"><LogOut className="h-4 w-4" /></button>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1 overflow-y-auto">
          <div className="sticky top-0 z-20 flex items-center justify-between border-b border-[#171e2b] bg-[#0b0f1b]/95 px-4 py-3 backdrop-blur-xl md:hidden">
            <div className="flex items-center gap-3">
              <button aria-label="Open navigation" onClick={() => setMenuOpen(true)} className="rounded-lg border border-white/10 p-2 text-slate-300 hover:bg-white/5"><Menu className="h-4 w-4" /></button>
              <span className="text-sm font-semibold text-white">GenSecNet</span>
            </div>
            <span className={`flex items-center gap-2 text-[11px] ${systemStatus?.api === 'available' ? 'text-emerald-300' : 'text-slate-400'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${systemStatus?.api === 'available' ? 'bg-emerald-400' : 'bg-slate-500'}`} />
              {statusLoading ? 'Checking' : systemStatus?.api === 'available' ? 'Operational' : 'Unavailable'}
            </span>
          </div>
          <header className="flex min-h-[112px] flex-wrap items-center justify-between gap-4 border-b border-[#171e2b] px-5 py-5 sm:px-8 lg:px-10">
            <div className="min-w-0">
              <div className="mb-1 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                <span>GenSecNet</span><ChevronRight className="h-3 w-3" /><span className="text-violet-300">{pageInfo.title}</span>
              </div>
              <h1 className="text-2xl font-semibold tracking-tight text-white">{pageInfo.title}</h1>
              <p className="mt-1 max-w-2xl text-sm text-slate-400">{pageInfo.description}</p>
            </div>
            <div className="flex items-center gap-3">
              <div aria-live="polite" className={`hidden items-center gap-2 rounded-full border px-3 py-2 text-xs sm:flex ${systemStatus?.api === 'available' ? 'border-emerald-400/15 bg-emerald-400/[0.06] text-emerald-300' : 'border-slate-700 bg-slate-800/50 text-slate-400'}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${systemStatus?.api === 'available' ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-slate-500'}`} />
                {statusLoading ? 'Checking services' : systemStatus?.api === 'available' && systemStatus?.database === 'available' ? 'System operational' : 'System status unavailable'}
              </div>
              <div className="hidden items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-2 sm:flex">
                <div className="min-w-0 text-right">
                  <span className="block max-w-40 truncate text-xs font-medium text-slate-200">{user?.email || 'User unavailable'}</span>
                  <span className="mt-0.5 inline-flex rounded-md border border-violet-400/15 bg-violet-400/[0.07] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-violet-200">{user?.role || 'unknown'}</span>
                </div>
              </div>
            </div>
          </header>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/alerts" element={<Alerts />} />
            <Route path="/logs" element={<Logs />} />
            <Route path="/incidents" element={<Incidents />} />
            <Route path="/incident/:id?" element={<IncidentDetails />} />
            <Route path="/detection" element={<ThreatDetection />} />
            <Route path="/knowledge" element={<KnowledgeBase />} />
            <Route path="/playbooks" element={<Playbooks />} />
            <Route path="/audit" element={<AuditLogs />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>
      </div>
    </AuthContext.Provider>
  )
}

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(!!localStorage.getItem('token'))
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(isAuthenticated)

  useEffect(() => {
    if (!isAuthenticated) {
      return
    }
    api.get('/auth/me')
      .then(response => setUser(response.data))
      .catch(() => {
        localStorage.removeItem('token')
        setIsAuthenticated(false)
      })
      .finally(() => setAuthLoading(false))
  }, [isAuthenticated])

  return (
    <Router>
      {authLoading ? <div role="status" className="grid h-screen place-items-center bg-gray-900 text-gray-300">Validating session…</div>
        : isAuthenticated ? (
        <Layout setAuth={setIsAuthenticated} setUser={setUser} user={user} />
      ) : (
        <Routes>
          <Route path="/login" element={<Login setAuth={() => { setAuthLoading(true); setIsAuthenticated(true) }} />} />
          <Route path="/register" element={<Register />} />
          <Route path="*" element={<Navigate to="/login" />} />
        </Routes>
      )}
    </Router>
  )
}

export default App
