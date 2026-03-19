import { useMemo } from 'react'
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts'
import { AlertTriangle, Clock, CheckCircle, TrendingUp, TrendingDown, Minus, Award, Timer, BarChart2 } from 'lucide-react'

// ─── palette ──────────────────────────────────────────────────────────────────

const SEV_COLORS   = { Low: '#6b7280', Medium: '#f97316', High: '#ef4444', Critical: '#991b1b' }
const STATUS_COLORS = { Open: '#ef4444', 'In Progress': '#eab308', Resolved: '#22c55e' }
const CAT_COLORS   = ['#6366f1','#0ea5e9','#14b8a6','#f59e0b','#ec4899']

// ─── data computation ─────────────────────────────────────────────────────────

function startOf(unit) {
  const d = new Date()
  if (unit === 'day')   return new Date(d.getFullYear(), d.getMonth(), d.getDate())
  if (unit === 'week')  {
    const s = new Date(d.getFullYear(), d.getMonth(), d.getDate())
    s.setDate(s.getDate() - ((s.getDay() + 6) % 7))   // Monday
    return s
  }
  if (unit === 'month') return new Date(d.getFullYear(), d.getMonth(), 1)
  if (unit === 'prevMonth') return new Date(d.getFullYear(), d.getMonth() - 1, 1)
  if (unit === 'prevMonthEnd') return new Date(d.getFullYear(), d.getMonth(), 0, 23, 59, 59)
  return d
}

function computeStats(reports) {
  const today      = startOf('day')
  const weekStart  = startOf('week')
  const monthStart = startOf('month')
  const prevStart  = startOf('prevMonth')
  const prevEnd    = startOf('prevMonthEnd')

  const inRange  = (r, from, to) => { const d = new Date(r.created_at); return d >= from && (!to || d <= to) }
  const thisMonth = reports.filter(r => inRange(r, monthStart))
  const prevMonth = reports.filter(r => inRange(r, prevStart, prevEnd))

  // Period counts
  const todayCount = reports.filter(r => inRange(r, today)).length
  const weekCount  = reports.filter(r => inRange(r, weekStart)).length
  const monthCount = thisMonth.length
  const prevCount  = prevMonth.length
  const monthDelta = prevCount === 0 ? null : Math.round(((monthCount - prevCount) / prevCount) * 100)

  // Open / critical
  const openCount     = reports.filter(r => r.status === 'Open').length
  const criticalOpen  = reports.filter(r => r.status === 'Open' && r.severity === 'Critical').length

  // Avg resolution time (hours) for resolved faults
  const resolved = reports.filter(r => r.status === 'Resolved')
  const avgResolutionHours = resolved.length
    ? resolved.reduce((sum, r) => sum + (new Date(r.updated_at) - new Date(r.created_at)), 0) / resolved.length / 3_600_000
    : null

  // Resolution rate
  const resolutionRate = reports.length ? Math.round((resolved.length / reports.length) * 100) : 0

  // By severity
  const severityData = ['Low', 'Medium', 'High', 'Critical'].map(s => ({
    name: s, count: reports.filter(r => r.severity === s).length,
  }))

  // By status
  const statusData = ['Open', 'In Progress', 'Resolved'].map(s => ({
    name: s, value: reports.filter(r => r.status === s).length,
  }))

  // By category
  const catMap = {}
  reports.forEach(r => { catMap[r.category] = (catMap[r.category] ?? 0) + 1 })
  const categoryData = Object.entries(catMap)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)

  // 14-day trend (reported vs resolved per day)
  const trendData = Array.from({ length: 14 }, (_, i) => {
    const day = new Date(today); day.setDate(day.getDate() - (13 - i))
    const next = new Date(day); next.setDate(next.getDate() + 1)
    return {
      date: day.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
      Reported: reports.filter(r => { const d = new Date(r.created_at); return d >= day && d < next }).length,
      Resolved: reports.filter(r => { const d = new Date(r.updated_at); return r.status === 'Resolved' && d >= day && d < next }).length,
    }
  })

  // Top 5 locations
  const locMap = {}
  reports.forEach(r => {
    const loc = r.location || 'Unknown'
    if (!locMap[loc]) locMap[loc] = { open: 0, total: 0 }
    locMap[loc].total++
    if (r.status !== 'Resolved') locMap[loc].open++
  })
  const topLocations = Object.entries(locMap)
    .map(([name, d]) => ({ name, ...d }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5)

  // Technician / reporter performance
  const techMap = {}
  reports.forEach(r => {
    const name = r.reporter?.full_name || 'Unknown'
    if (!techMap[name]) techMap[name] = { name, reported: 0, resolved: 0, totalMs: 0 }
    techMap[name].reported++
    if (r.status === 'Resolved') {
      techMap[name].resolved++
      techMap[name].totalMs += new Date(r.updated_at) - new Date(r.created_at)
    }
  })
  const techPerf = Object.values(techMap)
    .map(t => ({
      ...t,
      rate: t.reported ? Math.round((t.resolved / t.reported) * 100) : 0,
      avgHours: t.resolved ? (t.totalMs / t.resolved / 3_600_000) : null,
    }))
    .sort((a, b) => b.reported - a.reported)
    .slice(0, 8)

  return {
    todayCount, weekCount, monthCount, monthDelta, prevCount,
    openCount, criticalOpen, avgResolutionHours, resolutionRate,
    severityData, statusData, categoryData, trendData, topLocations, techPerf,
  }
}

