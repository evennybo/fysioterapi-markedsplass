// src/pages/OmrådeSide.jsx
// Dedikerte SEO-sider:
//   /fysioterapeuter/:sted
//   /fysioterapeuter/:sted/:spesialitet
//   /fylke/:fylke
//   /spesialitet/:spesialitet
import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { sokFysioterapeuter } from '../lib/api.js'
import { Nav, Footer, FaqAccordion } from '../components/shared.jsx'
import { genererSEOInnhold, GENERELL_FAQ, ALLE_SPESIALITETER, RELATERTE_BYER } from '../lib/seoContent.js'
import { ResultatKort } from './SokSide.jsx'

const SITE = 'https://klinikkene.no'

// Slug → visningsnavn
const SLUG_NAVN = {
  'rygg-og-nakke': 'Rygg og nakke',
  'barn-og-unge': 'Barn og unge',
  'eldre-og-geriatri': 'Eldre og geriatri',
  'post-operativ': 'Post-operativ',
  'arbeidsrelaterte-skader': 'Arbeidsrelaterte skader',
  'hodepine-og-svimmelhet': 'Hodepine og svimmelhet',
  // Fylker
  'oslo': 'Oslo', 'viken': 'Viken', 'innlandet': 'Innlandet',
  'vestfold-og-telemark': 'Vestfold og Telemark',
  'agder': 'Agder', 'rogaland': 'Rogaland', 'vestland': 'Vestland',
  'more-og-romsdal': 'Møre og Romsdal', 'trondelag': 'Trøndelag',
  'nordland': 'Nordland', 'troms-og-finnmark': 'Troms og Finnmark',
}

function slugTilNavn(slug) {
  if (!slug) return ''
  if (SLUG_NAVN[slug]) return SLUG_NAVN[slug]
  return slug.charAt(0).toUpperCase() + slug.slice(1).replace(/-/g, ' ')
}

