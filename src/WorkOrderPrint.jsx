import { useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Printer, Download, X, Loader2 } from 'lucide-react'
import satsLogo from './assets/sats-logo.png'

const SATS_RED = '#FF1F3D'

// ─── colour maps (used in both screen + PDF render) ─────────────────────────

const SEVERITY_COLORS = {
  Low:      { bg: '#dbeafe', text: '#1d4ed8', border: '#93c5fd' },
  Medium:   { bg: '#ffedd5', text: '#c2410c', border: '#fdba74' },
  High:     { bg: '#fee2e2', text: '#b91c1c', border: '#fca5a5' },
  Critical: { bg: '#f3e8ff', text: '#7e22ce', border: '#d8b4fe' },
}

const STATUS_COLORS = {
  Open:        { bg: '#fee2e2', text: '#b91c1c' },
  'In Progress': { bg: '#fef9c3', text: '#a16207' },
  Resolved:    { bg: '#dcfce7', text: '#15803d' },
}

// ─── helpers ─────────────────────────────────────────────────────────────────

function Badge({ label, colors }) {
  return (
    <span style={{
      display: 'inline-block',
      padding: '2px 10px',
      borderRadius: 99,
      fontSize: 11,
      fontWeight: 700,
      letterSpacing: '0.05em',
      background: colors.bg,
      color: colors.text,
      border: `1px solid ${colors.border ?? colors.bg}`,
    }}>
      {label.toUpperCase()}
    </span>
  )
}

function Field({ label, value, full }) {
  return (
    <div style={{
      gridColumn: full ? '1 / -1' : undefined,
      padding: '8px 12px',
      background: '#f8fafc',
      borderRadius: 6,
      border: '1px solid #e2e8f0',
    }}>
      <div style={{ fontSize: 9, fontWeight: 700, color: '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 3 }}>
        {label}
      </div>
      <div style={{ fontSize: 13, color: '#1e293b', fontWeight: 500, wordBreak: 'break-word' }}>
        {value || '—'}
      </div>
    </div>
  )
}

// ─── SATS logo ────────────────────────────────────────────────────────────────

function SatsLogoBlock() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <img src={satsLogo} alt="SATS" style={{ height: 36, objectFit: 'contain', objectPosition: 'left' }} />
      <div style={{ fontSize: 8, color: '#94a3b8', letterSpacing: '0.12em', textTransform: 'uppercase' }}>
        Maintenance Division
      </div>
    </div>
  )
}

// ─── the A4 document ─────────────────────────────────────────────────────────

