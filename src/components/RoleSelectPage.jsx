import satsLogo from '../assets/sats-logo.png'
import { ClipboardList, BarChart2, Wrench, ChevronRight } from 'lucide-react'

const ROLES = [
  {
    value: 'inspector',
    label: 'Inspector',
    icon: <ClipboardList className="w-8 h-8" />,
    color: '#2563EB',
    bg: '#EFF6FF',
    border: '#BFDBFE',
    description: 'Report faults and submit work order requests.',
    abilities: [
      'Submit new fault reports',
      'Attach photos to reports',
      'View all submitted reports',
      'Print work orders',
    ],
  },
  {
    value: 'manager',
    label: 'Manager',
    icon: <BarChart2 className="w-8 h-8" />,
    color: '#FF1F3D',
    bg: '#FFF1F2',
    border: '#FECDD3',
    description: 'Review, approve or reject work orders and track KPIs.',
    abilities: [
      'Approve or reject pending reports',
      'View analytics dashboard',
      'Monitor all fault reports',
      'Delete reports',
    ],
  },
  {
    value: 'technician',
    label: 'Technician',
    icon: <Wrench className="w-8 h-8" />,
    color: '#16A34A',
    bg: '#F0FDF4',
    border: '#BBF7D0',
    description: 'Act on approved work orders and mark them complete.',
    abilities: [
      'View approved work orders',
      'Mark work orders as completed',
      'Print work orders',
    ],
  },
]

export default function RoleSelectPage({ onSelect }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10" style={{ background: '#f8f8f8' }}>
      {/* Header */}
      <div className="flex flex-col items-center gap-3 mb-10">
        <img src={satsLogo} alt="SATS" className="h-12" />
        <div className="text-center mt-1">
          <h1 className="text-lg font-bold text-gray-700 uppercase tracking-widest">Fault Reporting System</h1>
          <p className="text-sm text-gray-400 mt-1">Select your role to continue</p>
        </div>
      </div>

      {/* Role cards */}
      <div className="w-full max-w-3xl grid grid-cols-1 sm:grid-cols-3 gap-5">
        {ROLES.map(r => (
          <button
            key={r.value}
            onClick={() => onSelect(r.value)}
            className="group flex flex-col items-start text-left bg-white rounded-2xl border-2 p-6 shadow-sm hover:shadow-lg transition-all duration-200 hover:-translate-y-1 focus:outline-none"
            style={{ borderColor: r.border }}
          >
            {/* Icon */}
            <div className="w-14 h-14 rounded-xl flex items-center justify-center mb-4 transition-colors"
              style={{ background: r.bg, color: r.color }}>
              {r.icon}
            </div>

            {/* Label */}
            <h2 className="text-lg font-bold text-gray-900 mb-1">{r.label}</h2>
            <p className="text-xs text-gray-500 mb-4 leading-relaxed">{r.description}</p>

            {/* Abilities */}
            <ul className="space-y-1.5 mb-6 flex-1">
              {r.abilities.map(a => (
                <li key={a} className="flex items-start gap-2 text-xs text-gray-600">
                  <span className="mt-0.5 shrink-0 w-4 h-4 rounded-full flex items-center justify-center text-white text-[10px] font-bold"
                    style={{ background: r.color }}>✓</span>
                  {a}
                </li>
              ))}
            </ul>

            {/* CTA */}
            <div className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity group-hover:opacity-90"
              style={{ background: r.color }}>
              Enter as {r.label}
              <ChevronRight className="w-4 h-4" />
            </div>
          </button>
        ))}
      </div>

      <p className="mt-8 text-xs text-gray-400">
        SATS Fault Reporting — Local Mode
      </p>
    </div>
  )
}
