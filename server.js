import express from 'express'
import Database from 'better-sqlite3'
import cors from 'cors'
import { mkdirSync, existsSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const dataDir   = join(__dirname, 'data')
if (!existsSync(dataDir)) mkdirSync(dataDir)

const db = new Database(join(dataDir, 'faults.db'))
db.pragma('journal_mode = WAL')

// ─── schema ───────────────────────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS faults (
    id            TEXT PRIMARY KEY,
    title         TEXT NOT NULL,
    description   TEXT NOT NULL,
    category      TEXT NOT NULL DEFAULT 'Hardware',
    severity      TEXT NOT NULL DEFAULT 'Medium',
    location      TEXT NOT NULL,
    status        TEXT NOT NULL DEFAULT 'Pending',
    photos        TEXT NOT NULL DEFAULT '[]',
    reported_by   TEXT NOT NULL,
    reporter_name TEXT,
    reporter_role TEXT,
    created_at    TEXT NOT NULL,
    updated_at    TEXT NOT NULL
  )
`)

// helper — parse JSON photos back to array
function row(r) {
  if (!r) return null
  return {
    ...r,
    photos:   JSON.parse(r.photos || '[]'),
    reporter: { full_name: r.reporter_name, role: r.reporter_role },
  }
}

// ─── express app ──────────────────────────────────────────────────────────────
const app = express()
app.use(cors())
app.use(express.json({ limit: '100mb' }))   // large limit for base64 photos

// GET all faults
app.get('/api/faults', (_req, res) => {
  const rows = db.prepare('SELECT * FROM faults ORDER BY created_at DESC').all()
  res.json(rows.map(row))
})

// POST create fault
app.post('/api/faults', (req, res) => {
  const { id, title, description, category, severity, location, status, photos, reported_by, reporter } = req.body
  const now = new Date().toISOString()
  db.prepare(`
    INSERT INTO faults
      (id, title, description, category, severity, location, status, photos, reported_by, reporter_name, reporter_role, created_at, updated_at)
    VALUES
      (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, title, description, category, severity, location,
    status ?? 'Pending',
    JSON.stringify(photos ?? []),
    reported_by,
    reporter?.full_name ?? '',
    reporter?.role ?? '',
    now, now
  )
  res.json(row(db.prepare('SELECT * FROM faults WHERE id = ?').get(id)))
})

// PATCH update fault (status, photos, etc.)
app.patch('/api/faults/:id', (req, res) => {
  const { id } = req.params
  const body   = { ...req.body }

  // serialise arrays/objects for SQLite
  if (body.photos !== undefined) body.photos = JSON.stringify(body.photos)

  const sets   = Object.keys(body).map(k => `${k} = ?`).join(', ')
  const values = Object.values(body)
  db.prepare(`UPDATE faults SET ${sets}, updated_at = ? WHERE id = ?`)
    .run(...values, new Date().toISOString(), id)

  res.json(row(db.prepare('SELECT * FROM faults WHERE id = ?').get(id)))
})

// DELETE fault
app.delete('/api/faults/:id', (req, res) => {
  db.prepare('DELETE FROM faults WHERE id = ?').run(req.params.id)
  res.json({ ok: true })
})

const PORT = 3001
app.listen(PORT, () => {
  console.log(`✓ Local SQLite server  →  http://localhost:${PORT}`)
  console.log(`  Database file        →  ${join(dataDir, 'faults.db')}`)
})
