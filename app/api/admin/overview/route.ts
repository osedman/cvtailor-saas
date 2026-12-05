import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/admin-access"
import { roleAllows } from "@/lib/admin-roles"
import { loadIntegrations } from "@/lib/admin-integrations-server"
import { summarise } from "@/lib/admin-integrations"
import { loadAgencyOverview } from "@/lib/admin-overview-server"
import { errorMessage } from "@/lib/error-message"
import { withTiming } from "@/lib/server-timing"

export const maxDuration = 30

/**
 * The admin Overview: the parts the consumer numbers (/api/admin/stats and
 * /insights) do not already hold.
 *
 *   integrations — how many are working, failing, off or not set up, and the
 *                  names of the failing ones. Every admin sees this.
 *   agencies     — the pipeline this week against last, one row per agency,
 *                  and where agencies are stuck. Support and up only (the same
 *                  level as the Agencies screen); null for a viewer.
 *
 * COUNTS ONLY. The agency queries select ids and dates. No candidate name,
 * CV, job description or client detail is read to build this.
 */
async function GET_handler() {
  try {
    const gate = await requireAdmin("viewer")
    if (!gate.ok) return gate.response

    const [integrations, agencies] = await Promise.all([
      loadIntegrations({ withSettings: false }),
      roleAllows(gate.admin.role, "support") ? loadAgencyOverview() : Promise.resolve(null),
    ])
    return NextResponse.json({
      integrations: summarise(integrations),
      agencies,
      generatedAt: new Date().toISOString(),
    })
  } catch (err) {
    console.error("[admin/overview GET]", errorMessage(err))
    return NextResponse.json({ error: errorMessage(err) }, { status: 500 })
  }
}

export const GET = withTiming("/api/admin/overview", "GET", GET_handler)
