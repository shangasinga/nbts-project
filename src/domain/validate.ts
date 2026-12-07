import { REGIONS, type AppUser, type FacilityInput, type Role } from "./types";

export type Errors = Record<string, string>;

export function validateFacility(f: FacilityInput): Errors {
  const e: Errors = {};
  const name = f.name.trim();
  if (name.length < 3) e.name = "Enter the facility's full name.";
  if (name.length > 120) e.name = "Keep the name under 120 characters.";
  if (!REGIONS.includes(f.region)) e.region = "Choose a region.";
  if (!f.department.trim()) e.department = "Enter the department.";
  if (!f.healthDistrict.trim()) e.healthDistrict = "Enter the health district.";
  if (f.connectivity === "offline_template" && !f.reportingViaFacilityId) {
    e.reportingViaFacilityId = "Offline facilities need a regional hospital that enters their reports.";
  }
  if (!Number.isInteger(f.reportingIntervalDays) || f.reportingIntervalDays < 1 || f.reportingIntervalDays > 90) {
    e.reportingIntervalDays = "Use a whole number of days between 1 and 90.";
  }
  return e;
}

export type UserScopeInput = Pick<AppUser, "role" | "facilityId" | "regions" | "active">;

export function validateUserScope(u: UserScopeInput): Errors {
  const e: Errors = {};
  if (u.active && !u.role) e.role = "Choose a role before activating the account.";
  const role: Role | null = u.role;
  if (role === "facility_user" && !u.facilityId) e.facilityId = "Facility users need a facility.";
  if (role === "regional_reporter" && u.regions.length === 0) e.regions = "Choose at least one region.";
  return e;
}

export function hasErrors(e: Errors): boolean {
  return Object.keys(e).length > 0;
}
