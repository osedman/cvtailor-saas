import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/server"
import { requireAdmin } from "@/lib/admin-access"
import { validReason } from "@/lib/admin-agencies"
import { isConfigKey, parseConfigValue } from "@/lib/admin-config"
import { forgetSettings } from "@/lib/admin-settings"
import { isIntegrationKey, summarise } from "@/lib/admin-integrations"
import { loadIntegrations, testIntegration } from "@/lib/admin-integrations-server"
import { errorMessage } from "@/lib/error-message"
import { withTiming } from "@/lib/server-timing"

export const maxDuration = 30

/**
 * Integrations, for the admin Overview.
 *
 * GET  — every outside service with its status, the evidence for it, and its
 *        editable settings. Support and up.
 * POST — { type: "test", key }: one real, read-only request to the service.
 *        Support and up. Changes nothing but the "last worked" record.
 *      — { type: "config", key, ...values, reason }: change a non-secret
 *        setting. Admin, two-step, reason. Written through
 *        admin_set_setting(), which logs it in the same transaction.
 *
 * Off switches are changed through /api/admin/config, as before.
 * This route never returns an API key, or any environment variable's value.
 */
async function GET_handler() {
  try {
    const gate = await requireAdmin("support")
    if (!gate.ok) return gate.response
    const integrations = await loadIntegrations({ withSettings: true })
    return NextResponse.json({ integrations, summary: summarise(integrations), generatedAt: new Date().toISOString() })
  } catch (err) {
    console.error("[admin/integrations GET]", errorMessage(err))
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 })
  }
}

async function POST_handler(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null

    if (body?.type === "test") {
      const gate = await requireAdmin("support")
      if (!gate.ok) return gate.response
      if (!isIntegrationKey(body.key)) return NextResponse.json({ error: "Invalid request." }, { status: 400 })
      return NextResponse.json(await testIntegration(body.key))
    }

    const gate = await requireAdmin("admin", { twoStep: true })
    if (!gate.ok) return gate.response
    if (body?.type !== "config" || !isConfigKey(body.key)) return NextResponse.json({ error: "Invalid request." }, { status: 400 })
    if (!validReason(body.reason)) return NextResponse.json({ error: "Give a short reason for this change." }, { status: 400 })
    const parsed = parseConfigValue(body.key, body)
    if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })

    const admin = createAdminClient()
    const { error } = await admin.rpc("admin_set_setting", {
      p_actor: gate.admin.userId, p_key: body.key, p_value: parsed.value, p_reason: body.reason.trim(),
    })
    if (error) {
      if (error.message?.includes("no_change")) return NextResponse.json({ error: "Nothing changed: it is already set that way." }, { status: 409 })
      if (error.message?.includes("reason_required")) return NextResponse.json({ error: "Give a short reason for this change." }, { status: 400 })
      throw error
    }

    // Verify the effect: read the row back, past the cache.
    forgetSettings()
    const { data: row, error: readErr } = await admin.from("admin_settings").select("value").eq("key", body.key).maybeSingle()
    if (readErr) throw readErr
    if (JSON.stringify(row?.value ?? null) !== JSON.stringify(parsed.value)) throw new Error("The change did not take effect.")
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error("[admin/integrations POST]", errorMessage(err))
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 })
  }
}

export const GET = withTiming("/api/admin/integrations", "GET", GET_handler)
export const POST = withTiming("/api/admin/integrations", "POST", POST_handler)
