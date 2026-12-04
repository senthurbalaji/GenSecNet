import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, KeyRound, Shield } from 'lucide-react';
import api from '../api';

const accessAreas = [
  ['01', 'Flow detection'],
  ['02', 'Incident investigation'],
  ['03', 'Response simulation'],
];

export default function Login({ setAuth }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.append('username', email);
      params.append('password', password);
      const res = await api.post('/auth/login', params);
      localStorage.setItem('token', res.data.access_token);
      setAuth(true);
      navigate('/');
    } catch (err) {
      setError(err.userMessage || err.response?.data?.detail || 'Login failed. Check your credentials and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#080b14] text-slate-100 md:grid md:grid-cols-[44%_56%]">
      <section className="relative flex min-h-[300px] flex-col justify-between border-b border-[#20283a] bg-[#0d111b] px-6 py-6 md:min-h-screen md:border-b-0 md:border-r md:px-10 md:py-7 lg:px-[60px] lg:pb-9">
        <div className="flex items-center gap-3">
          <div className="grid h-9 w-9 place-items-center border border-violet-300/30 bg-violet-300/[0.08] text-violet-200">
            <Shield aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={1.7} />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-wide text-slate-100">GenSecNet</p>
            <p className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-slate-500">Security operations</p>
          </div>
        </div>

        <div className="relative z-10 max-w-[460px] py-6 md:py-12">
          <p className="mb-5 text-xs font-medium text-violet-300">SECURITY OPERATIONS</p>
          <h1 className="max-w-md text-3xl font-medium leading-[1.2] tracking-[-0.03em] text-slate-100 lg:text-4xl">
            Network threat<br />monitoring
          </h1>
          <p className="mt-5 max-w-md text-sm leading-6 text-slate-400">
            Review flow detections, investigate incidents, and document response actions in one workspace.
          </p>

          <div className="mt-12 max-w-sm border-t border-white/[0.09]">
            {accessAreas.map(([number, label]) => (
              <div key={number} className="flex items-center gap-4 border-b border-white/[0.09] py-3.5">
                <span className="font-mono text-[11px] text-slate-600">{number}</span>
                <span className="text-[13px] text-slate-300">{label}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="text-[11px] text-slate-600">GenSecNet · Network security workspace</p>
      </section>

      <section className="flex min-h-[560px] flex-col md:min-h-screen">
        <header className="flex items-center justify-end px-6 py-6 md:px-10 lg:px-[60px]">
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-slate-500">Account access</span>
        </header>

        <div className="flex flex-1 items-center justify-center px-6 pb-12 md:px-10 lg:px-[60px]">
          <div className="w-full max-w-[390px]">
            <div className="mb-9">
              <div className="mb-6 flex h-10 w-10 items-center justify-center border border-white/[0.1] bg-white/[0.035] text-slate-300">
                <KeyRound aria-hidden="true" className="h-[17px] w-[17px]" strokeWidth={1.7} />
              </div>
              <h2 className="text-[28px] font-medium tracking-[-0.025em] text-slate-100">Sign in</h2>
              <p className="mt-2 text-sm text-slate-400">Use your account to access the security workspace.</p>
            </div>

            {error && (
              <div role="alert" className="mb-5 border-l-2 border-rose-400 bg-rose-400/[0.07] px-4 py-3 text-sm text-rose-200">
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <label htmlFor="login-email" className="mb-2 block text-xs font-medium text-slate-300">Email address</label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="username"
                  placeholder="name@organization.com"
                  className="h-11 w-full border border-white/[0.12] bg-[#0d111a] px-3.5 text-sm text-slate-100 placeholder:text-slate-600 transition-colors hover:border-white/20 focus:border-violet-300/70 focus:outline-none"
                  value={email} onChange={e => setEmail(e.target.value)} required
                />
              </div>
              <div>
                <label htmlFor="login-password" className="mb-2 block text-xs font-medium text-slate-300">Password</label>
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="h-11 w-full border border-white/[0.12] bg-[#0d111a] px-3.5 text-sm text-slate-100 placeholder:text-slate-600 transition-colors hover:border-white/20 focus:border-violet-300/70 focus:outline-none"
                  value={password} onChange={e => setPassword(e.target.value)} required
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="group mt-2 flex h-11 w-full items-center justify-between bg-violet-300 px-4 text-sm font-semibold text-white transition-colors hover:bg-violet-200 disabled:cursor-wait disabled:opacity-60"
              >
                <span>{submitting ? 'Signing in…' : 'Sign in'}</span>
                <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            </form>

            <p className="mt-5 text-center text-sm text-slate-400">
              Need an account? <Link to="/register" className="font-medium text-violet-200 underline decoration-violet-300/40 underline-offset-4 hover:text-violet-100">Create one</Link>
            </p>

            <p className="mt-7 border-t border-white/[0.08] pt-5 text-xs leading-5 text-slate-500">
              Authentication is handled by the GenSecNet server. If you can’t access your account, contact your administrator.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
