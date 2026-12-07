/**
 * Least-privilege access (spec §5). The same rules are enforced again on the
 * server by firestore.rules; this file only decides what the UI offers.
 */
import type { AppUser, Facility, Region, Role } from "./types";

export const ROLE_LABELS: Record<Role, string> = {
  facility_user: "Facility user",
  regional_reporter: "Regional reporting user",
  coordinator: "Authorised coordinator",
  administrator: "Administrator",
  auditor: "Auditor (read only)",
};

export const ROLE_HELP: Record<Role, string> = {
  facility_user: "Reports inventory and submits requests for one facility.",
  regional_reporter: "Enters offline templates for facilities in their regions.",
  coordinator: "Reviews requests and records approved allocations.",
  administrator: "Manages facilities, users, roles and configuration.",
  auditor: "Inspects records and audit history. Cannot change anything.",
};

/** Which roles may open each module. TASK T1.1: cover these functions in access.test.ts. */
const ROUTE_ROLES: Record<string, Role[]> = {
  dashboard: ["facility_user", "regional_reporter", "coordinator", "administrator", "auditor"],
  inventory: ["facility_user", "regional_reporter", "coordinator", "administrator", "auditor"],
  offline: ["regional_reporter", "coordinator", "administrator"],
  requests: ["facility_user", "regional_reporter", "coordinator", "administrator", "auditor"],
  allocations: ["facility_user", "coordinator", "administrator", "auditor"],
  ussd: ["facility_user", "coordinator", "administrator"],
  audit: ["administrator", "auditor"],
  admin: ["administrator"],
};

export function canOpen(routeId: string, user: AppUser): boolean {
  if (!user.active || !user.role) return false;
  return ROUTE_ROLES[routeId]?.includes(user.role) ?? false;
}

/** National scope: administrators, and coordinators or auditors with no region set. */
export function isNational(user: AppUser): boolean {
  if (user.role === "administrator") return true;
  return (user.role === "coordinator" || user.role === "auditor") && user.regions.length === 0;
}

export function inRegionScope(user: AppUser, region: Region): boolean {
  return isNational(user) || user.regions.includes(region);
}

/** Can this user see records belonging to the facility? */
export function canViewFacility(user: AppUser, facility: Facility): boolean {
  if (user.role === "facility_user") return user.facilityId === facility.id;
  return inRegionScope(user, facility.region);
}

/** Can this regional user enter offline reports on the facility's behalf? */
export function canEnterForFacility(user: AppUser, facility: Facility): boolean {
  if (user.role === "administrator") return true;
  return (
    user.role === "regional_reporter" &&
    facility.connectivity === "offline_template" &&
    user.regions.includes(facility.region)
  );
}

export function scopeLabel(user: AppUser, facilities: Map<string, Facility>): string {
  if (!user.role) return "No role yet";
  if (user.role === "facility_user") {
    return user.facilityId ? facilities.get(user.facilityId)?.name ?? "Unknown facility" : "No facility set";
  }
  if (isNational(user)) return "National";
  return user.regions.length ? user.regions.join(", ") : "No region set";
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? [parts[0]![0], parts[parts.length - 1]![0]] : [parts[0]?.[0], parts[0]?.[1]];
  return letters.filter(Boolean).join("").toUpperCase() || "?";
}
