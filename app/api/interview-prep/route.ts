import { NextRequest, NextResponse } from 'next/server'
import { anthropic, INTERVIEW_PREP_TOOL } from '@/lib/anthropic'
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
        max_tokens: 3000,
        tools: [INTERVIEW_PREP_TOOL],
        tool_choice: { type: 'tool', name: 'submit_interview_prep' },
        messages: [{
          role: 'user',
          content: `You are an experienced interview coach. Generate 6-8 interview questions this candidate is LIKELY to face for this specific role, with answer frameworks. Be concise in every field: one short sentence each for whyAsked, framework and watchOut; 2-3 short pointsToHit.

Rules:
- Questions must be specific to this JD and this CV — not generic "tell me about yourself" filler (one opener is fine, no more).
- Include at least 2 "gap-probing" questions: where the CV is weakest against the JD, that's exactly what a good interviewer will dig into.
- pointsToHit must reference REAL experience from this CV — name the actual projects, employers, metrics.
- watchOut should flag a pitfall specific to this candidate (e.g. rambling about an irrelevant role, underselling a metric).
- Mix categories: behavioural, technical, role-specific, motivation, gap-probing.

CV:
${cv}

---

Job Description:
${jobDescription}`,
        }],
      },
      { headers: { 'anthropic-beta': 'prompt-caching-2024-07-31' } }
    )

    const toolUse = message.content.find((b) => b.type === 'tool_use')
    if (!toolUse || toolUse.type !== 'tool_use') throw new Error('No tool result returned')

    return NextResponse.json(sanitizeDeep(toolUse.input))
  } catch (err) {
    const msg = errorMessage(err)
    console.error('[interview-prep] error:', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

// Server-Timing + the [slow] log (lib/server-timing.ts, 30 Sep 2026).
export const POST = withTiming("/api/interview-prep", "POST", POST_handler)
