import { useState, useEffect, useRef } from 'react'
import {
  AlertTriangle, CheckCircle, Clock, Trash2, Plus,
  ChevronDown, ChevronUp, Camera, ImagePlus,
  X, Printer, ZoomIn, LogOut, Wifi, WifiOff, Loader2,
} from 'lucide-react'
import satsLogo from './assets/sats-logo.png'
import { supabase, isConfigured } from './lib/supabase'
import { useAuth } from './contexts/AuthContext'
import { localDb } from './lib/localDb'

// Local-mode stub — used when .env is not set up yet
const LOCAL_USER = { id: 'local', email: 'local@device' }
function useLocalOrAuth(selectedRole) {
  if (!isConfigured) {
    const name = selectedRole
      ? selectedRole.charAt(0).toUpperCase() + selectedRole.slice(1)
      : 'Inspector'
    return {
      user: LOCAL_USER,
      profile: { id: 'local', full_name: name, role: selectedRole ?? 'inspector' },
      signOut: () => {},
    }
  }
  // eslint-disable-next-line react-hooks/rules-of-hooks
  return useAuth()
}
import WorkOrderPrint from './WorkOrderPrint'
import ManagerDashboard from './components/ManagerDashboard'

// ─── constants ────────────────────────────────────────────────────────────────

const MAX_PHOTOS   = 5
const MAX_PHOTO_PX = 1024

const SEVERITIES = ['Low', 'Medium', 'High', 'Critical']
const CATEGORIES = ['Hardware', 'Software', 'Network', 'Power', 'Other']
const STATUSES   = ['Pending', 'Approved', 'Rejected', 'Completed']

const STATUS_STYLES = {
  Pending:   'bg-amber-100 text-amber-700',
  Approved:  'bg-blue-100 text-blue-700',
  Rejected:  'bg-red-100 text-red-700',
  Completed: 'bg-green-100 text-green-700',
}
const SEVERITY_STYLES = {
  Low:      'bg-blue-100 text-blue-700',
  Medium:   'bg-orange-100 text-orange-700',
  High:     'bg-red-100 text-red-700',
  Critical: 'bg-purple-100 text-purple-700',
}
const STATUS_ICONS = {
  Pending:   <Clock className="w-4 h-4" />,
  Approved:  <CheckCircle className="w-4 h-4" />,
  Rejected:  <X className="w-4 h-4" />,
  Completed: <CheckCircle className="w-4 h-4" />,
}
const ROLE_BADGE = {
  inspector:  'bg-blue-100 text-blue-700',
  manager:    'bg-[#FF1F3D]/10 text-[#FF1F3D]',
  technician: 'bg-green-100 text-green-700',
}

// ─── helpers ─────────────────────────────────────────────────────────────────

function emptyForm() {
  return { title: '', description: '', category: 'Hardware', severity: 'Medium', location: '', photos: [] }
}