// ─── helpers ──────────────────────────────────────────────────────────────────

function fmtHours(h) {
  if (h == null) return '—'
  if (h < 1)   return `${Math.round(h * 60)}m`
  if (h < 24)  return `${h.toFixed(1)}h`
  return `${(h / 24).toFixed(1)}d`
}

function Card({ children, className = '' }) {
  return (
    <div className={`bg-white rounded-xl border border-gray-200 shadow-sm p-5 ${className}`}>
      {children}
    </div>
  )
}

function CardTitle({ children }) {
  return <h3 className="text-xs font-bold uppercase tracking-widest mb-4" style={{color:'#FF1F3D'}}>{children}</h3>
}

// ─── custom tooltip ───────────────────────────────────────────────────────────

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-gray-900 text-white text-xs rounded-lg px-3 py-2 shadow-xl border border-gray-700">
      {label && <p className="font-semibold mb-1 text-gray-300">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color ?? p.fill }}>{p.name}: <strong>{p.value}</strong></p>
      ))}
    </div>
  )
}

// ─── stat card ────────────────────────────────────────────────────────────────

function StatCard({ icon, label, value, sub, delta, highlight }) {
  const deltaEl = delta == null ? null : delta > 0
    ? <span className="flex items-center gap-0.5 text-red-500"><TrendingUp className="w-3 h-3" />{delta}%</span>
    : delta < 0
      ? <span className="flex items-center gap-0.5 text-green-500"><TrendingDown className="w-3 h-3" />{Math.abs(delta)}%</span>
      : <span className="flex items-center gap-0.5 text-gray-400"><Minus className="w-3 h-3" />0%</span>

  return (
    <Card className={highlight ? 'ring-2 ring-[#FF1F3D]/30' : ''}>
      <div className="flex items-start justify-between">
        <div className="p-2 rounded-lg" style={{background:'#fff1f2'}}>
          <div style={{color:'#FF1F3D'}}>{icon}</div>
        </div>
        {deltaEl && <div className="text-xs">{deltaEl}</div>}
      </div>
      <div className="text-3xl font-black mt-3" style={highlight ? {color:'#FF1F3D'} : {color:'#111827'}}>{value}</div>
      <div className="text-sm font-medium text-gray-600 mt-0.5">{label}</div>
      {sub && <div className="text-xs text-gray-400 mt-1">{sub}</div>}
    </Card>
  )
}

// ─── main dashboard ───────────────────────────────────────────────────────────

