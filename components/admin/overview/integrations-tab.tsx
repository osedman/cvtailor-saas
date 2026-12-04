"use client"

/**
 * Overview · Integrations tab: every outside service Tailr depends on,
 * whether it is working, and the settings an admin may change for it.
 *
 * A status comes from the last real use (lib/admin-integrations.ts), never
 * from a key being present. API keys are not shown or edited here: they stay
 * in Vercel. Changing a setting or an off switch needs admin, two-step
 * verification and a reason, and is recorded in Activity.
 */
import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { TWO_STEP_PATH, adminErrorMessage, useAdmin } from "@/components/admin/admin-shell"
import { ReasonPrompt } from "@/components/admin/reason-prompt"
import { MIN_REASON_LENGTH, roleAllows } from "@/lib/admin-roles"
import type { ConfigKey, KillKey } from "@/lib/admin-config"
import {
  GROUPS, STATE_LABELS, ago, evidenceLine,
  type IntegrationKey, type IntegrationRow, type IntegrationState, type IntegrationSummary,
} from "@/lib/admin-integrations"
import { PartError, SectionHead } from "./shared"

const CHIP: Record<IntegrationState, string> = {
  working: "ns-admin-chip-quiet",
  failing: "ns-admin-chip-solid",
  off: "ns-admin-chip-warn",
  not_set_up: "",
  no_record: "",
}

const FROM: Record<"admin" | "environment" | "default", string> = {
  admin: "Set here by an admin.",
  environment: "From this environment's settings.",
  default: "The built-in default.",
}

type Pending =
  | { type: "config"; key: ConfigKey; body: Record<string, unknown>; label: string }
  | { type: "switch"; key: KillKey; off: boolean; label: string }

function Summary({ summary }: { summary: IntegrationSummary }) {
  const cells: Array<[number, string, boolean]> = [
    [summary.working, "working", false],
    [summary.failing, "failing", summary.failing > 0],
    [summary.off, "switched off", false],
    [summary.notSetUp, "not set up", false],
    [summary.noRecord, "no record yet", false],
  ]
  return (
    <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
      {cells.map(([n, label, warn]) => (
        <div key={label} className="ns-admin-card px-3.5 py-3">
          <dd className={`text-[22px] font-bold leading-tight tabular-nums ${warn ? "text-[#b3341b]" : "text-[#1e1813]"}`}>{n}</dd>
          <dt className="text-[11.5px] font-medium text-[#5c534c]">{label}</dt>
        </div>
      ))}
    </dl>
  )
}

