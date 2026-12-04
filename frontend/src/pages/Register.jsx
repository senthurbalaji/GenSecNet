import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle, Shield, UserPlus } from 'lucide-react'
import api from '../api'

const accessAreas = [
  ['01', 'Flow detection'],
  ['02', 'Incident investigation'],
  ['03', 'Response simulation'],
]

export default function Register() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [role, setRole] = useState('viewer')
  const [error, setError] = useState('')
  const [registeredEmail, setRegisteredEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleRegister = async event => {
    event.preventDefault()
    setError('')
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      await api.post('/auth/register', { email, password, role })
      setRegisteredEmail(email)
    } catch (requestError) {
      setError(
        requestError.userMessage
          || requestError.response?.data?.detail
          || 'Registration failed. Please try again.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#080b14] text-slate-100 md:grid md:grid-cols-[44%_56%]">
      <section className="relative flex min-h-[300px] flex-col justify-between border-b border-[#20283a] bg-[#0d111b] px-6 py-6 md:min-h-screen md:border-b-0 md:border-r md:px-10 md:py-7 lg:px-[60px] lg:pb-9">
        <div className="flex items-center gap-3">
          <div className="grid h-9 w-9 place-items-center border border-violet-300/30 bg-violet-300/[0.08] text-violet-200">
            <Shield aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={1.8} />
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

      <section className="flex min-h-[600px] flex-col md:min-h-screen">
        <header className="flex items-center justify-end px-6 py-6 md:px-10 lg:px-[60px]">
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-slate-500">Create account</span>
        </header>

        <div className="flex flex-1 items-center justify-center px-6 pb-12 md:px-10 lg:px-[60px]">
          <div className="w-full max-w-[390px]">
            {registeredEmail ? (
              <div role="status">
                <div className="mb-6 flex h-10 w-10 items-center justify-center border border-emerald-400/20 bg-emerald-400/[0.08] text-emerald-300">
                  <CheckCircle aria-hidden="true" className="h-[18px] w-[18px]" />
                </div>
                <h2 className="text-2xl font-semibold tracking-tight text-slate-100">Account created</h2>
                <p className="mt-2 text-sm text-slate-400">
                  Registration is complete for <span className="text-slate-200">{registeredEmail}</span>. You can now sign in.
                </p>
                <Link
                  to="/login"
                  className="mt-7 flex h-11 w-full items-center justify-between bg-violet-300 px-4 text-sm font-semibold text-white transition-colors hover:bg-violet-200"
                >
                  <span>Continue to sign in</span>
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </Link>
              </div>
            ) : (
              <>
                <div className="mb-8">
                  <div className="mb-6 flex h-10 w-10 items-center justify-center border border-white/[0.1] bg-white/[0.035] text-slate-300">
                    <UserPlus aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={1.8} />
                  </div>
                  <h2 className="text-2xl font-semibold tracking-tight text-slate-100">Create your account</h2>
                  <p className="mt-2 text-sm text-slate-400">Register to access the GenSecNet security workspace.</p>
                </div>

                {error && (
                  <div role="alert" className="mb-5 border-l-2 border-rose-400 bg-rose-400/[0.07] px-4 py-3 text-sm text-rose-200">
                    {error}
                  </div>
                )}

                <form onSubmit={handleRegister} className="space-y-5">
                  <div>
                    <label htmlFor="register-email" className="mb-2 block text-xs font-medium text-slate-300">Email address</label>
                    <input
                      id="register-email"
                      type="email"
                      autoComplete="email"
                      placeholder="name@organization.com"
                      value={email}
                      onChange={event => setEmail(event.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="register-password" className="mb-2 block text-xs font-medium text-slate-300">Password</label>
                    <input
                      id="register-password"
                      type="password"
                      autoComplete="new-password"
                      placeholder="At least 8 characters"
                      minLength={8}
                      maxLength={72}
                      value={password}
                      onChange={event => setPassword(event.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="register-confirm-password" className="mb-2 block text-xs font-medium text-slate-300">Confirm password</label>
                    <input
                      id="register-confirm-password"
                      type="password"
                      autoComplete="new-password"
                      placeholder="Re-enter your password"
                      minLength={8}
                      maxLength={72}
                      value={confirmPassword}
                      onChange={event => setConfirmPassword(event.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="register-role" className="mb-2 block text-xs font-medium text-slate-300">Account role</label>
                    <select
                      id="register-role"
                      value={role}
                      onChange={event => setRole(event.target.value)}
                    >
                      <option value="viewer">Viewer · read-only access</option>
                      <option value="analyst">Analyst · investigation and response</option>
                      <option value="admin">Admin · full account administration</option>
                    </select>
                    {role === 'admin' && (
                      <p className="mt-2 text-xs leading-5 text-amber-300">
                        Admin accounts can manage users and assign roles. Only choose this role for a trusted administrator.
                      </p>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="group mt-2 flex h-11 w-full items-center justify-between bg-violet-300 px-4 text-sm font-semibold text-white transition-colors hover:bg-violet-200 disabled:cursor-wait disabled:opacity-60"
                  >
                    <span>{submitting ? 'Creating account…' : 'Create account'}</span>
                    <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </button>
                </form>

                <p className="mt-6 text-center text-sm text-slate-400">
                  Already have an account? <Link to="/login" className="font-medium text-violet-200 underline decoration-violet-300/40 underline-offset-4 hover:text-violet-100">Sign in</Link>
                </p>
                <p className="mt-5 border-t border-white/[0.08] pt-4 text-xs leading-5 text-slate-500">
                  Your selected role controls which security operations and account settings you can access.
                </p>
              </>
            )}
          </div>
        </div>
      </section>
    </main>
  )
}
