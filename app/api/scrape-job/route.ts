import { NextRequest, NextResponse } from 'next/server'
import { normalizeJobUrl } from '@/lib/job-url'
import { errorMessage } from '@/lib/error-message'
import { withTiming } from "@/lib/server-timing"
import { checkPublicToolLimit } from "@/lib/public-tool-limit"

export const maxDuration = 30

/**
 * LinkedIn's terms forbid automated fetching of its pages, so a LinkedIn link
 * is never fetched: not directly, and not through a reader service either.
 * The user is asked to paste the description instead. (Removed 23 Dec 2026;
 * this route used to call LinkedIn's guest job API.)
 */
const LINKEDIN_HOST = /(^|\.)(linkedin\.com|lnkd\.in)$/i
const LINKEDIN_MESSAGE =
  "We can't read LinkedIn links: LinkedIn doesn't allow it. Open the job on LinkedIn, copy the description and paste it here."

/** Generic fallback — Jina AI Reader strips nav/ads from most job boards */
async function scrapeGeneric(url: URL): Promise<string | null> {
  const res = await fetch(`https://r.jina.ai/${url.toString()}`, {
    headers: { 'Accept': 'text/plain', 'X-Return-Format': 'text' },
    signal: AbortSignal.timeout(20_000),
  })
  if (!res.ok) return null
  const text = (await res.text()).trim()
  return text.length >= 100 ? text : null
}

async function POST_handler(req: NextRequest) {
  try {
    const limited = await checkPublicToolLimit(req, "scrape-job")
    if (limited) return limited
    const { url } = await req.json()

    if (!url || typeof url !== 'string') {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 })
    }

    const parsedUrl = normalizeJobUrl(url)
    if (!parsedUrl) {
      return NextResponse.json({ error: 'Invalid URL' }, { status: 400 })
    }

    if (LINKEDIN_HOST.test(parsedUrl.hostname)) {
      return NextResponse.json({ error: LINKEDIN_MESSAGE, linkedin: true }, { status: 422 })
    }

    let text = await scrapeGeneric(parsedUrl)

    if (!text) {
      return NextResponse.json(
        { error: 'Could not extract the job description from this URL. Try pasting the text manually.' },
        { status: 422 }
      )
    }

    if (text.length > 8000) {
      text = text.slice(0, 8000) + '\n\n[Truncated for length]'
    }

    return NextResponse.json({ text })
  } catch (err) {
    const msg = errorMessage(err)
    console.error('[scrape-job] error:', msg)
    return NextResponse.json({
      error: msg.includes('timed out') || msg.includes('timeout')
        ? 'The page took too long to load. Try pasting the job description manually.'
        : 'Could not fetch this URL. Try pasting the job description manually.'
    }, { status: 500 })
  }
}

// Server-Timing + the [slow] log (lib/server-timing.ts, 30 Sep 2026).
export const POST = withTiming("/api/scrape-job", "POST", POST_handler)
