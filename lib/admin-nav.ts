/**
 * Which sections the admin nav offers — the pure rule, safe to import from
 * client components.
 *
 * The admin home (/admin, Product health) shows NO section tabs: it is the
 * simple page, and the full admin is something you choose to enter with its
 * "Go deeper: full admin" link. Every page inside the full admin shows the
 * tabs the person's role allows. Reported by Ose 27 Dec 2026: the home page
 * was showing all nine tabs because the nav never looked at where it was.
 *
 * This decides what is offered, not what is allowed: every route checks
 * access again (lib/admin-access.ts).
 */
import { roleAllows, type AdminRole } from "./admin-roles"

export interface AdminTab {
  href: string
  label: string
  short: string
  needs: AdminRole
}

export const ADMIN_HOME_PATH = "/admin"

export const ADMIN_TABS: AdminTab[] = [
  { href: "/admin", label: "Product health", short: "Health", needs: "viewer" },
  { href: "/admin/overview", label: "Overview", short: "Overview", needs: "viewer" },
  { href: "/admin/insights", label: "Insights & ops", short: "Insights", needs: "viewer" },
  { href: "/admin/courses", label: "Courses", short: "Courses", needs: "admin" },
  { href: "/admin/users", label: "Users", short: "Users", needs: "support" },
  { href: "/admin/agencies", label: "Agencies", short: "Agencies", needs: "support" },
  { href: "/admin/admins", label: "Admins", short: "Admins", needs: "admin" },
  { href: "/admin/activity", label: "Activity", short: "Activity", needs: "support" },
  { href: "/admin/config", label: "Configuration", short: "Config", needs: "support" },
]

/** True on the admin home itself, with or without a trailing slash. */
export function isAdminHome(pathname: string | null | undefined): boolean {
  const path = (pathname ?? ADMIN_HOME_PATH).replace(/\/+$/, "") || "/"
  return path === ADMIN_HOME_PATH
}

/** The tabs to show for this role on this page. */
export function adminTabsFor(role: AdminRole | null | undefined, pathname: string | null | undefined): AdminTab[] {
  if (isAdminHome(pathname)) return []
  return ADMIN_TABS.filter((t) => roleAllows(role, t.needs))
}
