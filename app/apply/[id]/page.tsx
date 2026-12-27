"use client"

/**
 * Apply Pack: one pack (frame 48, screen 3; screen 2 while it finishes).
 * Figma file AWRRbEOX6rLsltutFDL3zs, frame 48 (node 766:2), approved 18 Dec 2026.
 */
import { use, useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Loader2 } from "lucide-react"
import { Header } from "@/components/cv-tailor/header"
import { useAuth } from "@/components/auth/auth-provider"
import { BuildSteps } from "@/components/apply/build-steps"
import { PackView } from "@/components/apply/pack-view"
import { usePackBuilder } from "@/components/apply/use-pack-builder"
import type { ClientPack } from "@/lib/apply/run"

type Loaded = { pack: ClientPack; tailoredCv: string; letter: string }

export default function PackPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { user, loading: authLoading } = useAuth()
  const builder = usePackBuilder()
  const [state, setState] = useState<"loading" | "missing" | "error" | "ready">("loading")
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [buildError, setBuildError] = useState("")

  const load = useCallback(async () => {
    setState("loading")
    try {
      const res = await fetch(`/api/apply-pack/${id}`)
      if (res.status === 404) { setState("missing"); return }
      if (!res.ok) { setState("error"); return }
      const d = await res.json()
      setLoaded({ pack: d.pack as ClientPack, tailoredCv: typeof d.tailor?.result?.tailoredCV === "string" ? d.tailor.result.tailoredCV : "", letter: typeof d.tailor?.cover_letter === "string" ? d.tailor.cover_letter : "" })
      setState("ready")
    } catch {
      setState("error")
    }
  }, [id])

  useEffect(() => { if (user) void load() }, [user, load])

  const finish = async () => {
    if (!loaded) return
    setBuildError("")
    const base = await fetch("/api/apply-pack/base-cv").then((r) => (r.ok ? r.json() : null)).catch(() => null)
    const cv = typeof base?.cv === "string" ? base.cv : ""
    if (cv.length < 100) { setBuildError("We don't have a CV for you yet. Start a new pack and paste your CV there."); return }
    const p = loaded.pack
    const outcome = await builder.build(p.job_url && p.job.source !== "pasted" ? { url: p.job_url, cv } : { url: p.job_url ?? undefined, text: p.job.description, cv })
    if (outcome.ok) {
      if (outcome.pack.id !== id) { window.location.assign(`/apply/${outcome.pack.id}`); return }
      builder.reset()
      void load()
      return
    }
    setBuildError(outcome.message)
  }

  const shell = (children: React.ReactNode, wide = false) => (
    <div className="ns min-h-screen">
      <Header />
      <main className={`mx-auto px-5 py-8 sm:py-12 ${wide ? "max-w-[1240px]" : "max-w-xl"}`}>{children}</main>
    </div>
  )

  if (authLoading || (user && state === "loading")) {
    return shell(<div role="status" aria-live="polite" className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /><span className="t-small">Loading your pack…</span></div>)
  }
  if (!user) {
    return shell(<><h1 className="t-title text-2xl">Your Apply Pack</h1><p className="t-lede mt-3">Sign in to open this pack.</p><a className="ns-btn ns-btn-primary mt-6" href={`/login?next=${encodeURIComponent(`/apply/${id}`)}`}>Sign in</a></>)
  }
  if (state === "missing") {
    return shell(<><h1 className="t-title text-2xl">We couldn&rsquo;t find that pack</h1><p className="t-lede mt-3">It may belong to another account.</p><Link className="ns-btn ns-btn-primary mt-6" href="/apply">Start a pack</Link></>)
  }
  if (state === "error" || !loaded) {
    return shell(<><h1 className="t-title text-2xl">We couldn&rsquo;t load this pack</h1><p className="t-lede mt-3">Something went wrong on our side.</p><button type="button" className="ns-btn ns-btn-secondary mt-6" onClick={() => void load()}>Try again</button></>)
  }

  if (builder.building) {
    const job = (builder.pack ?? loaded.pack).job
    return shell(<BuildSteps steps={builder.steps} jobLine={[job.title, job.company].filter(Boolean).join(" · ")} questionCount={(builder.pack ?? loaded.pack).questions?.length ?? null} />)
  }

  const { pack, tailoredCv } = loaded
  if ((pack.status !== "ready" && pack.status !== "applied" && pack.status !== "archived") || !tailoredCv) {
    return shell(
      <section className="ns-panel">
        <h1 className="t-title text-xl">This pack didn&rsquo;t finish building</h1>
        <p className="t-body mt-2.5" style={{ color: "var(--ns-ink-70)" }}>
          {[pack.job.title, pack.job.company].filter(Boolean).join(" · ") || "The job was read"}. The CV and answers still need to be made.
        </p>
        {buildError && <p role="alert" className="t-small mt-3" style={{ color: "var(--ns-coral-deep)" }}>{buildError}</p>}
        <div className="mt-5 flex flex-wrap gap-2.5">
          <button type="button" className="ns-btn ns-btn-primary" onClick={() => void finish()}>Finish building</button>
          <Link className="ns-btn ns-btn-secondary" href="/apply">Start a new pack</Link>
        </div>
      </section>
    )
  }

  return shell(<PackView initial={pack} tailoredCv={tailoredCv} accountEmail={user.email ?? ""} initialLetter={loaded.letter} />, true)
}
