"use client"

/**
 * Admin Overview (4 Dec 2026). Replaces the "Product health" wall of charts
 * with a story an admin can act on:
 *
 *   Needs you      what to do today, across both products
 *   Consumer tab   the journey this week, where people are stuck, the charts
 *   Agencies tab   the pipeline this week, each agency, where they are stuck
 *   Integrations   whether every outside service is still connected, and
 *                  the settings an admin may change
 *   Ask            a question in plain words, answered from admin data
 *
 * Built to the Figma frames "Admin — Overview · Consumer tab" (25:130),
 * "· Agencies tab" (26:149), "· Integrations tab" (26:325) and "Admin — Ask
 * about an issue" (26:581), signed off by Ose on 4 Dec 2026.
 *
 * Each part loads on its own, so one failing read never blanks the page.
 */
import { Suspense, useCallback, useEffect, useMemo, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Loader2, RefreshCw } from "lucide-react"
import { adminErrorMessage, useAdmin } from "@/components/admin/admin-shell"
import { roleAllows } from "@/lib/admin-roles"
import type { AdminInsights } from "@/lib/admin-insights"
import type { IntegrationSummary } from "@/lib/admin-integrations"
import { buildNeedsYou, type AgencyOverview } from "@/lib/admin-overview"
import type { StatsPayload } from "@/components/admin/all-numbers"
import { NeedsYou } from "@/components/admin/overview/needs-you"
import { ConsumerTab } from "@/components/admin/overview/consumer-tab"
import { AgenciesTab } from "@/components/admin/overview/agencies-tab"
import { IntegrationsTab } from "@/components/admin/overview/integrations-tab"
import { AskPanel } from "@/components/admin/overview/ask-panel"
import { PartError } from "@/components/admin/overview/shared"

type Tab = "consumer" | "agencies" | "integrations"
const TABS: Array<{ id: Tab; label: string }> = [
  { id: "consumer", label: "Consumer" },
  { id: "agencies", label: "Agencies" },
  { id: "integrations", label: "Integrations" },
]
const isTab = (v: string | null): v is Tab => v === "consumer" || v === "agencies" || v === "integrations"

interface OverviewPayload { integrations: IntegrationSummary; agencies: AgencyOverview | null; generatedAt: string }
type Part<T> = { data: T | null; error: string | null; loading: boolean }
const empty = <T,>(): Part<T> => ({ data: null, error: null, loading: true })

async function read<T>(url: string, fallback: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" })
  if (!res.ok) throw new Error(await adminErrorMessage(res, fallback))
  return (await res.json()) as T
}

