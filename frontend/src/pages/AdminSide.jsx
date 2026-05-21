// src/pages/AdminSide.jsx
// Admin-panel for å se og behandle manuelle krav
import { useState, useEffect, useCallback } from 'react'
import { API_URL } from '../lib/api.js'
import { Nav, Footer } from '../components/shared.jsx'

function formatDato(iso) {
  if (!iso) return '–'
  return new Date(iso).toLocaleString('no', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

function StatusMerke({ status }) {
  const farge = status === 'venter' ? '#f59e0b'
    : status === 'godkjent' ? '#22c55e'
    : '#ef4444'
  return (
    <span style={{
      display: 'inline-block',
      padding: '2px 10px',
      borderRadius: 99,
      fontSize: '.75rem',
      fontWeight: 700,
      background: farge + '22',
      color: farge,
      letterSpacing: '.03em',
    }}>
      {status.toUpperCase()}
    </span>
  )
}

export default function AdminSide() {
  const [adminKey, setAdminKey] = useState(() => sessionStorage.getItem('admin_key') || '')
  const [inputKey, setInputKey] = useState('')
  const [loggetInn, setLoggetInn] = useState(!!sessionStorage.getItem('admin_key'))

  const [krav, setKrav] = useState([])
  const [laster, setLaster] = useState(false)
  const [melding, setMelding] = useState(null)
  const [filter, setFilter] = useState('venter')

  const loggInn = (e) => {
    e.preventDefault()
    sessionStorage.setItem('admin_key', inputKey)
    setAdminKey(inputKey)
    setLoggetInn(true)
  }

  const hentKrav = useCallback(async () => {
    setLaster(true)
    setMelding(null)
    try {
      const res = await fetch(`${API_URL}/api/admin/krav`, {
        headers: { 'x-admin-key': adminKey },
      })
      if (res.status === 403) {
        setMelding({ type: 'feil', tekst: 'Ugyldig admin-nøkkel.' })
        sessionStorage.removeItem('admin_key')
        setLoggetInn(false)
        return
      }
      const data = await res.json()
      setKrav(data)
    } catch {
      setMelding({ type: 'feil', tekst: 'Kunne ikke hente krav.' })
    } finally {
      setLaster(false)
    }
  }, [adminKey])

  useEffect(() => {
    if (loggetInn) hentKrav()
  }, [loggetInn, hentKrav])

  const godkjenn = async (id) => {
    setMelding(null)
    const res = await fetch(`${API_URL}/api/admin/godkjenn/${id}`, {
      method: 'POST',
      headers: { 'x-admin-key': adminKey },
    })
    const data = await res.json()
    if (res.ok) {
      setMelding({ type: 'ok', tekst: 'Krav godkjent – magisk lenke sendt!' })
      hentKrav()
    } else {
      setMelding({ type: 'feil', tekst: data.detail || 'Feil ved godkjenning.' })
    }
  }

  const avvis = async (id) => {
    setMelding(null)
    const res = await fetch(`${API_URL}/api/admin/avvis/${id}`, {
      method: 'POST',
      headers: { 'x-admin-key': adminKey },
    })
    if (res.ok) {
      setMelding({ type: 'ok', tekst: 'Krav avvist.' })
      hentKrav()
    } else {
      setMelding({ type: 'feil', tekst: 'Feil ved avvisning.' })
    }
  }

  const filtrerte = krav.filter(k => filter === 'alle' ? true : k.status === filter)

  if (!loggetInn) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
        <Nav />
        <div style={{ maxWidth: 400, margin: '80px auto', padding: '0 24px' }}>
          <div className="card" style={{ padding: '32px' }}>
            <h1 style={{ fontFamily: 'var(--font-d)', fontSize: '1.5rem', fontWeight: 800, color: 'var(--text)', margin: '0 0 8px' }}>
              Admin-panel
            </h1>
            <p style={{ color: 'var(--muted)', fontSize: '.9rem', margin: '0 0 24px' }}>
              Logg inn med admin-nøkkelen fra Railway.
            </p>
            <form onSubmit={loggInn}>
              <input
                type="password"
                value={inputKey}
                onChange={e => setInputKey(e.target.value)}
                placeholder="Admin-nøkkel"
                required
                style={{
                  width: '100%', padding: '10px 14px', borderRadius: 8,
                  border: '1px solid var(--border)', background: 'var(--surface)',
                  color: 'var(--text)', fontSize: '1rem', boxSizing: 'border-box',
                  marginBottom: 16, outline: 'none',
                }}
              />
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                Logg inn
              </button>
            </form>
          </div>
        </div>
        <Footer />
      </div>
    )
  }

  const antallVenter = krav.filter(k => k.status === 'venter').length

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <Nav />

      <div style={{ background: 'var(--nav-bg)', padding: '32px 0 36px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <div className="wrap">
          <h1 style={{ fontFamily: 'var(--font-d)', fontSize: '2rem', fontWeight: 800, color: '#fff', margin: 0 }}>
            Admin-panel
          </h1>
          <p style={{ color: 'rgba(255,255,255,0.5)', margin: '8px 0 0', fontSize: '.9rem' }}>
            {antallVenter > 0
              ? `${antallVenter} krav venter på behandling`
              : 'Ingen ventende krav'}
          </p>
        </div>
      </div>

      <div className="wrap" style={{ padding: '32px 24px 64px' }}>

        {melding && (
          <div style={{
            padding: '12px 16px', borderRadius: 8, marginBottom: 24,
            background: melding.type === 'ok' ? '#22c55e22' : '#ef444422',
            color: melding.type === 'ok' ? '#22c55e' : '#ef4444',
            border: `1px solid ${melding.type === 'ok' ? '#22c55e44' : '#ef444444'}`,
            fontSize: '.9rem', fontWeight: 600,
          }}>
            {melding.tekst}
          </div>
        )}

        {/* Filter-tabs */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
          {['venter', 'godkjent', 'avvist', 'alle'].map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              style={{
                padding: '6px 16px', borderRadius: 99, border: '1px solid var(--border)',
                background: filter === f ? 'var(--accent)' : 'var(--surface)',
                color: filter === f ? '#fff' : 'var(--muted)',
                fontWeight: 600, fontSize: '.82rem', cursor: 'pointer',
              }}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
              {f === 'venter' && antallVenter > 0 && (
                <span style={{ marginLeft: 6, background: '#ef4444', color: '#fff', borderRadius: 99, padding: '1px 6px', fontSize: '.7rem' }}>
                  {antallVenter}
                </span>
              )}
            </button>
          ))}
          <button
            onClick={hentKrav}
            style={{
              marginLeft: 'auto', padding: '6px 16px', borderRadius: 99,
              border: '1px solid var(--border)', background: 'var(--surface)',
              color: 'var(--muted)', fontWeight: 600, fontSize: '.82rem', cursor: 'pointer',
            }}
          >
            ↻ Oppdater
          </button>
        </div>

        {laster ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '48px 0' }}>
            <div style={{ width: 36, height: 36, borderRadius: '50%', border: '4px solid var(--border)', borderTopColor: 'var(--accent)', animation: 'spin .8s linear infinite' }} />
          </div>
        ) : filtrerte.length === 0 ? (
          <p style={{ color: 'var(--muted)', textAlign: 'center', padding: '48px 0' }}>
            Ingen krav i denne kategorien.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {filtrerte.map(k => (
              <div key={k.id} className="card" style={{ padding: '20px 24px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: 240 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                      <span style={{ fontWeight: 700, color: 'var(--text)', fontSize: '1rem' }}>{k.navn}</span>
                      <StatusMerke status={k.status} />
                    </div>
                    <div style={{ fontSize: '.82rem', color: 'var(--muted)', marginBottom: 4 }}>
                      Org.nr: <strong style={{ color: 'var(--text)' }}>{k.orgnr}</strong>
                      {' · '}
                      <a href={`/fysioterapeut/${k.orgnr}`} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>
                        Se profil ↗
                      </a>
                    </div>
                    <div style={{ fontSize: '.82rem', color: 'var(--muted)', marginBottom: 4 }}>
                      Epost: <strong style={{ color: 'var(--text)' }}>{k.epost}</strong>
                    </div>
                    {k.melding && (
                      <div style={{
                        marginTop: 10, padding: '10px 14px', background: 'var(--surface)',
                        borderRadius: 8, border: '1px solid var(--border)',
                        fontSize: '.85rem', color: 'var(--muted)', lineHeight: 1.6,
                        maxWidth: 560,
                      }}>
                        <span style={{ fontWeight: 600, color: 'var(--text)', display: 'block', marginBottom: 4 }}>Melding:</span>
                        {k.melding}
                      </div>
                    )}
                    <div style={{ marginTop: 10, fontSize: '.78rem', color: 'var(--muted)' }}>
                      Sendt inn: {formatDato(k.opprettet)}
                    </div>
                  </div>

                  {k.status === 'venter' && (
                    <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                      <button
                        onClick={() => godkjenn(k.id)}
                        className="btn btn-primary"
                        style={{ padding: '8px 18px', fontSize: '.85rem' }}
                      >
                        ✓ Godkjenn
                      </button>
                      <button
                        onClick={() => avvis(k.id)}
                        className="btn btn-ghost"
                        style={{ padding: '8px 18px', fontSize: '.85rem', color: '#ef4444', borderColor: '#ef444444' }}
                      >
                        ✕ Avvis
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Footer />
    </div>
  )
}