function WorkOrderDocument({ report, docRef }) {
  const woId = `WO-${String(report.id).slice(0, 8).toUpperCase()}`
  const qrPayload = JSON.stringify({
    id: woId,
    title: report.title,
    location: report.location,
    severity: report.severity,
    status: report.status,
    date: report.created_at,
  })
  const sev = SEVERITY_COLORS[report.severity] ?? SEVERITY_COLORS.Medium
  const sta = STATUS_COLORS[report.status] ?? STATUS_COLORS.Open
  const photos = report.photos ?? []

  // A4 at 96 dpi = 794 × 1123 px; we keep width fixed, height auto
  const page = {
    width: 794,
    fontFamily: "'Segoe UI', system-ui, -apple-system, sans-serif",
    background: '#ffffff',
    color: '#1e293b',
    padding: '42px 52px',      // ≈ 15 mm
    boxSizing: 'border-box',
  }

  return (
    <div ref={docRef} style={page}>
      {/* ── HEADER ── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
        <SatsLogoBlock />

        {/* centre title */}
        <div style={{ textAlign: 'center', flex: 1, padding: '0 20px' }}>
          <div style={{ fontSize: 22, fontWeight: 900, letterSpacing: '-0.03em', color: '#0f172a' }}>WORK ORDER</div>
          <div style={{
            fontFamily: "'Courier New', Courier, monospace",
            fontSize: 13, fontWeight: 700, letterSpacing: '0.15em',
            color: SATS_RED, marginTop: 4,
          }}>
            {woId}
          </div>
          <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>
            {new Date(report.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
          </div>
        </div>

        {/* QR code */}
        <div style={{ textAlign: 'center' }}>
          <div style={{
            border: `2px solid ${SATS_RED}`, borderRadius: 8, padding: 6,
            display: 'inline-block', background: '#fff',
          }}>
            <QRCodeSVG value={qrPayload} size={72} level="M" />
          </div>
          <div style={{ fontSize: 8, color: '#94a3b8', marginTop: 3, letterSpacing: '0.05em' }}>SCAN FOR DETAILS</div>
        </div>
      </div>

      {/* status + severity strip */}
      <div style={{
        display: 'flex', gap: 8, alignItems: 'center',
        background: '#f1f5f9', borderRadius: 8, padding: '8px 14px',
        marginBottom: 18,
      }}>
        <Badge label={report.status} colors={sta} />
        <Badge label={`${report.severity} severity`} colors={sev} />
        <span style={{ marginLeft: 'auto', fontSize: 10, color: '#64748b' }}>
          {report.category}
        </span>
      </div>

      {/* ── FAULT DETAILS ── */}
      <SectionHeading>Fault Details</SectionHeading>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 18 }}>
        <Field label="Fault Title" value={report.title} full />
        <Field label="Location" value={report.location} />
        <Field label="Category" value={report.category} />
      </div>

      {/* ── DESCRIPTION ── */}
      <SectionHeading>Description</SectionHeading>
      <div style={{
        background: '#f8fafc', borderRadius: 6, border: '1px solid #e2e8f0',
        padding: '10px 14px', marginBottom: 18, minHeight: 64,
        fontSize: 12, lineHeight: 1.6, color: '#334155', whiteSpace: 'pre-wrap',
      }}>
        {report.description || 'No description provided.'}
      </div>

      {/* ── PHOTOS ── */}
      {photos.length > 0 && (
        <>
          <SectionHeading>Site Photos ({photos.length})</SectionHeading>
          <div style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${Math.min(photos.length, 3)}, 1fr)`,
            gap: 10, marginBottom: 18,
          }}>
            {photos.map((src, i) => (
              <div key={i} style={{ borderRadius: 6, overflow: 'hidden', border: '1px solid #e2e8f0', aspectRatio: '4/3', background: '#f1f5f9' }}>
                <img src={src} alt={`Photo ${i + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              </div>
            ))}
          </div>
        </>
      )}

      {/* ── WORK NOTES ── */}
      <SectionHeading>Work Notes / Actions Taken</SectionHeading>
      <div style={{
        background: '#f8fafc', borderRadius: 6, border: '1px solid #e2e8f0',
        padding: '10px 14px', marginBottom: 18, height: 72,
      }} />

      {/* ── SIGN-OFF ── */}
      <SectionHeading>Sign-Off</SectionHeading>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
        {[
          ['Assigned Technician', 'Print name'],
          ['Date Completed', 'DD / MM / YYYY'],
          ['Technician Signature', 'Sign here'],
          ['Verified By', 'Supervisor name & signature'],
        ].map(([label, hint]) => (
          <div key={label}>
            <div style={{ fontSize: 9, fontWeight: 700, color: '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 20 }}>
              {label}
            </div>
            <div style={{ borderBottom: '1.5px solid #334155', paddingBottom: 2 }}>
              <span style={{ fontSize: 9, color: '#cbd5e1' }}>{hint}</span>
            </div>
          </div>
        ))}
      </div>

      {/* ── FOOTER ── */}
      <div style={{
        borderTop: '1px solid #e2e8f0', paddingTop: 10,
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      }}>
        <span style={{ fontSize: 9, color: '#94a3b8' }}>
          Generated by Fault Reporting System · {new Date().toLocaleString()}
        </span>
        <span style={{
          fontFamily: "'Courier New', Courier, monospace",
          fontSize: 9, color: '#94a3b8', letterSpacing: '0.1em',
        }}>
          {woId}
        </span>
      </div>
    </div>
  )
}

