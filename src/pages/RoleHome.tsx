import { useI18n, type StringKey } from "../lib/i18n";
import type { UserProfile } from "../types/user";
import { BloodGroupGrid } from "../components/BloodGroupGrid";

const roleLabel: Record<UserProfile["role"], StringKey> = {
  lab_tech: "roleLabTech",
  regional_staff: "roleRegional",
  national_admin: "roleAdmin",
};

// Home per role. Slice 3 fills the grid with live stock; slice 8 adds the national map.
export function RoleHome({ profile }: { profile: UserProfile }) {
  const { t } = useI18n();
  const national = profile.role === "national_admin";

  return (
    <div>
      <p className="text-sm text-muted">
        {t(roleLabel[profile.role])}
        {profile.siteId && (
          <>
            {", "}
            {t("site")} <span className="font-medium text-ink">{profile.siteId}</span>
          </>
        )}
      </p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">{profile.name}</h1>

      {national ? (
        <p className="mt-8 max-w-prose rounded-md border border-dashed border-line bg-white p-6 text-muted">
          {t("nationalSoon")}
        </p>
      ) : (
        <section className="mt-8 max-w-xl">
          <h2 className="text-lg font-semibold">{t("stockTitle")}</h2>
          <div className="mt-3">
            <BloodGroupGrid levels={{}} />
          </div>
          <p className="mt-3 text-sm text-muted">{t("stockSoon")}</p>
        </section>
      )}
    </div>
  );
}
