"use client"

/**
 * Overview · Agencies tab: the pipeline this week, one row per agency, and
 * where agencies are stuck. Counts only: no candidate, CV or role content.
 */
import Link from "next/link"
import { ago } from "@/lib/admin-integrations"
import type { AgencyOverview } from "@/lib/admin-overview"
import { JourneySteps, SectionHead, StoryCallout } from "./shared"

export function AgenciesTab({ data, openStuck, onToggleStuck, onGo }: {
  data: AgencyOverview
  openStuck: string | null
  onToggleStuck: (key: string) => void
  onGo: (target: string) => void
}) {
  return (
    <div className="flex flex-col gap-3.5">
      <SectionHead title="The agency pipeline this week"
        sub="Five steps every role goes through, the last 7 days against the 7 before. Counts only: no candidate, CV or role content appears here." />
      <JourneySteps steps={data.steps} />
      <StoryCallout story={data.story} onGo={onGo} />

      <SectionHead title="Agencies" sub="One row per agency, the ones needing attention first. Open one to manage its team, client access and jobs." />
      {data.rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#eee6da] px-4 py-4 text-[12.5px] text-[#5c534c]">No agencies yet.</div>
      ) : (
        <div className="ns-admin-card overflow-x-auto px-4">
          <table className="w-full min-w-[620px] text-left">
            <thead>
              <tr className="text-[11px] font-medium text-[#5c534c]">
                <th scope="col" className="py-2.5 pr-3 font-medium">Agency</th>
                <th scope="col" className="w-[70px] py-2.5 pr-3 font-medium">Team</th>
                <th scope="col" className="w-[90px] py-2.5 pr-3 font-medium">Open roles</th>
                <th scope="col" className="w-[110px] py-2.5 pr-3 font-medium">Shortlists sent</th>
                <th scope="col" className="w-[120px] py-2.5 pr-3 font-medium">Last active</th>
                <th scope="col" className="w-[170px] py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.id} className="border-t border-[#eee6da] text-[13px] text-[#1e1813]">
                  <th scope="row" className="py-3 pr-3 text-left font-semibold">
                    <Link href={`/admin/agencies/${r.id}`} className="inline-block rounded py-1 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc4f33]">{r.name}</Link>
                  </th>
                  <td className="py-3 pr-3 tabular-nums">{r.team}</td>
                  <td className="py-3 pr-3 tabular-nums">{r.openRoles}</td>
                  <td className="py-3 pr-3 tabular-nums">{r.putForward}</td>
                  <td className="py-3 pr-3">{r.lastActive ? ago(r.lastActive) : "Never"}</td>
                  <td className="py-3">
                    <span className={`ns-admin-chip ${r.status === "jobs" || r.status === "quiet" ? "ns-admin-chip-warn" : "ns-admin-chip-quiet"}`}>{r.statusLabel}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <SectionHead title="Where agencies are stuck" sub="Largest group first." />
      <ul className="ns-admin-card px-4">
        {data.stuck.map((s, i) => {
          const open = openStuck === s.key
          return (
            <li key={s.key} id={`stuck-${s.key}`} className={i > 0 ? "border-t border-[#eee6da]" : ""}>
              <div className="flex items-center gap-3.5 py-3">
                <span className={`w-11 shrink-0 text-right text-[15px] font-bold tabular-nums ${i === 0 && s.count > 0 ? "text-[#b3341b]" : "text-[#1e1813]"}`}>{s.count}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-medium text-[#1e1813]">{s.label}</span>
                  <span className="block text-[11.5px] text-[#5c534c]">{s.meaning}</span>
                </span>
                {s.count > 0 && (
                  <button type="button" className="ns-admin-link shrink-0" aria-expanded={open} aria-controls={`stuck-${s.key}-list`}
                    onClick={() => onToggleStuck(s.key)}>
                    {open ? "Hide agencies" : "See agencies"}
                  </button>
                )}
              </div>
              {open && (
                <ul id={`stuck-${s.key}-list`} className="flex flex-wrap gap-2 pb-3.5 pl-[58px]">
                  {s.agencies.map((a) => (
                    <li key={a.id}>
                      <Link href={`/admin/agencies/${a.id}`} className="ns-admin-chip hover:border-[#1e1813]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dc4f33]">
                        {a.name}{s.key !== "quiet" ? ` · ${a.count}` : ""}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
