"use client"

/**
 * Apply Pack: start a pack (frame 48, screens 1 and 2).
 *
 * Figma file AWRRbEOX6rLsltutFDL3zs, page "03 · Consumer job board", frame 48
 * (node 766:2), approved by Ose on 18 Dec 2026.
 *
 * Paste a job link; Tailr reads it (never a site whose terms forbid it),
 * tailors the CV, drafts the answers and adds a tracker card. The candidate
 * applies on the employer's site themselves. Tailr never submits.
 */
import { Loader2 } from "lucide-react"
import { Header } from "@/components/cv-tailor/header"
import { useAuth } from "@/components/auth/auth-provider"
import { StartPack } from "@/components/apply/start-pack"

export default function ApplyPage() {
  const { user, loading: authLoading } = useAuth()

  if (authLoading) {
    return (
      <div className="ns min-h-screen">
        <Header />
        <main className="mx-auto max-w-2xl px-5 py-16" role="status" aria-live="polite">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /><span className="sr-only">Loading…</span>
        </main>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="ns min-h-screen">
        <Header />
        <main className="mx-auto max-w-2xl px-5 py-16">
          <h1 className="t-title text-3xl">Paste a job link, get everything to apply</h1>
          <p className="t-lede mt-3">Sign in to build an Apply Pack.</p>
          <a className="ns-btn ns-btn-primary mt-6" href="/login?next=%2Fapply">Sign in</a>
        </main>
      </div>
    )
  }

  return (
    <div className="ns min-h-screen">
      <Header />
      <main className="mx-auto max-w-2xl px-5 py-10 sm:py-14">
        <StartPack />
      </main>
    </div>
  )
}
