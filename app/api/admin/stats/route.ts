import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin-access'
import { loadProductHealth } from '@/lib/admin-stats-server'
import { errorMessage } from '@/lib/error-message'
import { withTiming } from "@/lib/server-timing"

export const maxDuration = 30

async function GET_handler() {
  try {
    const gate = await requireAdmin('viewer')
    if (!gate.ok) return gate.response

    const health = await loadProductHealth()

    return NextResponse.json({
      health,
      generatedAt: new Date().toISOString(),
      env: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? 'unknown',
    })
  } catch (err) {
    const msg = errorMessage(err)
    console.error('[admin/stats] error:', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

// Server-Timing + the [slow] log (lib/server-timing.ts, 30 Sep 2026).
export const GET = withTiming("/api/admin/stats", "GET", GET_handler)
