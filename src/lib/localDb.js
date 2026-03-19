// Thin client for the local Express/SQLite server (server.js)
const BASE = '/api'

async function req(method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
    body:    body !== undefined ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status}`)
  return res.json()
}

export const localDb = {
  getFaults:       ()           => req('GET',    '/faults'),
  createFault:     (data)       => req('POST',   '/faults',      data),
  updateFault:     (id, patch)  => req('PATCH',  `/faults/${id}`, patch),
  deleteFault:     (id)         => req('DELETE', `/faults/${id}`),
}
