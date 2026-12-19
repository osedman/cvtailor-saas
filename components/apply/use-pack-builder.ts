"use client"

import { useCallback, useState } from "react"
import { buildPack, type BuildOutcome, type ClientPack } from "@/lib/apply/run"
import { WAITING, type StepStates } from "./build-steps"

/** Runs lib/apply/run.ts and keeps what the building screen shows. */
export function usePackBuilder() {
  const [building, setBuilding] = useState(false)
  const [steps, setSteps] = useState<StepStates>(WAITING)
  const [pack, setPack] = useState<ClientPack | null>(null)

  const build = useCallback(async (input: { url?: string; text?: string; cv: string }): Promise<BuildOutcome> => {
    setBuilding(true)
    setSteps(WAITING)
    setPack(null)
    const fetcher: typeof fetch = async (url, init) => {
      const res = await fetch(url, init)
      // Show the job line and question count as soon as the read is back.
      if (url === "/api/apply-pack" && res.ok) {
        res.clone().json().then((d) => { if (d?.pack) setPack(d.pack as ClientPack) }).catch(() => {})
      }
      return res
    }
    const outcome = await buildPack(input, {
      fetcher: (url, init) => fetcher(url, init),
      onStep: (step, state) => setSteps((s) => ({ ...s, [step]: state })),
    })
    if (!outcome.ok) setBuilding(false)
    return outcome
  }, [])

  return { building, steps, pack, build, reset: () => { setBuilding(false); setSteps(WAITING) } }
}
