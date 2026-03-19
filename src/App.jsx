import { useState } from 'react'
import { isConfigured } from './lib/supabase'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import FaultReportingApp from './fault-reporting-app'
import LoginPage from './components/LoginPage'
import RoleSelectPage from './components/RoleSelectPage'
import { Loader2 } from 'lucide-react'

function AuthGate() {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin" style={{ color: '#FF1F3D' }} />
      </div>
    )
  }
  return user ? <FaultReportingApp /> : <LoginPage />
}

export default function App() {
  const [selectedRole, setSelectedRole] = useState(null)

  if (!isConfigured) {
    if (!selectedRole) return <RoleSelectPage onSelect={setSelectedRole} />
    return <FaultReportingApp selectedRole={selectedRole} onSwitchRole={() => setSelectedRole(null)} />
  }

  return (
    <AuthProvider>
      <AuthGate />
    </AuthProvider>
  )
}