function resizeImage(dataUrl) {
  return new Promise(resolve => {
    const img = new Image()
    img.onload = () => {
      const scale  = Math.min(1, MAX_PHOTO_PX / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width  = Math.round(img.width  * scale)
      canvas.height = Math.round(img.height * scale)
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/jpeg', 0.75))
    }
    img.src = dataUrl
  })
}

async function readFiles(files) {
  const results = []
  for (const file of Array.from(files).filter(f => f.type.startsWith('image/'))) {
    const dataUrl = await new Promise(resolve => {
      const r = new FileReader()
      r.onload = e => resolve(e.target.result)
      r.readAsDataURL(file)
    })
    results.push(await resizeImage(dataUrl))
  }
  return results
}

// ─── sub-components ───────────────────────────────────────────────────────────

function PhotoThumbnails({ photos, onRemove, onZoom }) {
  if (!photos?.length) return null
  return (
    <div className="flex flex-wrap gap-2 mt-2">
      {photos.map((src, i) => (
        <div key={i} className="relative group w-20 h-20 rounded-lg overflow-hidden border border-gray-200 bg-gray-100">
          <img src={src} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" />
          {onZoom && (
            <button type="button" onClick={() => onZoom(src)}
              className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
              <ZoomIn className="w-5 h-5 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
            </button>
          )}
          {onRemove && (
            <button type="button" onClick={() => onRemove(i)}
              className="absolute top-1 right-1 bg-black/60 rounded-full p-0.5 text-white hover:bg-red-600 transition-colors">
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

function Lightbox({ src, onClose }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4" onClick={onClose}>
      <button onClick={onClose}
        className="absolute top-4 right-4 text-white bg-black/50 rounded-full p-2 hover:bg-black/80 transition-colors">
        <X className="w-6 h-6" />
      </button>
      <img src={src} alt="Full size"
        className="max-w-full max-h-full rounded-lg object-contain"
        onClick={e => e.stopPropagation()} />
    </div>
  )
}

// ─── main component ───────────────────────────────────────────────────────────

export default function FaultReportingApp({ selectedRole, onSwitchRole }) {
  const { user, profile, signOut: authSignOut } = useLocalOrAuth(selectedRole)
  const signOut = isConfigured ? authSignOut : (onSwitchRole ?? (() => {}))

  const [reports,      setReports]      = useState([])
  const [profiles,     setProfiles]     = useState({})   // id → { full_name, role }
  const [loading,      setLoading]      = useState(true)
  const [dbError,      setDbError]      = useState(null)
  const [realtime,     setRealtime]     = useState(isConfigured)

  const [form,         setForm]         = useState(emptyForm())
  const [formErrors,   setFormErrors]   = useState({})
  const [submitting,   setSubmitting]   = useState(false)
  const [showForm,     setShowForm]     = useState(false)

  const [filterStatus,   setFilterStatus]   = useState('All')
  const [filterSeverity, setFilterSeverity] = useState('All')
  const [expandedId,     setExpandedId]     = useState(null)
  const [lightboxSrc,    setLightboxSrc]    = useState(null)
  const [printReport,    setPrintReport]    = useState(null)

  const role = profile?.role
  const [view, setView] = useState(() => (selectedRole ?? profile?.role) === 'manager' ? 'dashboard' : 'faults')

  // ── data fetching ──────────────────────────────────────────────────────────

  async function fetchReports() {
    if (!isConfigured) {
      try { setReports(await localDb.getFaults()) } catch (e) { setDbError('Cannot reach local server: ' + e.message) }
      return
    }
    const { data, error } = await supabase
      .from('faults')
      .select('*, reporter:profiles!reported_by(full_name, role)')
      .order('created_at', { ascending: false })
    if (error) { setDbError(error.message); return }
    setReports(data ?? [])
    setDbError(null)
  }

  async function fetchProfiles() {
    if (!isConfigured) return
    const { data } = await supabase.from('profiles').select('id, full_name, role')
    if (data) {
      const map = {}
      data.forEach(p => { map[p.id] = p })
      setProfiles(map)
    }
  }

  useEffect(() => {
    Promise.all([fetchReports(), fetchProfiles()]).finally(() => setLoading(false))
    if (!isConfigured) return

    const channel = supabase
      .channel('public:faults')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'faults' }, fetchReports)
      .subscribe(status => setRealtime(status === 'SUBSCRIBED'))

    return () => supabase.removeChannel(channel)
  }, [])

  // ── CRUD ───────────────────────────────────────────────────────────────────

  function validate() {
    const e = {}
    if (!form.title.trim())       e.title       = 'Title is required'
    if (!form.description.trim()) e.description = 'Description is required'
    if (!form.location.trim())    e.location    = 'Location is required'
    return e
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setFormErrors(errs); return }

    setSubmitting(true)

    if (!isConfigured) {
      try {
        const report = await localDb.createFault({
          id: crypto.randomUUID(), ...form, status: 'Pending',
          reported_by: 'local', reporter: profile,
        })
        setReports(prev => [report, ...prev])
        setForm(emptyForm()); setFormErrors({}); setShowForm(false)
      } catch (e) { setDbError('Save failed: ' + e.message) }
      setSubmitting(false)
      return
    }

    const { error } = await supabase.from('faults').insert({
      title: form.title.trim(), description: form.description.trim(),
      category: form.category, severity: form.severity,
      location: form.location.trim(), photos: form.photos,
      status: 'Pending', reported_by: user.id,
    })
    setSubmitting(false)
    if (error) { setDbError(error.message); return }
    setForm(emptyForm()); setFormErrors({}); setShowForm(false)
  }

  async function updateStatus(id, status) {
    if (!isConfigured) {
      try {
        await localDb.updateFault(id, { status })
        setReports(prev => prev.map(r => r.id === id ? { ...r, status } : r))
      } catch (e) { setDbError(e.message) }
      return
    }
    const { error } = await supabase.from('faults').update({ status }).eq('id', id)
    if (error) setDbError(error.message)
  }

  async function deleteReport(id) {
    if (!isConfigured) {
      try {
        await localDb.deleteFault(id)
        setReports(prev => prev.filter(r => r.id !== id))
        if (expandedId === id) setExpandedId(null)
      } catch (e) { setDbError(e.message) }
      return
    }
    const { error } = await supabase.from('faults').delete().eq('id', id)
    if (error) setDbError(error.message)
    if (expandedId === id) setExpandedId(null)
  }

  async function addPhotosToReport(id, files) {
    const report    = reports.find(r => r.id === id)
    const existing  = report?.photos ?? []
    const newPhotos = (await readFiles(files)).slice(0, MAX_PHOTOS - existing.length)
    const updated   = [...existing, ...newPhotos]
    if (!isConfigured) {
      try {
        await localDb.updateFault(id, { photos: updated })
        setReports(prev => prev.map(r => r.id === id ? { ...r, photos: updated } : r))
      } catch (e) { setDbError(e.message) }
      return
    }
    const { error } = await supabase.from('faults').update({ photos: updated }).eq('id', id)
    if (error) setDbError(error.message)
  }

  async function removeReportPhoto(id, index) {
    const report  = reports.find(r => r.id === id)
    const updated = (report?.photos ?? []).filter((_, i) => i !== index)
    if (!isConfigured) {
      try {
        await localDb.updateFault(id, { photos: updated })
        setReports(prev => prev.map(r => r.id === id ? { ...r, photos: updated } : r))
      } catch (e) { setDbError(e.message) }
      return
    }
    const { error } = await supabase.from('faults').update({ photos: updated }).eq('id', id)
    if (error) setDbError(error.message)
  }

  // ── form photo helpers ─────────────────────────────────────────────────────

  async function handleFormPhotoFiles(files) {
    const newPhotos = (await readFiles(files)).slice(0, MAX_PHOTOS - form.photos.length)
    setForm(f => ({ ...f, photos: [...f.photos, ...newPhotos] }))
  }

  // ── derived state ──────────────────────────────────────────────────────────

  // Technicians only see Approved + Completed reports
  const visibleReports = role === 'technician'
    ? reports.filter(r => r.status === 'Approved' || r.status === 'Completed')
    : reports

  const filtered = visibleReports.filter(r => {
    if (filterStatus   !== 'All' && r.status   !== filterStatus)   return false
    if (filterSeverity !== 'All' && r.severity !== filterSeverity) return false
    return true
  })

  const counts = {
    Pending:   reports.filter(r => r.status === 'Pending').length,
    Approved:  reports.filter(r => r.status === 'Approved').length,
    Completed: reports.filter(r => r.status === 'Completed').length,
  }

  const canReport = role === 'inspector'
  const canDelete = role === 'manager'

  // ── render ─────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen" style={{background: '#f8f8f8'}}>
      {lightboxSrc  && <Lightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />}
      {printReport  && <WorkOrderPrint report={printReport} onClose={() => setPrintReport(null)} />}

      {/* ── header ── */}
      <header className="bg-white border-b-[3px] shadow-sm" style={{borderBottomColor:'#FF1F3D'}}>
        <div className="max-w-4xl mx-auto px-4 py-2.5 flex items-center gap-4">
          {/* SATS logo */}
          <img src={satsLogo} alt="SATS" className="h-8 shrink-0" />
          <div className="w-px h-7 bg-gray-200 shrink-0" />
          <h1 className="text-sm font-bold text-gray-700 mr-auto tracking-wide uppercase">Fault Reporting</h1>

          {/* realtime / local-mode indicator */}
          {!isConfigured ? (
            <span className="hidden sm:flex items-center gap-1 text-xs text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
              <WifiOff className="w-3 h-3" /> Local mode
            </span>
          ) : (
            <span className={`hidden sm:flex items-center gap-1 text-xs ${realtime ? 'text-green-600' : 'text-gray-400'}`}>
              {realtime ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              {realtime ? 'Live' : 'Connecting…'}
            </span>
          )}

          {/* user chip */}
          {profile && (
            <div className="flex items-center gap-2">
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${ROLE_BADGE[role] ?? 'bg-gray-100 text-gray-600'}`}>
                {role}
              </span>
              <span className="text-sm text-gray-600 hidden sm:inline">{profile.full_name}</span>
            </div>
          )}

          {/* dashboard / faults tabs */}
          {(role === 'manager' || role === 'coordinator') && (
            <div className="flex bg-gray-100 rounded-lg p-0.5 text-sm">
              {[['dashboard', 'Dashboard'], ['faults', 'Faults']].map(([v, label]) => (
                <button key={v} onClick={() => setView(v)}
                  className={`px-3 py-1 rounded-md font-medium transition-colors ${
                    view === v ? 'text-white shadow-sm' : 'text-gray-500 hover:text-gray-800'
                  }`}
                  style={view === v ? {background: '#FF1F3D'} : {}}>
                  {label}
                </button>
              ))}
            </div>
          )}

          {canReport && (
            <button onClick={() => setShowForm(f => !f)}
              className="flex items-center gap-2 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-opacity hover:opacity-90 shadow-sm"
              style={{background:'#FF1F3D'}}>
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Report Fault</span>
            </button>
          )}

          <button onClick={signOut} title="Sign out"
            className="p-2 text-gray-400 hover:text-gray-700 transition-colors">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className={`mx-auto px-4 py-6 space-y-6 ${view === 'dashboard' ? 'max-w-6xl' : 'max-w-4xl'}`} style={{minHeight: 'calc(100vh - 56px)'}}>

        {/* manager dashboard */}
        {view === 'dashboard' && (role === 'manager' || role === 'coordinator') && (
          <ManagerDashboard reports={reports} />
        )}

        {dbError && view !== 'dashboard' && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl flex justify-between">
            <span>{dbError}</span>
            <button onClick={() => setDbError(null)}><X className="w-4 h-4" /></button>
          </div>
        )}

        {/* ── fault list view (hidden for managers on dashboard tab) ── */}
        {view === 'faults' && <>

        {/* ── stats ── */}
        <div className="grid grid-cols-3 gap-4">
          {Object.entries(counts).map(([status, count]) => {
            const iconColors = {
              Pending:   'bg-amber-100 text-amber-600',
              Approved:  'bg-blue-100 text-blue-600',
              Completed: 'bg-green-100 text-green-600',
            }
            return (
              <div key={status} className="bg-white rounded-xl border border-gray-200 p-4 text-center shadow-sm hover:shadow-md transition-shadow">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center mx-auto mb-2 ${iconColors[status]}`}>
                  {STATUS_ICONS[status]}
                </div>
                <div className="text-2xl font-black text-gray-900">{count}</div>
                <div className="text-xs font-medium text-gray-500 mt-0.5">{status}</div>
              </div>
            )
          })}
        </div>

        {/* ── report form ── */}
        {showForm && canReport && (
          <ReportForm
            form={form} setForm={setForm}
            errors={formErrors} setErrors={setFormErrors}
            submitting={submitting}
            onSubmit={handleSubmit}
            onCancel={() => { setShowForm(false); setFormErrors({}); setForm(emptyForm()) }}
            onPhotoFiles={handleFormPhotoFiles}
            onZoom={setLightboxSrc}
          />
        )}

        {/* ── filters ── */}
        <div className="flex gap-3 flex-wrap items-center">
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-600 font-medium">Status:</label>
            <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className={selectCls}>
              <option>All</option>
              {STATUSES.map(s => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-600 font-medium">Severity:</label>
            <select value={filterSeverity} onChange={e => setFilterSeverity(e.target.value)} className={selectCls}>
              <option>All</option>
              {SEVERITIES.map(s => <option key={s}>{s}</option>)}
            </select>
          </div>
          <span className="ml-auto text-sm text-gray-500">
            {filtered.length} report{filtered.length !== 1 ? 's' : ''}
          </span>
        </div>

        {/* ── list ── */}
        {loading ? (
          <div className="flex items-center justify-center py-16 text-red-400 gap-2">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm text-gray-500">Loading reports…</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-12 text-center shadow-sm">
            <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-3">
              <AlertTriangle className="w-7 h-7 text-red-300" />
            </div>
            <p className="text-gray-500 text-sm font-medium">No fault reports found.</p>
            {canReport && <p className="text-gray-400 text-xs mt-1">Click "Report Fault" to add one.</p>}
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map(report => (
              <ReportCard
                key={report.id}
                report={report}
                expanded={expandedId === report.id}
                role={role}
                canDelete={canDelete}
                profiles={profiles}
                onToggle={() => setExpandedId(expandedId === report.id ? null : report.id)}
                onDelete={() => deleteReport(report.id)}
                onStatusChange={status => updateStatus(report.id, status)}
                onZoom={setLightboxSrc}
                onPrint={() => setPrintReport(report)}
                onAddPhotos={files => addPhotosToReport(report.id, files)}
                onRemovePhoto={index => removeReportPhoto(report.id, index)}
              />
            ))}
          </div>
        )}

        </> /* end fault list view */}
      </div>
    </div>
  )
}

// ─── ReportForm ───────────────────────────────────────────────────────────────

function ReportForm({ form, setForm, errors, setErrors, submitting, onSubmit, onCancel, onPhotoFiles, onZoom }) {
  const cameraRef  = useRef(null)
  const galleryRef = useRef(null)

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6" style={{borderTop:'4px solid #FF1F3D'}}>
      <h2 className="text-lg font-semibold text-gray-800 mb-4">New Fault Report</h2>
      <form onSubmit={onSubmit} className="space-y-4">
        <FormField label="Title" error={errors.title}>
          <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
            placeholder="Brief description of the fault" className={inputCls} />
        </FormField>

        <div className="grid grid-cols-2 gap-4">
          <FormField label="Category">
            <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} className={inputCls}>
              {CATEGORIES.map(c => <option key={c}>{c}</option>)}
            </select>
          </FormField>
          <FormField label="Severity">
            <select value={form.severity} onChange={e => setForm(f => ({ ...f, severity: e.target.value }))} className={inputCls}>
              {SEVERITIES.map(s => <option key={s}>{s}</option>)}
            </select>
          </FormField>
        </div>

        <FormField label="Location" error={errors.location}>
          <input value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))}
            placeholder="e.g. Floor 2, Room 204" className={inputCls} />
        </FormField>

        <FormField label="Description" error={errors.description}>
          <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
            placeholder="Detailed description of the fault…" rows={3}
            className={`${inputCls} resize-none`} />
        </FormField>

        {/* photos */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Photos <span className="text-xs text-gray-400 font-normal">{form.photos.length}/{MAX_PHOTOS}</span>
          </label>
          <input ref={cameraRef}  type="file" accept="image/*" capture="environment" multiple className="hidden"
            onChange={e => { onPhotoFiles(e.target.files); e.target.value = '' }} />
          <input ref={galleryRef} type="file" accept="image/*" multiple className="hidden"
            onChange={e => { onPhotoFiles(e.target.files); e.target.value = '' }} />
          <div className="flex gap-2">
            <PhotoBtn disabled={form.photos.length >= MAX_PHOTOS} onClick={() => cameraRef.current.click()} icon={<Camera className="w-4 h-4" />}>
              Take Photo
            </PhotoBtn>
            <PhotoBtn disabled={form.photos.length >= MAX_PHOTOS} onClick={() => galleryRef.current.click()} icon={<ImagePlus className="w-4 h-4" />}>
              Gallery
            </PhotoBtn>
          </div>
          <PhotoThumbnails photos={form.photos}
            onRemove={i => setForm(f => ({ ...f, photos: f.photos.filter((_, j) => j !== i) }))}
            onZoom={onZoom} />
        </div>

        <div className="flex gap-3 justify-end">
          <button type="button" onClick={onCancel}
            className="px-4 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors">
            Cancel
          </button>
          <button type="submit" disabled={submitting}
            className="flex items-center gap-2 px-4 py-2 text-sm text-white rounded-lg transition-opacity hover:opacity-90 font-semibold disabled:opacity-60 shadow-sm"
            style={{background:'#FF1F3D'}}>
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Submit Report
          </button>
        </div>
      </form>
    </div>
  )
}

