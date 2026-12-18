/**
 * Apply Pack: the CV a new pack starts from.
 *
 * Nothing stores a "base CV", so it is the one the candidate last tailored
 * from: their most recent tailor_history.original_cv. The page shows whose
 * role it was last used for and offers "Change".
 */
import { NextResponse } from "next/server"
import { withTiming } from "@/lib/server-timing"
import { failed, signedIn, unauthorised } from "@/lib/apply/server"

export const maxDuration = 10

async function GET_handler() {
  try {
    const s = await signedIn()
    if (!s) return unauthorised()
    const { data, error } = await s.supabase
      .from("tailor_history")
      .select("original_cv, created_at, job_title, company_name")
      .eq("user_id", s.user.id)
      .neq("original_cv", "")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
    if (error) throw error
    const cv = typeof data?.original_cv === "string" ? data.original_cv : ""
    return NextResponse.json({
      cv,
      from: cv ? { created_at: data!.created_at, job_title: data!.job_title ?? "", company_name: data!.company_name ?? "" } : null,
    })
  } catch (e) {
    return failed("load base cv", e)
  }
}

export const GET = withTiming("/api/apply-pack/base-cv", "GET", GET_handler)
