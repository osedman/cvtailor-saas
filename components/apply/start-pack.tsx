"use client"

/**
 * Frame 48, screens 1 and 2: start a pack, then watch it build.
 * Figma file AWRRbEOX6rLsltutFDL3zs, node 766:2, approved 18 Dec 2026.
 */
import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { BuildSteps } from "@/components/apply/build-steps"
import { usePackBuilder } from "@/components/apply/use-pack-builder"
import { formatDayShort } from "@/lib/format-date"

interface RecentPack { id: string; status: string; created_at: string; applied_at: string | null; title: string; company: string }
interface BaseCv { cv: string; from: { job_title: string; company_name: string } | null }

const looksLikeLink = (s: string) => !/\s/.test(s.trim()) && /^(https?:\/\/)?[^\s/]+\.[a-z]{2,}(\/|$|\?)/i.test(s.trim())

export function StartPack() {
  const router = useRouter()
  const builder = usePackBuilder()
  const [value, setValue] = useState("")
  const [keptLink, setKeptLink] = useState("")
  const [notice, setNotice] = useState<{ title: string; body: string } | null>(null)
  const [error, setError] = useState("")
  const [recent, setRecent] = useState<RecentPack[] | null>(null)
  const [base, setBase] = useState<BaseCv | null>(null)
  const [changingCv, setChangingCv] = useState(false)
  const [cvDraft, setCvDraft] = useState("")

  useEffect(() => {
    let live = true
    fetch("/api/apply-pack").then((r) => (r.ok ? r.json() : null)).then((d) => { if (live) setRecent(d?.packs ?? []) }).catch(() => { if (live) setRecent([]) })
    fetch("/api/apply-pack/base-cv").then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (!live) return
      const b: BaseCv = { cv: typeof d?.cv === "string" ? d.cv : "", from: d?.from ?? null }
      setBase(b)
      setCvDraft(b.cv)
      if (!b.cv) setChangingCv(true)
    }).catch(() => { if (live) { setBase({ cv: "", from: null }); setChangingCv(true) } })
    return () => { live = false }
  }, [])

  const cv = (changingCv ? cvDraft : base?.cv ?? "").trim()
  const pasteMode = !!notice

  const submit = useCallback(async () => {
    const v = value.trim()
    setError("")
    if (!v) { setError("Paste a job link, or the job description."); return }
    if (cv.length < 100) { setChangingCv(true); setError("Add your CV first. Paste it into the box below."); return }
    const isLink = looksLikeLink(v)
    const outcome = await builder.build(isLink ? { url: v, cv } : { url: keptLink || undefined, text: v, cv })
    if (outcome.ok) { router.push(`/apply/${outcome.pack.id}`); return }
    if (outcome.kind === "paste") {
      // The link stays with the pack so "Open application" still works.
      setKeptLink(isLink ? v : keptLink)
      setValue("")
      const blocked = /terms/i.test(outcome.message)
      setNotice({ title: blocked ? "This site's pages can't be read" : "We couldn't read that page", body: outcome.message })
      return
    }
    if (outcome.kind === "signed_out") { router.push("/login?next=%2Fapply"); return }
    setError(outcome.message)
  }, [value, cv, keptLink, builder, router])

  if (builder.building) {
    const job = builder.pack?.job
    return (
      <div className="mx-auto max-w-xl">
          <BuildSteps
            steps={builder.steps}
            jobLine={job ? [job.title, job.company].filter(Boolean).join(" · ") : ""}
            questionCount={builder.pack ? (builder.pack.questions ?? []).length : null}
          />
      </div>
    )
  }

  return (
        <section className="ns-panel">
          <h1 className="t-title text-2xl">{pasteMode ? "Paste the job description" : "Paste a job link"}</h1>
          <p className="t-body mt-3 max-w-[58ch]" style={{ color: "var(--ns-ink-70)" }}>
            {pasteMode
              ? "Paste the whole advert. We tailor your CV, draft your answers and add it to your tracker."
              : "Or paste the whole job description. We tailor your CV, draft your answers and add it to your tracker."}
          </p>

          <form
            className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-start"
            onSubmit={(e) => { e.preventDefault(); void submit() }}
          >
            <label htmlFor="apply-job" className="sr-only">Job link or job description</label>
            {pasteMode || value.includes("\n") || value.length > 200 ? (
              <textarea
                id="apply-job" name="job" className="ns-input min-h-[168px]" rows={7} value={value} autoFocus
                onChange={(e) => setValue(e.target.value)}
                placeholder="Paste the job description…"
                aria-invalid={!!error} aria-describedby={error ? "apply-error" : undefined}
              />
            ) : (
              <input
                id="apply-job" name="job" className="ns-input" type="text" inputMode="url" autoComplete="off" spellCheck={false}
                value={value} onChange={(e) => setValue(e.target.value)}
                placeholder="https://boards.greenhouse.io/company/jobs/1234…"
                aria-invalid={!!error} aria-describedby={error ? "apply-error" : undefined}
              />
            )}
            <button type="submit" className="ns-btn ns-btn-primary flex-none">Build my pack</button>
          </form>

          {error && <p id="apply-error" role="alert" className="t-small mt-2.5" style={{ color: "var(--ns-coral-deep)" }}>{error}</p>}

          {notice && (
            <div className="ns-quiet-box mt-4" role="status">
              <p className="text-[13px] font-semibold">{notice.title}</p>
              <p className="t-small mt-1">{notice.body}</p>
            </div>
          )}

          <div className="mt-4">
            {!changingCv && base?.cv ? (
              <p className="t-small">
                Using the CV you last tailored{base.from?.job_title ? ` (for ${[base.from.job_title, base.from.company_name].filter(Boolean).join(" · ")})` : ""}.{" "}
                <button type="button" className="ns-link" onClick={() => setChangingCv(true)}>Change</button>
              </p>
            ) : base ? (
              <div>
                <label htmlFor="apply-cv" className="text-[13px] font-semibold">Your CV</label>
                <textarea
                  id="apply-cv" name="cv" className="ns-input mt-1.5 min-h-[168px]" rows={7} value={cvDraft}
                  onChange={(e) => setCvDraft(e.target.value)} placeholder="Paste your CV as text…"
                />
                {base.cv && (
                  <button type="button" className="ns-link mt-1.5" onClick={() => { setCvDraft(base.cv); setChangingCv(false) }}>
                    Use the CV I last tailored
                  </button>
                )}
              </div>
            ) : null}
          </div>

          {recent && recent.length > 0 && (
            <div className="mt-7">
              <h2 className="t-small">Recent</h2>
              <ul className="mt-2">
                {recent.slice(0, 6).map((p) => (
                  <li key={p.id} style={{ borderTop: "1px solid var(--ns-border)" }}>
                    <Link href={`/apply/${p.id}`} className="flex min-h-[48px] items-center justify-between gap-3 py-2.5 hover:underline">
                      <span className="t-body min-w-0 truncate">{[p.title, p.company].filter(Boolean).join(" · ") || "Untitled role"}</span>
                      {p.status === "applied"
                        ? <span className="ns-pill">Applied {formatDayShort(p.applied_at ?? p.created_at)}</span>
                        : p.status === "ready"
                          ? <span className="ns-pill ns-pill-coral">Ready to apply</span>
                          : <span className="ns-pill">Not finished</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
  )
}
