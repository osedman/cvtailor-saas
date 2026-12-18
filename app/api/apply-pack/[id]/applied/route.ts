/**
 * Apply Pack: "I've applied".
 *
 * The candidate applied on the employer's site themselves; this only records
 * it. The pack and its tracker card move to `applied` with the date. Saying
 * it twice keeps the first date.
 */
import { NextRequest, NextResponse } from "next/server"
import { withTiming } from "@/lib/server-timing"
import { PACK_COLUMNS, failed, loadPack, notFound, publicPack, signedIn, unauthorised, type PackRow } from "@/lib/apply/server"

export const maxDuration = 15

async function POST_handler(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const s = await signedIn()
    if (!s) return unauthorised()
    const pack = await loadPack(s.supabase, s.user.id, (await params).id)
    if (!pack) return notFound()
    if (pack.status === "applied") return NextResponse.json({ pack: publicPack(pack) })
    if (pack.status !== "ready") return NextResponse.json({ error: "This pack isn't ready yet." }, { status: 409 })

    const now = new Date().toISOString()
    if (pack.tracker_id) {
      // Only a card still in "saved" moves: one the candidate already took to
      // interview or offer stays where they put it.
      const { data: last } = await s.supabase
        .from("job_tracker").select("position").eq("user_id", s.user.id).eq("status", "applied")
        .order("position", { ascending: false }).limit(1).maybeSingle()
      const position = typeof last?.position === "number" ? last.position + 1 : 0
      const { error: mErr } = await s.supabase
        .from("job_tracker").update({ status: "applied", position, applied_at: now, updated_at: now })
        .eq("id", pack.tracker_id).eq("user_id", s.user.id).eq("status", "saved")
      if (mErr) throw mErr
      const { error: dErr } = await s.supabase
        .from("job_tracker").update({ applied_at: now })
        .eq("id", pack.tracker_id).eq("user_id", s.user.id).is("applied_at", null)
      if (dErr) throw dErr
    }
    const { data, error } = await s.supabase
      .from("apply_packs").update({ status: "applied", applied_at: now, updated_at: now })
      .eq("id", pack.id).eq("user_id", s.user.id).select(PACK_COLUMNS).single()
    if (error) throw error
    return NextResponse.json({ pack: publicPack(data as PackRow) })
  } catch (e) {
    return failed("mark applied", e)
  }
}

export const POST = withTiming("/api/apply-pack/[id]/applied", "POST", POST_handler)