// ─── ReportCard ───────────────────────────────────────────────────────────────

function ReportCard({ report, expanded, role, canDelete, profiles, onToggle, onDelete, onStatusChange, onZoom, onPrint, onAddPhotos, onRemovePhoto }) {
  const cardCameraRef  = useRef(null)
  const cardGalleryRef = useRef(null)
  const photos         = report.photos ?? []
  const reporterName   = report.reporter?.full_name ?? profiles[report.reported_by]?.full_name ?? 'Unknown'

  // What actions can this role take on this report?
  const canApprove = role === 'manager' && report.status === 'Pending'
  const canComplete = role === 'technician' && report.status === 'Approved'

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden hover:shadow-md transition-shadow">
      {/* collapsed row */}
      <div className="flex items-center gap-3 px-4 py-3">
        <button onClick={onToggle} className="flex-1 flex items-center gap-3 text-left min-w-0">
          <span className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium shrink-0 ${STATUS_STYLES[report.status]}`}>
            {STATUS_ICONS[report.status]}{report.status}
          </span>
          <span className="font-medium text-gray-800 truncate text-sm">{report.title}</span>
          {photos.length > 0 && (
            <span className="shrink-0 flex items-center gap-1 text-xs text-gray-400">
              <Camera className="w-3 h-3" />{photos.length}
            </span>
          )}
          <span className={`ml-auto shrink-0 px-2 py-0.5 rounded-full text-xs font-medium ${SEVERITY_STYLES[report.severity]}`}>
            {report.severity}
          </span>
          {expanded ? <ChevronUp className="w-4 h-4 text-gray-400 shrink-0" /> : <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />}
        </button>
        {canDelete && (
          <button onClick={onDelete} className="text-gray-400 hover:text-red-500 transition-colors shrink-0" title="Delete">
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* expanded body */}
      {expanded && (
        <div className="border-t border-red-100 px-4 py-4 bg-red-50/30 space-y-4">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div><span className="text-gray-500">Category:</span> <span className="text-gray-800 font-medium">{report.category}</span></div>
            <div><span className="text-gray-500">Location:</span>  <span className="text-gray-800 font-medium">{report.location}</span></div>
            <div><span className="text-gray-500">Reported by:</span> <span className="text-gray-800 font-medium">{reporterName}</span></div>
            <div><span className="text-gray-500">Date:</span> <span className="text-gray-800">{new Date(report.created_at).toLocaleString()}</span></div>
          </div>

          <p className="text-sm text-gray-700 leading-relaxed">{report.description}</p>

          {/* photos */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-700">
                Photos <span className="text-gray-400 font-normal text-xs">{photos.length}/{MAX_PHOTOS}</span>
              </span>
              {photos.length < MAX_PHOTOS && (
                <div className="flex gap-2">
                  <input ref={cardCameraRef}  type="file" accept="image/*" capture="environment" multiple className="hidden"
                    onChange={e => { onAddPhotos(e.target.files); e.target.value = '' }} />
                  <input ref={cardGalleryRef} type="file" accept="image/*" multiple className="hidden"
                    onChange={e => { onAddPhotos(e.target.files); e.target.value = '' }} />
                  <PhotoBtn onClick={() => cardCameraRef.current.click()}  icon={<Camera className="w-3 h-3" />} small>Camera</PhotoBtn>
                  <PhotoBtn onClick={() => cardGalleryRef.current.click()} icon={<ImagePlus className="w-3 h-3" />} small>Gallery</PhotoBtn>
                </div>
              )}
            </div>
            {photos.length === 0
              ? <p className="text-xs text-gray-400 italic">No photos attached.</p>
              : <PhotoThumbnails photos={photos} onRemove={onRemovePhoto} onZoom={onZoom} />}
          </div>

          {/* actions + print */}
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex gap-2 flex-wrap">
              {/* Manager: approve / reject pending reports */}
              {canApprove && (
                <>
                  <button onClick={() => onStatusChange('Approved')}
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-colors shadow-sm">
                    <CheckCircle className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button onClick={() => onStatusChange('Rejected')}
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-white text-red-600 border border-red-300 hover:bg-red-50 transition-colors">
                    <X className="w-3.5 h-3.5" /> Reject
                  </button>
                </>
              )}
              {/* Technician: mark complete */}
              {canComplete && (
                <button onClick={() => onStatusChange('Completed')}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-green-600 text-white hover:bg-green-700 transition-colors shadow-sm">
                  <CheckCircle className="w-3.5 h-3.5" /> Mark as Completed
                </button>
              )}
            </div>
            <button onClick={onPrint}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs border rounded-lg hover:bg-white transition-colors ml-auto font-medium"
              style={{color:'#FF1F3D', borderColor:'#FF1F3D44'}}>
              <Printer className="w-3.5 h-3.5" /> Print Work Order
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── shared style helpers ─────────────────────────────────────────────────────

const inputCls  = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF1F3D]'
const selectCls = 'border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF1F3D]'

function FormField({ label, error, children }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {children}
      {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
    </div>
  )
}

function PhotoBtn({ onClick, icon, children, disabled, small }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className={`flex items-center gap-1 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${small ? 'px-2 py-1 text-xs' : 'px-3 py-2 text-sm'}`}>
      {icon} {children}
    </button>
  )
}
