import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import satsLogo from '../assets/sats-logo.png'

const ROLES = [
  { value: 'inspector',   label: 'Inspector',   desc: 'Reports faults on site' },
  { value: 'coordinator', label: 'Coordinator', desc: 'Assigns and manages work orders' },
  { value: 'technician',  label: 'Technician',  desc: 'Executes and resolves work orders' },
  { value: 'manager',     label: 'Manager',     desc: 'Views analytics dashboard and KPIs' },
]

export default function LoginPage() {
  const { signIn, signUp, authError } = useAuth()
  const [tab, setTab]             = useState('signin')   // 'signin' | 'signup'
  const [email, setEmail]         = useState('')
  const [password, setPassword]   = useState('')
  const [fullName, setFullName]   = useState('')
  const [role, setRole]           = useState('technician')
  const [busy, setBusy]           = useState(false)
  const [info, setInfo]           = useState(null)

  async function handleSignIn(e) {
    e.preventDefault()
    setBusy(true)
    await signIn(email, password)
    setBusy(false)
  }

  async function handleSignUp(e) {
    e.preventDefault()
    setBusy(true)
    const { error } = await signUp(email, password, fullName, role)
    if (!error) setInfo('Account created — check your email to confirm, then sign in.')
    setBusy(false)
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4" style={{background:'#f8f8f8'}}>
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="flex flex-col items-center gap-3 mb-8">
          <img src={satsLogo} alt="SATS" className="h-12" />
          <div className="text-center">
            <h1 className="text-base font-bold text-gray-700 uppercase tracking-widest">Fault Reporting System</h1>
            <p className="text-xs text-gray-400 mt-0.5">Maintenance Management</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden" style={{borderTop:'4px solid #FF1F3D'}}>
          {/* Tabs */}
          <div className="grid grid-cols-2 border-b border-gray-200">
            {[['signin', 'Sign In'], ['signup', 'Create Account']].map(([t, label]) => (
              <button
                key={t}
                onClick={() => { setTab(t); setInfo(null) }}
                className={`py-3 text-sm font-medium transition-colors ${tab !== t ? 'text-gray-500 hover:text-gray-700' : 'bg-red-50/50'}`}
                style={tab === t ? {color:'#FF1F3D', borderBottom:'2px solid #FF1F3D'} : {}}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="p-6">
            {authError && (
              <div className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {authError}
              </div>
            )}
            {info && (
              <div className="mb-4 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                {info}
              </div>
            )}

            {tab === 'signin' ? (
              <form onSubmit={handleSignIn} className="space-y-4">
                <Field label="Email">
                  <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
                    placeholder="you@company.com" className={inputCls} />
                </Field>
                <Field label="Password">
                  <input type="password" required value={password} onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••" className={inputCls} />
                </Field>
                <SubmitButton busy={busy}>Sign In</SubmitButton>
              </form>
            ) : (
              <form onSubmit={handleSignUp} className="space-y-4">
                <Field label="Full Name">
                  <input type="text" required value={fullName} onChange={e => setFullName(e.target.value)}
                    placeholder="Jane Smith" className={inputCls} />
                </Field>
                <Field label="Email">
                  <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
                    placeholder="you@company.com" className={inputCls} />
                </Field>
                <Field label="Password">
                  <input type="password" required minLength={6} value={password}
                    onChange={e => setPassword(e.target.value)} placeholder="Min. 6 characters" className={inputCls} />
                </Field>
                <Field label="Role">
                  <div className="space-y-2">
                    {ROLES.map(r => (
                      <label key={r.value}
                        className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                          role !== r.value ? 'border-gray-200 hover:border-gray-300' : 'bg-red-50'
                        }`}
                        style={role === r.value ? {borderColor:'#FF1F3D'} : {}}
                      >
                        <input type="radio" name="role" value={r.value}
                          checked={role === r.value} onChange={() => setRole(r.value)}
                          className="mt-0.5 accent-red-700" />
                        <div>
                          <div className="text-sm font-medium text-gray-800">{r.label}</div>
                          <div className="text-xs text-gray-500">{r.desc}</div>
                        </div>
                      </label>
                    ))}
                  </div>
                </Field>
                <SubmitButton busy={busy}>Create Account</SubmitButton>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

const inputCls = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500'

function Field({ label, children }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {children}
    </div>
  )
}

function SubmitButton({ busy, children }) {
  return (
    <button type="submit" disabled={busy}
      className="w-full flex items-center justify-center gap-2 text-white py-2.5 rounded-lg text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-60"
      style={{background:'#FF1F3D'}}
    >
      {busy && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  )
}
