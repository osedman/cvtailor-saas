/**
 * The admin home shows no section tabs; the full admin does (27 Dec 2026).
 */
import { describe, it, expect } from "vitest"
import { readFileSync } from "fs"
import { join } from "path"
import { ADMIN_TABS, adminTabsFor, isAdminHome } from "@/lib/admin-nav"

const read = (p: string) => readFileSync(join(__dirname, "../..", p), "utf-8")

describe("admin nav", () => {
  it("the admin home offers no section tabs, whatever the role", () => {
    for (const role of ["viewer", "support", "admin"] as const) {
      expect(adminTabsFor(role, "/admin")).toEqual([])
      expect(adminTabsFor(role, "/admin/")).toEqual([])
    }
  })

  it("inside the full admin an admin sees every tab", () => {
    expect(adminTabsFor("admin", "/admin/overview")).toEqual(ADMIN_TABS)
    expect(adminTabsFor("admin", "/admin/users/abc")).toHaveLength(9)
  })

  it("inside the full admin the tabs still follow the role", () => {
    expect(adminTabsFor("viewer", "/admin/overview").map((t) => t.href))
      .toEqual(["/admin", "/admin/overview", "/admin/insights"])
    const support = adminTabsFor("support", "/admin/overview").map((t) => t.href)
    expect(support).toContain("/admin/users")
    expect(support).not.toContain("/admin/admins")
    expect(support).not.toContain("/admin/courses")
    expect(adminTabsFor(null, "/admin/overview")).toEqual([])
  })

  it("only /admin itself is the home", () => {
    expect(isAdminHome("/admin")).toBe(true)
    expect(isAdminHome("/admin/")).toBe(true)
    expect(isAdminHome(null)).toBe(true)
    expect(isAdminHome("/admin/overview")).toBe(false)
    expect(isAdminHome("/administrator")).toBe(false)
  })

  it("the shell takes its tabs from this rule and the home keeps its way in", () => {
    const shell = read("components/admin/admin-shell.tsx")
    expect(shell).toContain("adminTabsFor(me.role, pathname)")
    expect(shell).not.toContain("const TABS")
    const home = read("app/admin/page.tsx")
    expect(home).toContain('href="/admin/overview"')
    expect(home).toContain("Go deeper: full admin")
  })
})
