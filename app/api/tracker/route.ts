import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { sessionUser } from "@/lib/supabase/session-user"
import { withTiming } from "@/lib/server-timing"
import { withoutOwnership } from "@/lib/tracker-body"

export const maxDuration = 10

async function GET_handler() {
  try {
    const supabase = await createClient()
    const user = await sessionUser(supabase)
    if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })

    const { data, error } = await supabase
      .from('job_tracker')
      .select('*')
      .eq('user_id', user.id)
      .order('status')
      .order('position')

    if (error) throw error

    // Cards made by an Apply Pack carry what the card shows: when the pack
    // was made and how many fields still need the candidate.
    const jobs = data ?? []
    const packIds = jobs.map((j) => j.pack_id).filter((v): v is string => typeof v === "string")
    if (packIds.length > 0) {
      const { data: packs } = await supabase
        .from('apply_packs')
        .select('id, created_at, status, answers')
        .eq('user_id', user.id)
        .in('id', packIds)
      const byId = new Map((packs ?? []).map((p) => [p.id, p]))
      for (const j of jobs) {
        const p = j.pack_id ? byId.get(j.pack_id) : null
        // A pack set aside ("Not applying") leaves a plain saved card.
        j.pack = p && p.status !== 'archived'
          ? { id: p.id, created_at: p.created_at, status: p.status, needs_you: Array.isArray(p.answers) ? p.answers.filter((a: { state?: string }) => a?.state !== 'ready').length : 0 }
          : null
      }
    }
    return NextResponse.json({ jobs })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}

async function POST_handler(req: NextRequest) {
  try {
    const supabase = await createClient()
    const user = await sessionUser(supabase)
    if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })

    const body = withoutOwnership(await req.json())

    const { data, error } = await supabase
      .from('job_tracker')
      .insert({ ...body, user_id: user.id, notes: body.notes ?? [] })
      .select()
      .single()

    if (error) throw error
    return NextResponse.json({ job: data })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}

// Server-Timing + the [slow] log (lib/server-timing.ts, 30 Sep 2026).
export const GET = withTiming("/api/tracker", "GET", GET_handler)
export const POST = withTiming("/api/tracker", "POST", POST_handler)
