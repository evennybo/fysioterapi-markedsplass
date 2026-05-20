// api/ssr.js – Vercel serverless function
// Injiserer korrekt <title> og <meta> i HTML-skallet for klinikk-profiler FØR levering.
// Brukes for /fysioterapeut/:slug slik at Google ser riktige meta-tagger uten å vente på JS.

const RAILWAY_API = 'https://fysioterapi-markedsplass-production.up.railway.app'

// Hent index.html fra Vercel's statiske filer (dist/)
// I Vercel functions-runtime er __dirname tilgjengelig, men vi bruker fs relative til /var/task
const fs = require('fs')
const path = require('path')

function hentOrgnr(slug) {
  const m = (slug || '').match(/(\d{9})$/)
  return m ? m[1] : null
}

function escapeHtml(str) {
  return (str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

module.exports = async function handler(req, res) {
  // req.url er f.eks. /api/ssr?slug=3t-klinikken-as-914781566
  const slug = req.query.slug || ''
  const orgnr = hentOrgnr(slug)

  let title = 'Finn Fysioterapeut i Norge – klinikkene.no'
  let description = 'Søk blant 6 800 norske fysioterapiklinikker. Finn rett fysioterapeut nær deg – gratis oversikt basert på åpne data fra Brønnøysundregistrene.'
  let canonicalUrl = `https://klinikkene.no/fysioterapeut/${slug}`

  if (orgnr) {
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

        // Canonical bruker alltid slug-format (klinikknavn + orgnr)
        const slugNavn = (f.navn || '').toLowerCase()
          .replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a')
          .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
        canonicalUrl = `https://klinikkene.no/fysioterapeut/${slugNavn}-${orgnr}`
      }
    } catch {
      // Timeout eller nettverksfeil – bruk generic tittel, React tar over
    }
  }

  // Les index.html fra dist/
  const indexPath = path.join(process.cwd(), 'dist', 'index.html')
  let html = ''
  try {
    html = fs.readFileSync(indexPath, 'utf-8')
  } catch {
    // Fallback hvis dist/ ikke finnes (lokal dev)
    res.status(302).setHeader('Location', `/fysioterapeut/${slug}`).end()
    return
  }

  const titleEsc = escapeHtml(title)
  const descEsc = escapeHtml(description)
  const canonEsc = escapeHtml(canonicalUrl)

  html = html
    .replace(/<title>[^<]*<\/title>/, `<title>${titleEsc}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/,    `$1${descEsc}$2`)
    .replace(/(<meta property="og:title" content=")[^"]*(")/,   `$1${titleEsc}$2`)
    .replace(/(<meta property="og:description" content=")[^"]*(")/,`$1${descEsc}$2`)
    .replace(/(<meta property="og:url" content=")[^"]*(")/,     `$1${canonEsc}$2`)
    .replace(/(<link rel="canonical" href=")[^"]*(")/,          `$1${canonEsc}$2`)

  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400')
  res.status(200).send(html)
}
