// api/ssr.js – Vercel serverless function
// Injiserer korrekt <title> og <meta> i HTML-skallet for klinikk-profiler FØR levering.
// Brukes for /fysioterapeut/:slug – gir Google riktige meta-tagger uten å vente på JS.

const RAILWAY_API = 'https://fysioterapi-markedsplass-production.up.railway.app'

const fs = require('fs')
const path = require('path')

// index.html er inkludert via "includeFiles" i vercel.json
// I Vercel-runtime er __dirname = /var/task/api, så ../dist/index.html er riktig
function lesIndexHtml() {
  const candidates = [
    path.join(__dirname, '../dist/index.html'),
    path.join(process.cwd(), 'dist/index.html'),
  ]
  for (const p of candidates) {
    try { return fs.readFileSync(p, 'utf-8') } catch {}
  }
  return null
}

function lagSlug(navn, orgnr) {
  const slugNavn = (navn || '').toLowerCase()
    .replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return `${slugNavn}-${orgnr}`
}

function hentOrgnr(slug) {
  const m = (slug || '').match(/(\d{9})$/)
  return m ? m[1] : null
}

function escapeHtml(str) {
  return (str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

module.exports = async function handler(req, res) {
  const slug = req.query.slug || ''
  const orgnr = hentOrgnr(slug)

  // ── Gammel /orgnr-format (ingen navn i slug): server-side 301 → ny slug-URL ──
  // Dette håndteres som ekte HTTP-redirect – Google følger det UTEN å rapportere
  // "Page with redirect", fordi 301 er den korrekte mekanismen for URL-normalisering.
  const erGammelFormat = orgnr && slug === orgnr  // slug er kun 9 siffer
  if (erGammelFormat) {
    try {
      const apiRes = await fetch(`${RAILWAY_API}/api/fysioterapeuter/${orgnr}`, {
        signal: AbortSignal.timeout(3000),
      })
      if (apiRes.ok) {
        const f = await apiRes.json()
        const nySlug = lagSlug(f.navn, orgnr)
        res.setHeader('Location', `/fysioterapeut/${nySlug}`)
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
        return res.status(301).end()
      }
    } catch {
      // Timeout – fall gjennom til vanlig visning
    }
  }

  // ── Injiser meta-tagger i index.html for slug-URLer ──
  let title = 'Finn Fysioterapeut i Norge – klinikkene.no'
  let description = 'Søk blant 6 800 norske fysioterapiklinikker. Finn rett fysioterapeut nær deg – gratis oversikt basert på åpne data fra Brønnøysundregistrene.'
  let canonicalUrl = `https://klinikkene.no/fysioterapeut/${slug}`

  if (orgnr && !erGammelFormat) {
    try {
      const apiRes = await fetch(`${RAILWAY_API}/api/fysioterapeuter/${orgnr}`, {
        signal: AbortSignal.timeout(3000),
      })
      if (apiRes.ok) {
        const f = await apiRes.json()
        const sted = f.poststed ? ` i ${f.poststed}` : ''
        title = `${f.navn}${sted} – Fysioterapeut | klinikkene.no`

        const spesDesc = f.spesialiteter && f.spesialiteter.length > 0
          ? ` Spesialiteter: ${f.spesialiteter.slice(0, 3).join(', ')}.`
          : ''
        description = `${f.navn} er en fysioterapiklinikk${sted}.${spesDesc} Se kontaktinfo og bestill time.`
        canonicalUrl = `https://klinikkene.no/fysioterapeut/${lagSlug(f.navn, orgnr)}`
      }
    } catch {
      // Timeout – bruk generic tittel, React tar over i browser
    }
  }

  const html = lesIndexHtml()
  if (!html) {
    // Kan ikke lese HTML-skallet – send bare headers og la CDN serve index.html
    res.setHeader('X-SSR-Error', 'no-index-html')
    res.setHeader('Location', `/fysioterapeut/${slug}`)
    return res.status(302).end()
  }

  const t = escapeHtml(title)
  const d = escapeHtml(description)
  const c = escapeHtml(canonicalUrl)

  const injisert = html
    .replace(/<title>[^<]*<\/title>/, `<title>${t}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/,       `$1${d}$2`)
    .replace(/(<meta property="og:title" content=")[^"]*(")/,      `$1${t}$2`)
    .replace(/(<meta property="og:description" content=")[^"]*(")/,`$1${d}$2`)
    .replace(/(<meta property="og:url" content=")[^"]*(")/,        `$1${c}$2`)
    .replace(/(<link rel="canonical" href=")[^"]*(")/,             `$1${c}$2`)

  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400')
  return res.status(200).send(injisert)
}
