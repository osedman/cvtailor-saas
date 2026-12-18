/**
 * What every Apply Pack route does first: find the signed-in user, and load a
 * pack as that user. Row security is the guard (a pack belonging to someone
 * else is simply not found); the user_id filter is belt and braces.
 */
import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { sessionUser, type SessionUser } from "@/lib/supabase/session-user"
import type { PackAnswer } from "./answers"
import type { JobQuestion, ReadJob } from "./job-reader"

export type Supabase = Awaited<ReturnType<typeof createClient>>

export interface PackRow {
  id: string
  user_id: string
  job_url: string | null
  url_hash: string | null
  read_source: string
  job: ReadJob
  questions: JobQuestion[]
  answers: PackAnswer[]
  tailor_history_id: string | null
  tracker_id: string | null
  status: "building" | "ready" | "failed" | "applied" | "archived"
  error: string | null
  created_at: string
  updated_at: string
  applied_at: string | null
}

export const PACK_COLUMNS =
  "id, user_id, job_url, url_hash, read_source, job, questions, answers, tailor_history_id, tracker_id, status, error, created_at, updated_at, applied_at"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v)

export const unauthorised = () => NextResponse.json({ error: "Unauthorised" }, { status: 401 })
export const notFound = () => NextResponse.json({ error: "We couldn't find that pack." }, { status: 404 })
export const badRequest = (error: string) => NextResponse.json({ error }, { status: 400 })

/** A failure the candidate can't act on: logged by name only, never repeated to them. */
export function failed(where: string, e: unknown): NextResponse {
  const o = (e ?? {}) as { name?: unknown; code?: unknown }
  console.error(`[apply] ${where} failed`, { name: typeof o.name === "string" ? o.name : typeof e, code: typeof o.code === "string" ? o.code : undefined })
  return NextResponse.json({ error: "Something went wrong on our side. Please try again." }, { status: 500 })
}

export async function signedIn(): Promise<{ supabase: Supabase; user: SessionUser } | null> {
  const supabase = await createClient()
  const user = await sessionUser(supabase)
  return user ? { supabase, user } : null
}

export async function loadPack(supabase: Supabase, userId: string, id: string): Promise<PackRow | null> {
  if (!isUuid(id)) return null
  const { data, error } = await supabase.from("apply_packs").select(PACK_COLUMNS).eq("id", id).eq("user_id", userId).maybeSingle()
  if (error) throw error
  return (data as PackRow | null) ?? null
}

export async function readBody(req: Request): Promise<Record<string, unknown>> {
  try {
    const b = await req.json()
    return b && typeof b === "object" && !Array.isArray(b) ? (b as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

/** The pack as the page needs it: never the owner column or the hash. */
export function publicPack(p: PackRow) {
  const { user_id: _u, url_hash: _h, ...rest } = p
  void _u; void _h
  return rest
}