function Overview() {
  const { me } = useAdmin()
  const router = useRouter()
  const params = useSearchParams()
  const canAgencies = roleAllows(me.role, "support")
  const canAsk = roleAllows(me.role, "support")

  const [tab, setTab] = useState<Tab>(isTab(params.get("tab")) ? (params.get("tab") as Tab) : "consumer")
  const [stats, setStats] = useState<Part<StatsPayload>>(empty)
  const [insights, setInsights] = useState<Part<AdminInsights>>(empty)
  const [overview, setOverview] = useState<Part<OverviewPayload>>(empty)
  const [refreshing, setRefreshing] = useState(false)
  const [openStuck, setOpenStuck] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const [integrationsVersion, setIntegrationsVersion] = useState(0)

  const loadPart = useCallback(async <T,>(set: (p: Part<T>) => void, url: string, fallback: string, pick: (body: unknown) => T) => {
    try {
      set({ data: pick(await read<unknown>(url, fallback)), error: null, loading: false })
    } catch (e) {
      set({ data: null, error: e instanceof Error ? e.message : fallback, loading: false })
    }
  }, [])

  const loadStats = useCallback(() => loadPart<StatsPayload>(setStats, "/api/admin/stats", "Could not load the consumer numbers.", (b) => b as StatsPayload), [loadPart])
  const loadInsights = useCallback(() => loadPart<AdminInsights>(setInsights, "/api/admin/insights", "Could not load the review queue and limits.", (b) => (b as { insights: AdminInsights }).insights), [loadPart])
  const loadOverview = useCallback(() => loadPart<OverviewPayload>(setOverview, "/api/admin/overview", "Could not load agencies and integrations.", (b) => b as OverviewPayload), [loadPart])

  const loadAll = useCallback(async () => {
    await Promise.all([loadStats(), loadInsights(), loadOverview()])
  }, [loadStats, loadInsights, loadOverview])

  useEffect(() => { void loadAll() }, [loadAll])

  function selectTab(next: Tab) {
    setTab(next)
    setOpenStuck(null)
    router.replace(next === "consumer" ? "/admin/overview" : `/admin/overview?tab=${next}`, { scroll: false })
  }

  /** Where a button on this page leads: a tab, a stuck group, or another screen. */
  const go = useCallback((target: string) => {
    if (target.startsWith("tab:")) {
      const next = target.slice(4)
      if (isTab(next)) selectTab(next)
      document.getElementById("overview-tabs")?.scrollIntoView({ behavior: "smooth", block: "start" })
    } else if (target.startsWith("stuck:")) {
      const key = target.slice(6)
      setOpenStuck(key)
      requestAnimationFrame(() => document.getElementById(`stuck-${key}`)?.scrollIntoView({ behavior: "smooth", block: "center" }))
    } else {
      router.push(target)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router])

  const needsYou = useMemo(() => buildNeedsYou({
    integrations: overview.data?.integrations ?? null,
    insights: insights.data,
    agencies: overview.data?.agencies ?? null,
    can: { courses: roleAllows(me.role, "admin"), agencies: canAgencies },
  }), [overview.data, insights.data, me.role, canAgencies])

  const failing = overview.data?.integrations.failing ?? 0
  const updated = overview.data?.generatedAt ?? stats.data?.generatedAt ?? null

  return (
    <main className="mx-auto flex max-w-[1100px] flex-col gap-3.5 px-4 py-8 sm:px-10 sm:py-10">
      <div className="t-eyebrow" style={{ fontSize: 10.5 }}>ADMIN · OVERVIEW</div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h1 className="t-title text-[26px]">This week at Tailr<span style={{ color: "var(--ns-coral)" }}>.</span></h1>
        <div className="flex flex-wrap items-center gap-2.5">
          {updated && (
            <span className="text-[11.5px] text-[#5c534c]">
              Updated {new Date(updated).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
          {canAsk && (
            <button type="button" className="ns-admin-btn ns-admin-btn-primary" onClick={() => setAsking(true)}>Ask about an issue</button>
          )}
          <button type="button" className="ns-admin-btn" disabled={refreshing}
            onClick={async () => { setRefreshing(true); await loadAll(); setIntegrationsVersion((v) => v + 1); setRefreshing(false) }}>
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} aria-hidden />
            Refresh
          </button>
        </div>
      </div>
      <p className="max-w-[720px] text-[12.5px] leading-[1.5] text-[#5c534c]">
        What needs you today, how the journey is going, and where people get stuck. Start at the top and work down.
      </p>

      {overview.error && <PartError what={overview.error} onRetry={() => void loadOverview()} />}
      {insights.error && <PartError what={insights.error} onRetry={() => void loadInsights()} />}
      <NeedsYou items={needsYou} loading={overview.loading || insights.loading} onGo={go} />

      <div id="overview-tabs" className="ns-admin-subtabs mt-2 scroll-mt-4" role="tablist" aria-label="Overview sections">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-selected={tab === t.id} aria-controls={`panel-${t.id}`}
            className="ns-admin-subtab" onClick={() => selectTab(t.id)}>
            {t.label}
            {t.id === "integrations" && failing > 0 && <span className="ns-admin-count">{failing} failing</span>}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "consumer" && (
          stats.loading ? <Loading label="Loading the consumer numbers" />
            : stats.error || !stats.data ? <PartError what={stats.error ?? "Could not load the consumer numbers."} onRetry={() => void loadStats()} />
            : <ConsumerTab stats={stats.data} openStuck={openStuck} onGo={go}
                onToggleStuck={(k) => setOpenStuck((cur) => (cur === k ? null : k))} />
        )}
        {tab === "agencies" && (
          !canAgencies ? <p className="pt-3.5 text-[12.5px] text-[#5c534c]">Agency numbers need support or admin access.</p>
            : overview.loading ? <Loading label="Loading the agency numbers" />
            : !overview.data?.agencies ? <PartError what={overview.error ?? "Could not load the agency numbers."} onRetry={() => void loadOverview()} />
            : <AgenciesTab data={overview.data.agencies} openStuck={openStuck} onGo={go}
                onToggleStuck={(k) => setOpenStuck((cur) => (cur === k ? null : k))} />
        )}
        {tab === "integrations" && (
          <IntegrationsTab key={integrationsVersion} summary={overview.data?.integrations ?? null} onChanged={() => void loadOverview()} />
        )}
      </div>

      {asking && <AskPanel onClose={() => setAsking(false)} onGo={go} />}
    </main>
  )
}

function Loading({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 py-10 text-[12.5px] text-[#5c534c]" role="status">
      <Loader2 className="h-4 w-4 animate-spin text-[#dc4f33]" aria-hidden /> {label}…
    </div>
  )
}

export default function AdminPage() {
  return (
    <Suspense fallback={<Loading label="Loading" />}>
      <Overview />
    </Suspense>
  )
}
