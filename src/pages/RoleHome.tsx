import { useI18n, type StringKey } from "../lib/i18n";
import type { UserProfile } from "../types/user";

const roleLabel: Record<UserProfile["role"], StringKey> = {
  lab_tech: "roleLabTech",
  regional_staff: "roleRegional",
  national_admin: "roleAdmin",
};

// Placeholder home per role. Slice 3 replaces lab_tech with the stock grid,
// slices 4-6 fill regional staff, slice 8 the national map.
export function RoleHome({ profile }: { profile: UserProfile }) {
  const { t } = useI18n();
  return (
    <div className="space-y-2">
      <p className="text-sm text-slate-500">{t(roleLabel[profile.role])}</p>
      <h1 className="text-2xl font-semibold">{profile.name}</h1>
      {profile.siteId && <p className="text-slate-700">Site: {profile.siteId}</p>}
      <p className="mt-6 rounded border border-dashed p-6 text-center text-slate-500">{t("comingSoon")}</p>
    </div>
  );
}
