import { NextRequest, NextResponse } from 'next/server'
import { anthropic, COVER_LETTER_TOOL } from '@/lib/anthropic'
import { createClient } from '@/lib/supabase/server'
import { sanitizeDeep } from '@/lib/sanitize'
import { checkRateLimit } from '@/lib/rate-limit'
import { readCvAndJd } from '@/lib/ai-input'
import { errorMessage } from '@/lib/error-message'
import { sessionUser } from "@/lib/supabase/session-user"
import { withTiming } from "@/lib/server-timing"

export const maxDuration = 60

async function POST_handler(req: NextRequest) {
  try {
    const supabase = await createClient()
    const user = await sessionUser(supabase)
    if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })

    const limited = await checkRateLimit(user.id, 'ai')
    if (limited) return limited

    const input = readCvAndJd(await req.json().catch(() => null))
    if (!input.ok) return NextResponse.json({ error: input.error }, { status: 400 })
    const { cv, jobDescription } = input

    const message = await anthropic.messages.create(
      {
        model: 'claude-sonnet-4-6',
        max_tokens: 1500,
        tools: [COVER_LETTER_TOOL],
        tool_choice: { type: 'tool', name: 'submit_cover_letter' },
        messages: [{
          role: 'user',
          content: `Write a tailored cover letter for this candidate applying to this role.\n\nCV:\n${cv}\n\n---\n\nJob Description:\n${jobDescription}\n\nRules: 3 short paragraphs, professional tone, only use evidence from the CV.`,
        }],
      },
      { headers: { 'anthropic-beta': 'prompt-caching-2024-07-31' } }
    )

    const toolUse = message.content.find((b) => b.type === 'tool_use')
    if (!toolUse || toolUse.type !== 'tool_use') throw new Error('No tool result returned')

    return NextResponse.json(sanitizeDeep(toolUse.input))
  } catch (err) {
    const msg = errorMessage(err)
    console.error('[cover-letter] error:', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

// Server-Timing + the [slow] log (lib/server-timing.ts, 30 Sep 2026).
export const POST = withTiming("/api/cover-letter", "POST", POST_handler)