export default function ManagerDashboard({ reports }) {
  const s = useMemo(() => computeStats(reports), [reports])

  if (reports.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-gray-400">
        <BarChart2 className="w-12 h-12 mb-3" />
        <p className="text-sm font-medium">No fault data yet</p>
        <p className="text-xs mt-1">Reports will appear here once faults are submitted.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">

      {/* ── stat cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={<BarChart2 className="w-5 h-5" />}
          label="This Month"
          value={s.monthCount}
          delta={s.monthDelta}
          sub={`↑${s.todayCount} today · ${s.weekCount} this week`}
        />
        <StatCard
          icon={<AlertTriangle className="w-5 h-5" />}
          label="Open Faults"
          value={s.openCount}
          sub={s.criticalOpen ? `${s.criticalOpen} critical` : 'None critical'}
          highlight={s.criticalOpen > 0}
        />
        <StatCard
          icon={<Timer className="w-5 h-5" />}
          label="Avg Resolution"
          value={fmtHours(s.avgResolutionHours)}
          sub={`${s.resolutionRate}% resolution rate`}
        />
        <StatCard
          icon={<Award className="w-5 h-5" />}
          label="Resolved"
          value={reports.filter(r => r.status === 'Resolved').length}
          sub={`of ${reports.length} total`}
        />
      </div>

      {/* ── trend + status ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardTitle>Fault Trend — Last 14 Days</CardTitle>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={s.trendData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="gradR" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#FF1F3D" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#dc2626" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradG" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#22c55e" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }} tickLine={false} axisLine={false} interval={2} />
              <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
              <Area type="monotone" dataKey="Reported" stroke="#FF1F3D" strokeWidth={2} fill="url(#gradR)" dot={false} />
              <Area type="monotone" dataKey="Resolved" stroke="#22c55e" strokeWidth={2} fill="url(#gradG)" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Card>
          <CardTitle>By Status</CardTitle>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={s.statusData} dataKey="value" nameKey="name"
                cx="50%" cy="45%" innerRadius={55} outerRadius={80}
                paddingAngle={3} strokeWidth={0}
              >
                {s.statusData.map(entry => (
                  <Cell key={entry.name} fill={STATUS_COLORS[entry.name]} />
                ))}
              </Pie>
              <Tooltip content={<ChartTooltip />} />
              <Legend
                iconType="circle" iconSize={8}
                wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
              />
            </PieChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {/* ── severity + category ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardTitle>Faults by Severity</CardTitle>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={s.severityData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }} barSize={32}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f8fafc' }} />
              <Bar dataKey="count" name="Faults" radius={[4, 4, 0, 0]}>
                {s.severityData.map(entry => (
                  <Cell key={entry.name} fill={SEV_COLORS[entry.name]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card>
          <CardTitle>Faults by Category</CardTitle>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={s.categoryData} layout="vertical"
              margin={{ top: 4, right: 16, left: 8, bottom: 0 }} barSize={18}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 10, fill: '#94a3b8' }} tickLine={false} axisLine={false} allowDecimals={false} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} width={72} />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f8fafc' }} />
              <Bar dataKey="count" name="Faults" radius={[0, 4, 4, 0]}>
                {s.categoryData.map((_, i) => <Cell key={i} fill={CAT_COLORS[i % CAT_COLORS.length]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {/* ── top locations + technician performance ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* top 5 locations */}
        <Card>
          <CardTitle>Top 5 Problem Locations</CardTitle>
          <div className="space-y-3">
            {s.topLocations.map((loc, i) => {
              const pct = s.topLocations[0].total > 0 ? (loc.total / s.topLocations[0].total) * 100 : 0
              return (
                <div key={loc.name}>
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs font-bold text-gray-400 w-4 shrink-0">#{i + 1}</span>
                      <span className="text-sm font-medium text-gray-800 truncate">{loc.name}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 ml-2">
                      <span className="text-xs text-red-500 font-medium">{loc.open} open</span>
                      <span className="text-xs font-bold text-gray-700">{loc.total} total</span>
                    </div>
                  </div>
                  <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        background: i === 0 ? '#b91c1c' : i === 1 ? '#dc2626' : i === 2 ? '#ef4444' : i === 3 ? '#f87171' : '#fca5a5',
                      }}
                    />
                  </div>
                </div>
              )
            })}
            {s.topLocations.length === 0 && (
              <p className="text-xs text-gray-400 text-center py-4">No location data yet</p>
            )}
          </div>
        </Card>

        {/* technician performance */}
        <Card>
          <CardTitle>Reporter / Technician Performance</CardTitle>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-gray-400 uppercase tracking-wide border-b border-gray-100">
                  <th className="text-left pb-2 font-semibold">Name</th>
                  <th className="text-right pb-2 font-semibold">Reported</th>
                  <th className="text-right pb-2 font-semibold">Resolved</th>
                  <th className="text-right pb-2 font-semibold">Rate</th>
                  <th className="text-right pb-2 font-semibold">Avg Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {s.techPerf.map((t, i) => (
                  <tr key={t.name} className="hover:bg-gray-50">
                    <td className="py-2 pr-2">
                      <div className="flex items-center gap-2">
                        {i === 0 && <Award className="w-3 h-3 text-amber-500 shrink-0" />}
                        <span className="font-medium text-gray-800 truncate max-w-[120px]">{t.name}</span>
                      </div>
                    </td>
                    <td className="py-2 text-right text-gray-700">{t.reported}</td>
                    <td className="py-2 text-right text-gray-700">{t.resolved}</td>
                    <td className="py-2 text-right">
                      <span className={`font-semibold ${t.rate >= 70 ? 'text-green-600' : t.rate >= 40 ? 'text-amber-600' : 'text-red-500'}`}>
                        {t.rate}%
                      </span>
                    </td>
                    <td className="py-2 text-right text-gray-500 font-mono text-xs">{fmtHours(t.avgHours)}</td>
                  </tr>
                ))}
                {s.techPerf.length === 0 && (
                  <tr><td colSpan={5} className="py-6 text-center text-xs text-gray-400">No data yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  )
}
