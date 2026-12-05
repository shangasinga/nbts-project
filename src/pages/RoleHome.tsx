import { useI18n } from "../lib/i18n";
import type { UserProfile } from "../types/user";
import { LabStock } from "./LabStock";
import { NationalHome } from "./NationalHome";

// Sends each role to its home screen.
export function RoleHome({ profile, uid }: { profile: UserProfile; uid: string }) {
  const { t } = useI18n();

  if (profile.role === "national_admin") return <NationalHome />;

  if (!profile.siteId) {
    return <p className="mx-auto mt-6 max-w-md text-muted">{t("noSite")}</p>;
  }
  return <LabStock siteId={profile.siteId} uid={uid} />;
}