export default function OmrådeSide({ type }) {
  // type: 'sted' | 'fylke' | 'spesialitet' | 'kombinasjon'
  const { sted: stedSlug, fylke: fylkeSlug, spesialitet: specSlug } = useParams()
  const navigate = useNavigate()

  const stedNavn     = slugTilNavn(stedSlug || fylkeSlug)
  const specNavn     = slugTilNavn(specSlug)
  // Visningstekst for SEO-seksjoner – sted, fylke eller spesialitet avhengig av sidetype
  const visningsNavn = type === 'spesialitet' ? specNavn : stedNavn

  const q = (type === 'sted' || type === 'kombinasjon') ? stedNavn
          : type === 'fylke' ? '' : ''
  const fylke = type === 'fylke' ? stedNavn : ''
  const spesialitet = (type === 'spesialitet' || type === 'kombinasjon') ? specNavn : ''

  const canonicalUrl =
    type === 'sted'        ? `${SITE}/fysioterapeuter/${stedSlug}`
    : type === 'fylke'     ? `${SITE}/fylke/${fylkeSlug}`
    : type === 'spesialitet' ? `${SITE}/spesialitet/${specSlug}`
    : `${SITE}/fysioterapeuter/${stedSlug}/${specSlug}`  // kombinasjon

  const [resultater, setResultater] = useState([])
  const [totalt, setTotalt]         = useState(0)
  const [side, setSide]             = useState(0)
  const [sider, setSider]           = useState(0)
  const [laster, setLaster]         = useState(true)

  const seo = genererSEOInnhold({ q, spesialitet, fylke })

  // H1 for kombinasjon og fylke (ikke dekket av genererSEOInnhold)
  const h1 = type === 'kombinasjon'
    ? `Fysioterapeuter i ${stedNavn} – ${specNavn}`
    : type === 'fylke'
    ? `Fysioterapeuter i ${stedNavn} fylke`
    : seo.h1

  // SEO meta
  useEffect(() => {
    const tittel = `${h1} | klinikkene.no`
    document.title = tittel

    const setOrCreate = (sel, attrs) => {
      let el = document.querySelector(sel)
      if (!el) { el = document.createElement('meta'); document.head.appendChild(el) }
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v))
    }
    setOrCreate('meta[name="description"]', { name: 'description', content: seo.metaDesc })
    setOrCreate('meta[property="og:title"]', { property: 'og:title', content: tittel })
    setOrCreate('meta[property="og:description"]', { property: 'og:description', content: seo.metaDesc })
    setOrCreate('meta[property="og:url"]', { property: 'og:url', content: canonicalUrl })

    let canonical = document.querySelector('link[rel="canonical"]')
    if (!canonical) { canonical = document.createElement('link'); canonical.rel = 'canonical'; document.head.appendChild(canonical) }
    canonical.href = canonicalUrl

    // BreadcrumbList + FAQPage JSON-LD
    const existing = document.getElementById('ld-json-omrade')
    if (existing) existing.remove()
    const sc = document.createElement('script')
    sc.id = 'ld-json-omrade'; sc.type = 'application/ld+json'

    const breadcrumbs = [{ '@type': 'ListItem', position: 1, name: 'Hjem', item: SITE }]
    if (type === 'kombinasjon') {
      breadcrumbs.push({ '@type': 'ListItem', position: 2, name: `Fysioterapeuter i ${stedNavn}`, item: `${SITE}/fysioterapeuter/${stedSlug}` })
      breadcrumbs.push({ '@type': 'ListItem', position: 3, name: h1, item: canonicalUrl })
    } else {
      breadcrumbs.push({ '@type': 'ListItem', position: 2, name: h1, item: canonicalUrl })
    }

    sc.text = JSON.stringify([
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbs,
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: GENERELL_FAQ.map(item => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
      },
    ])
    document.head.appendChild(sc)

    return () => {
      document.title = 'Finn Fysioterapeut i Norge – klinikkene.no'
      document.getElementById('ld-json-omrade')?.remove()
      document.querySelector('link[rel="canonical"]')?.setAttribute('href', `${SITE}/`)
    }
  }, [h1, seo.metaDesc, canonicalUrl])

  // Søk
  const sok = useCallback(async (nyeSide = 0) => {
    setLaster(true)
    try {
      const data = await sokFysioterapeuter({ q, fylke, spesialitet, page: nyeSide, size: 20 })
      setResultater(data.resultater)
      setTotalt(data.totalt)
      setSide(data.side)
      setSider(data.sider)
    } catch (e) { console.error(e) }
    finally { setLaster(false) }
  }, [q, spesialitet])

  useEffect(() => { sok(0) }, [q, spesialitet])

  const { stedInnhold, specInnhold } = seo

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <Nav />

      {/* Hero */}
      <div style={{ background: 'var(--nav-bg)', padding: '40px 0 44px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <div className="wrap">
          <nav className="breadcrumb">
            <span style={{ cursor: 'pointer' }} onClick={() => navigate('/')}>Hjem</span>
            <span className="breadcrumb-sep">›</span>
            <span style={{ color: 'rgba(255,255,255,0.85)', fontWeight: 500 }}>{seo.h1}</span>
          </nav>
          <h1 style={{ fontFamily: 'var(--font-d)', fontSize: 'clamp(1.8rem, 4vw, 2.6rem)', fontWeight: 800, color: '#fff', margin: '16px 0 10px', letterSpacing: '-.02em' }}>
            {h1}
          </h1>
          <p style={{ color: 'rgba(255,255,255,0.55)', fontSize: '1rem', margin: 0 }}>
            {laster ? 'Laster ...' : `${totalt.toLocaleString('no')} klinikker funnet`}
          </p>
        </div>
      </div>

      <div className="wrap" style={{ padding: '32px 24px 64px' }}>

        {/* Resultater */}
        {laster ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '48px 0' }}>
            <div style={{ width: 36, height: 36, borderRadius: '50%', border: '4px solid var(--border)', borderTopColor: 'var(--accent)', animation: 'spin .8s linear infinite' }} />
          </div>
        ) : resultater.length === 0 ? (
          <p style={{ color: 'var(--muted)', textAlign: 'center', padding: '48px 0' }}>Ingen klinikker funnet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 32 }}>
            {resultater.map(f => <ResultatKort key={f.organisasjonsnummer} f={f} />)}
          </div>
        )}

        {/* Paginering */}
        {sider > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 48 }}>
            {side > 0 && (
              <button className="btn btn-ghost" onClick={() => { sok(side - 1); setSide(side - 1) }}>← Forrige</button>
            )}
            <span style={{ padding: '8px 16px', fontSize: '.88rem', color: 'var(--muted)' }}>
              Side {side + 1} av {sider}
            </span>
            {side < sider - 1 && (
              <button className="btn btn-ghost" onClick={() => { sok(side + 1); setSide(side + 1) }}>Neste →</button>
            )}
          </div>
        )}

        {/* SEO-innhold */}
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 48 }}>

          {/* Sted-innhold */}
          {stedInnhold && (
            <section style={{ marginBottom: 48 }}>
              <h2 style={{ fontFamily: 'var(--font-d)', fontSize: 'clamp(1.2rem, 2.5vw, 1.6rem)', fontWeight: 700, color: 'var(--text)', margin: '0 0 16px', letterSpacing: '-.01em' }}>
                Om fysioterapi i {visningsNavn}
              </h2>
              <p style={{ color: 'var(--muted)', lineHeight: 1.75, fontSize: '.95rem', maxWidth: 720, margin: '0 0 16px' }}>{stedInnhold.intro}</p>
              {stedInnhold.fakta && (
                <p style={{ color: 'var(--muted)', lineHeight: 1.75, fontSize: '.95rem', maxWidth: 720, margin: '0 0 24px' }}>{stedInnhold.fakta}</p>
              )}
              {stedInnhold.bydeler && (
                <div style={{ marginBottom: 32 }}>
                  <h3 style={{ fontFamily: 'var(--font-d)', fontSize: '1.05rem', fontWeight: 700, color: 'var(--text)', margin: '0 0 12px' }}>
                    Finn fysioterapeut i din bydel
                  </h3>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {stedInnhold.bydeler.map(b => (
                      <a key={b} href={`/fysioterapeuter/${b.toLowerCase().replace(/ /g, '-')}`}
                        style={{ padding: '6px 14px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 99, fontSize: '.82rem', fontWeight: 600, color: 'var(--text)', textDecoration: 'none' }}>
                        {b}
                      </a>
                    ))}
                  </div>
                </div>
              )}
              <p style={{ fontSize: '.82rem', color: 'var(--muted)' }}>
                Kilde:{' '}
                <a href="https://www.fysio.no" target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>Norsk Fysioterapeutforbund</a>
                {' · '}
                <a href="https://snl.no/fysioterapi" target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>Store norske leksikon</a>
              </p>
            </section>
          )}

          {/* Spesialitet-innhold */}
          {specInnhold && (
            <section style={{ marginBottom: 48 }}>
              <h2 style={{ fontFamily: 'var(--font-d)', fontSize: 'clamp(1.2rem, 2.5vw, 1.6rem)', fontWeight: 700, color: 'var(--text)', margin: '0 0 16px', letterSpacing: '-.01em' }}>
                Hva er {visningsNavn.toLowerCase()}?
              </h2>
              <p style={{ color: 'var(--muted)', lineHeight: 1.75, fontSize: '.95rem', maxWidth: 720, margin: '0 0 16px' }}>{specInnhold.hva}</p>
              <h3 style={{ fontFamily: 'var(--font-d)', fontSize: '1.05rem', fontWeight: 700, color: 'var(--text)', margin: '0 0 8px' }}>Når bør du oppsøke hjelp?</h3>
              <p style={{ color: 'var(--muted)', lineHeight: 1.75, fontSize: '.92rem', maxWidth: 720, margin: '0 0 16px' }}>{specInnhold.nar}</p>
              <h3 style={{ fontFamily: 'var(--font-d)', fontSize: '1.05rem', fontWeight: 700, color: 'var(--text)', margin: '0 0 8px' }}>Vanlige behandlingsmetoder</h3>
              <ul style={{ color: 'var(--muted)', lineHeight: 1.8, fontSize: '.92rem', paddingLeft: 20, margin: '0 0 16px' }}>
                {specInnhold.behandling.map(b => <li key={b}>{b}</li>)}
              </ul>
              {specInnhold.kilde && (
                <p style={{ fontSize: '.82rem', color: 'var(--muted)' }}>
                  Les mer:{' '}
                  <a href={specInnhold.kilde.url} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>{specInnhold.kilde.tekst}</a>
                  {' · '}
                  <a href={`https://snl.no/${encodeURIComponent(visningsNavn.toLowerCase().replace(/ /g, '_'))}`} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>Store norske leksikon</a>
                </p>
              )}
            </section>
          )}

          {/* FAQ */}
          <section style={{ marginBottom: 48 }}>
            <h2 style={{ fontFamily: 'var(--font-d)', fontSize: 'clamp(1.2rem, 2.5vw, 1.6rem)', fontWeight: 700, color: 'var(--text)', margin: '0 0 20px', letterSpacing: '-.01em' }}>
              Ofte stilte spørsmål
            </h2>
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ padding: '0 20px' }}>
                <FaqAccordion items={GENERELL_FAQ} />
              </div>
            </div>
          </section>

          {/* Spesialiteter i dette stedet */}
          {(type === 'sted' || type === 'fylke') && (
            <section style={{ marginBottom: 48 }}>
              <h2 style={{ fontFamily: 'var(--font-d)', fontSize: '1.15rem', fontWeight: 700, color: 'var(--text)', margin: '0 0 14px' }}>
                Finn fysioterapeut etter spesialitet i {visningsNavn}
              </h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {ALLE_SPESIALITETER.map(s => {
                  const slug = s.toLowerCase().replace(/æ/g,'ae').replace(/ø/g,'o').replace(/å/g,'a').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')
                  const bySlug = (stedSlug || fylkeSlug || '')
                  return (
                    <a key={s} href={`/fysioterapeuter/${bySlug}/${slug}`}
                      style={{ padding: '6px 14px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 99, fontSize: '.82rem', fontWeight: 600, color: 'var(--text)', textDecoration: 'none' }}>
                      {s}
                    </a>
                  )
                })}
              </div>
            </section>
          )}

          {/* Relaterte byer */}
          {(type === 'sted' || type === 'kombinasjon') && RELATERTE_BYER[visningsNavn.toLowerCase()] && (
            <section style={{ marginBottom: 48 }}>
              <h2 style={{ fontFamily: 'var(--font-d)', fontSize: '1.15rem', fontWeight: 700, color: 'var(--text)', margin: '0 0 14px' }}>
                Fysioterapeuter i nabobyer
              </h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {RELATERTE_BYER[visningsNavn.toLowerCase()].map(by => {
                  const slug = by.toLowerCase().replace(/æ/g,'ae').replace(/ø/g,'o').replace(/å/g,'a').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')
                  return (
                    <a key={by} href={`/fysioterapeuter/${slug}`}
                      style={{ padding: '6px 14px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 99, fontSize: '.82rem', fontWeight: 600, color: 'var(--text)', textDecoration: 'none' }}>
                      {by}
                    </a>
                  )
                })}
              </div>
            </section>
          )}

          {/* Andre steder med denne spesialiteten */}
          {type === 'spesialitet' && (
            <section style={{ marginBottom: 48 }}>
              <h2 style={{ fontFamily: 'var(--font-d)', fontSize: '1.15rem', fontWeight: 700, color: 'var(--text)', margin: '0 0 14px' }}>
                Finn {visningsNavn.toLowerCase()} i din by
              </h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {['Oslo','Bergen','Trondheim','Stavanger','Tromsø','Kristiansand','Drammen','Sandnes','Fredrikstad','Bodø','Ålesund','Tønsberg'].map(by => {
                  const bySlug = by.toLowerCase().replace(/æ/g,'ae').replace(/ø/g,'o').replace(/å/g,'a').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')
                  return (
                    <a key={by} href={`/fysioterapeuter/${bySlug}/${specSlug}`}
                      style={{ padding: '6px 14px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 99, fontSize: '.82rem', fontWeight: 600, color: 'var(--text)', textDecoration: 'none' }}>
                      {by}
                    </a>
                  )
                })}
              </div>
            </section>
          )}

          {/* Datagrunnlag */}
          <section>
            <p style={{ color: 'var(--muted)', lineHeight: 1.75, fontSize: '.85rem', maxWidth: 680 }}>
              Oversikten viser klinikker registrert i{' '}
              <a href="https://www.brreg.no" target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>Brønnøysundregistrene</a>{' '}
              med næringskode 86.950 (Fysioterapi- og ergoterapitjenester).
              Data lisensiert under{' '}
              <a href="https://data.norge.no/nlod/no/" target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>NLOD</a>.
            </p>
          </section>
        </div>
      </div>

      <Footer />
    </div>
  )
}