export function IntegrationsTab({ summary, onChanged }: { summary: IntegrationSummary | null; onChanged: () => void }) {
  const { me } = useAdmin()
  const canSee = roleAllows(me.role, "support")
  const isAdmin = roleAllows(me.role, "admin")
  const canWrite = isAdmin && me.canWrite

  const [rows, setRows] = useState<IntegrationRow[] | null>(null)
  const [liveSummary, setLiveSummary] = useState<IntegrationSummary | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [open, setOpen] = useState<IntegrationKey | null>(null)
  const [testing, setTesting] = useState<IntegrationKey | null>(null)
  const [pending, setPending] = useState<Pending | null>(null)
  const [reason, setReason] = useState("")
  const [pendingError, setPendingError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Draft field values, seeded from the server each time it loads.
  const [draft, setDraft] = useState({ queries: "", channels: "", region: "", maxRecords: "" })

  const load = useCallback(async () => {
    if (!canSee) return
    setLoadError(null)
    try {
      const res = await fetch("/api/admin/integrations", { cache: "no-store" })
      if (!res.ok) throw new Error(await adminErrorMessage(res, "Could not load the integrations."))
      const data = (await res.json()) as { integrations: IntegrationRow[]; summary: IntegrationSummary }
      setRows(data.integrations)
      setLiveSummary(data.summary)
      const yt = data.integrations.find((r) => r.key === "youtube")?.settings?.youtube
      const ml = data.integrations.find((r) => r.key === "microsoft_learn")?.settings?.microsoftLearn
      setDraft({
        queries: (yt?.queries ?? []).join("\n"),
        channels: (yt?.channelIds ?? []).join("\n"),
        region: yt?.region ?? "",
        maxRecords: ml ? String(ml.maxRecords) : "",
      })
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Could not load the integrations.")
    }
  }, [canSee])

  useEffect(() => { void load() }, [load])

  async function test(key: IntegrationKey) {
    setTesting(key)
    try {
      const res = await fetch("/api/admin/integrations", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "test", key }),
      })
      if (!res.ok) throw new Error(await adminErrorMessage(res, "The test could not be run."))
      const out = (await res.json()) as { ok: boolean; message: string }
      if (out.ok) toast.success(out.message)
      else toast.error(out.message)
      await load()
      onChanged()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The test could not be run.")
    } finally {
      setTesting(null)
    }
  }

  function ask(next: Pending) {
    setPending(next); setReason(""); setPendingError(null)
  }

  async function confirm() {
    if (!pending) return
    setPendingError(null)
    if (reason.trim().length < MIN_REASON_LENGTH) return setPendingError("Give a short reason for this change.")
    setBusy(true)
    try {
      const res = pending.type === "config"
        ? await fetch("/api/admin/integrations", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type: "config", key: pending.key, ...pending.body, reason }),
          })
        : await fetch("/api/admin/config", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type: "switch", key: pending.key, off: pending.off, reason }),
          })
      if (!res.ok) return setPendingError(await adminErrorMessage(res))
      toast.success(pending.type === "config" ? "Saved" : pending.off ? "Switched off" : "Switched back on")
      setPending(null); setReason("")
      await load()
      onChanged()
    } catch {
      setPendingError("Could not reach the server. Check your connection and try again.")
    } finally {
      setBusy(false)
    }
  }

  const shown = liveSummary ?? summary

  if (!canSee) {
    return (
      <div className="flex flex-col gap-3.5">
        <SectionHead title="Integrations" sub="Every outside service Tailr depends on, and whether it is working right now." />
        {shown && <Summary summary={shown} />}
        {shown && shown.failingLabels.length > 0 && (
          <p className="text-[12.5px] font-medium text-[#b3341b]">Failing: {shown.failingLabels.join(", ")}.</p>
        )}
        <p className="text-[12.5px] text-[#5c534c]">Your access shows the totals. Someone with support or admin access can open each integration.</p>
      </div>
    )
  }

  const writeNote = canWrite
    ? "Saving asks for a reason and is recorded in Activity. API keys stay in Vercel and are never shown here."
    : isAdmin
      ? null
      : "Only an admin can change these. API keys stay in Vercel and are never shown here."

  function panel(row: IntegrationRow) {
    const yt = row.settings?.youtube
    const ml = row.settings?.microsoftLearn
    const field = "ns-admin-input"
    return (
      <div className="mb-3 flex flex-col gap-3.5 rounded-[10px] bg-[#f9f6f0] p-3.5" id={`integration-${row.key}-panel`}>
        {row.state === "failing" && (
          <div>
            <p className="text-[11px] font-medium text-[#5c534c]">What went wrong</p>
            <p className="mt-1 text-[12.5px] leading-[1.5] text-[#1e1813]">{row.problem}</p>
          </div>
        )}
        {row.state === "not_set_up" && <p className="text-[12.5px] leading-[1.5] text-[#1e1813]">{row.setUp}</p>}
        {row.state !== "not_set_up" && (
          <p className="text-[12px] text-[#5c534c]">
            {row.lastOkAt ? `Last worked ${ago(row.lastOkAt)}.` : "Not seen working yet."}{" "}
            {row.lastFailAt ? `Last failed ${ago(row.lastFailAt)}.` : "No failure on record."}
          </p>
        )}

        {yt && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="yt-queries" className="ns-admin-label">Search terms, one per line</label>
                <textarea id="yt-queries" className={`${field} ns-admin-textarea`} rows={5} disabled={!canWrite || busy}
                  value={draft.queries} onChange={(e) => setDraft({ ...draft, queries: e.target.value })} />
                <p className="mt-1 text-[11px] text-[#5c534c]">What the sync searches for. Each term uses part of the daily quota, so fewer terms is the way to stay inside it. {FROM[yt.queriesFrom]}</p>
              </div>
              <div>
                <label htmlFor="yt-channels" className="ns-admin-label">Trusted channel IDs, one per line</label>
                <textarea id="yt-channels" className={`${field} ns-admin-textarea`} rows={5} disabled={!canWrite || busy} spellCheck={false}
                  value={draft.channels} onChange={(e) => setDraft({ ...draft, channels: e.target.value })} />
                <p className="mt-1 text-[11px] text-[#5c534c]">Courses from these channels skip the review queue. Everything else waits for review. {FROM[yt.channelsFrom]}</p>
              </div>
            </div>
            {canWrite && (
              <div className="flex flex-wrap gap-2">
                <button type="button" className="ns-admin-btn ns-admin-btn-primary" disabled={busy}
                  onClick={() => ask({ type: "config", key: "config.youtube", body: { queries: draft.queries, channelIds: draft.channels }, label: "Why are you changing the YouTube search?" })}>
                  Save search terms and channels
                </button>
                {(yt.queriesFrom === "admin" || yt.channelsFrom === "admin") && (
                  <button type="button" className="ns-admin-btn" disabled={busy}
                    onClick={() => ask({ type: "config", key: "config.youtube", body: { queries: "", channelIds: "" }, label: "Why are you putting the YouTube search back to the default?" })}>
                    Put back to the default
                  </button>
                )}
              </div>
            )}
            <div className="max-w-[260px]">
              <label htmlFor="yt-region" className="ns-admin-label">Country for search results</label>
              <div className="flex gap-2">
                <input id="yt-region" className={field} maxLength={2} autoComplete="off" disabled={!canWrite || busy}
                  value={draft.region} onChange={(e) => setDraft({ ...draft, region: e.target.value.toUpperCase() })} />
                {canWrite && (
                  <button type="button" className="ns-admin-btn" disabled={busy}
                    onClick={() => ask({ type: "config", key: "config.course_region", body: { region: draft.region }, label: "Why are you changing the country?" })}>
                    Save
                  </button>
                )}
              </div>
              <p className="mt-1 text-[11px] text-[#5c534c]">A two-letter code, for example GB. {FROM[yt.regionFrom]}</p>
            </div>
          </>
        )}

        {ml && (
          <div className="max-w-[320px]">
            <label htmlFor="ml-max" className="ns-admin-label">Most courses kept per sync</label>
            <div className="flex gap-2">
              <input id="ml-max" className={field} inputMode="numeric" autoComplete="off" disabled={!canWrite || busy}
                value={draft.maxRecords} onChange={(e) => setDraft({ ...draft, maxRecords: e.target.value })} />
              {canWrite && (
                <button type="button" className="ns-admin-btn" disabled={busy}
                  onClick={() => ask({ type: "config", key: "config.microsoft_learn", body: { maxRecords: draft.maxRecords }, label: "Why are you changing this limit?" })}>
                  Save
                </button>
              )}
            </div>
            <p className="mt-1 text-[11px] text-[#5c534c]">The full Microsoft Learn list is about 4,400 courses. {FROM[ml.from]}</p>
          </div>
        )}

        {row.killKey && row.state !== "not_set_up" && canWrite && (
          <div>
            <button type="button" className={`ns-admin-btn ${row.state === "off" ? "" : "ns-admin-btn-danger"}`} disabled={busy}
              onClick={() => ask({
                type: "switch", key: row.killKey!, off: row.state !== "off",
                label: row.state === "off" ? `Why are you switching ${row.label} back on?` : `Why are you switching ${row.label} off?`,
              })}>
              {row.state === "off" ? "Switch back on" : "Switch off"}
            </button>
            {row.state === "off" && !row.offBy && (
              <p className="mt-1 text-[11px] text-[#5c534c]">If it stays off after this, the switch for all course sync is set. That one is on the Configuration screen.</p>
            )}
          </div>
        )}

        {pending && (
          <ReasonPrompt id={`reason-${row.key}`} label={pending.label}
            confirmLabel={pending.type === "switch" ? (pending.off ? "Switch off" : "Switch back on") : "Save"}
            danger={pending.type === "switch" && pending.off}
            value={reason} error={pendingError} busy={busy}
            onChange={setReason} onConfirm={() => void confirm()} onCancel={() => setPending(null)} />
        )}

        {(row.settings || row.killKey) && row.state !== "not_set_up" && (
          isAdmin && !me.canWrite
            ? <p className="text-[11.5px] text-[#5c534c]">To change these, <Link href={`${TWO_STEP_PATH}?next=/admin%3Ftab%3Dintegrations`} className="font-semibold text-[#b3341b] hover:underline">turn on two-step verification</Link>. API keys stay in Vercel and are never shown here.</p>
            : writeNote && <p className="text-[11.5px] text-[#5c534c]">{writeNote}</p>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3.5">
      <SectionHead title="Integrations"
        sub="Every outside service Tailr depends on, and whether it is working right now. A status comes from the last real use, not from whether a key is present." />
      {loadError && <PartError what={loadError} onRetry={() => void load()} />}
      {shown && <Summary summary={shown} />}
      {!rows && !loadError && (
        <div className="flex items-center gap-2 py-6 text-[12.5px] text-[#5c534c]" role="status">
          <Loader2 className="h-4 w-4 animate-spin text-[#dc4f33]" aria-hidden /> Checking each integration…
        </div>
      )}
      {rows && GROUPS.map((g) => {
        const inGroup = rows.filter((r) => r.group === g.id)
        return (
          <section key={g.id} aria-labelledby={`group-${g.id}`} className="flex flex-col gap-2">
            <div className="pt-2">
              <h3 id={`group-${g.id}`} className="text-[13.5px] font-bold text-[#1e1813]">{g.title}</h3>
              <p className="text-[11.5px] text-[#5c534c]">{g.note}</p>
            </div>
            <ul className="ns-admin-card px-4">
              {inGroup.map((row, i) => {
                const isOpen = open === row.key
                return (
                  <li key={row.key} className={i > 0 ? "border-t border-[#eee6da]" : ""}>
                    <div className="flex flex-col gap-2.5 py-3 sm:flex-row sm:items-center sm:gap-3.5">
                      <div className="sm:w-[104px] sm:shrink-0">
                        <span className={`ns-admin-chip ${CHIP[row.state]}`}>{STATE_LABELS[row.state]}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13.5px] font-semibold text-[#1e1813]">{row.label}</p>
                        <p className="text-[11.5px] text-[#5c534c]">{row.usedFor}</p>
                      </div>
                      <p className={`text-[11.5px] font-medium sm:max-w-[230px] sm:text-right ${row.state === "failing" ? "text-[#b3341b]" : "text-[#5c534c]"}`}>
                        {evidenceLine(row)}
                      </p>
                      <div className="flex shrink-0 items-center gap-3.5">
                        {row.testable && (
                          <button type="button" className="ns-admin-btn" disabled={testing !== null} onClick={() => void test(row.key)}
                            aria-label={`Test ${row.label} now`}>
                            {testing === row.key ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
                            Test now
                          </button>
                        )}
                        <button type="button" className="ns-admin-link !text-[#1e1813]/75" aria-expanded={isOpen} aria-controls={`integration-${row.key}-panel`}
                          onClick={() => { setOpen(isOpen ? null : row.key); setPending(null) }}>
                          {isOpen ? "Hide" : row.state === "not_set_up" ? "How to set up" : row.settings || row.killKey ? "Settings" : "Details"}
                        </button>
                      </div>
                    </div>
                    {isOpen && panel(row)}
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