function SectionHeading({ children }) {
  return (
    <div style={{
      fontSize: 10, fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase',
      color: SATS_RED, borderBottom: `2px solid ${SATS_RED}`,
      paddingBottom: 4, marginBottom: 10,
    }}>
      {children}
    </div>
  )
}

// ─── print CSS injected into <head> ──────────────────────────────────────────

const PRINT_STYLE = `
  @page { size: A4; margin: 0; }
  @media print {
    html, body { margin: 0; padding: 0; }
    body > *:not(#wo-print-root) { display: none !important; }
    #wo-print-root { display: block !important; }
    .wo-toolbar { display: none !important; }
  }
`

// ─── main export ─────────────────────────────────────────────────────────────

export default function WorkOrderPrint({ report, onClose }) {
  const docRef = useRef(null)
  const [generating, setGenerating] = useState(false)

  async function handleDownloadPDF() {
    setGenerating(true)
    try {
      const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ])

      const canvas = await html2canvas(docRef.current, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        width: 794,
      })

      const imgData = canvas.toDataURL('image/jpeg', 0.92)
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })

      const pdfW = pdf.internal.pageSize.getWidth()   // 210 mm
      const pdfH = pdf.internal.pageSize.getHeight()  // 297 mm
      const imgH = (canvas.height * pdfW) / canvas.width

      let remaining = imgH
      let yOffset = 0

      pdf.addImage(imgData, 'JPEG', 0, yOffset, pdfW, imgH)
      remaining -= pdfH

      while (remaining > 0) {
        yOffset -= pdfH
        pdf.addPage()
        pdf.addImage(imgData, 'JPEG', 0, yOffset, pdfW, imgH)
        remaining -= pdfH
      }

      pdf.save(`work-order-WO-${String(report.id).slice(0, 8).toUpperCase()}.pdf`)
    } finally {
      setGenerating(false)
    }
  }

  function handlePrint() {
    window.print()
  }

  return (
    <>
      <style>{PRINT_STYLE}</style>

      {/* overlay backdrop (hidden on print) */}
      <div
        className="wo-toolbar"
        style={{
          position: 'fixed', inset: 0, zIndex: 50,
          background: 'rgba(15,23,42,0.7)',
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', padding: '24px 16px',
          overflowY: 'auto',
        }}
      >
        {/* toolbar */}
        <div style={{
          width: 794, maxWidth: '100%',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          marginBottom: 12,
        }}>
          <span style={{ color: '#e2e8f0', fontWeight: 600, fontSize: 14 }}>
            Work Order Preview — A4
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={handlePrint}
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '8px 16px', borderRadius: 8, border: 'none', cursor: 'pointer',
                background: '#334155', color: '#e2e8f0', fontSize: 13, fontWeight: 600,
              }}
            >
              <Printer size={15} /> Print
            </button>
            <button
              onClick={handleDownloadPDF}
              disabled={generating}
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '8px 16px', borderRadius: 8, border: 'none', cursor: generating ? 'not-allowed' : 'pointer',
                background: SATS_RED, color: '#fff', fontSize: 13, fontWeight: 600,
                opacity: generating ? 0.7 : 1,
              }}
            >
              {generating ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
              {generating ? 'Generating…' : 'Download PDF'}
            </button>
            <button
              onClick={onClose}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                width: 36, height: 36, borderRadius: 8, border: 'none', cursor: 'pointer',
                background: '#475569', color: '#e2e8f0',
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* paper shadow */}
        <div style={{ boxShadow: '0 25px 60px rgba(0,0,0,0.5)', borderRadius: 4 }}>
          <WorkOrderDocument report={report} docRef={docRef} />
        </div>
      </div>

      {/* print-only root: same document, no toolbar */}
      <div id="wo-print-root" style={{ display: 'none' }}>
        <WorkOrderDocument report={report} docRef={null} />
      </div>
    </>
  )
}
