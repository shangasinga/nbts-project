import { useI18n } from "../lib/i18n";

export function Pending({ uid }: { uid: string }) {
  const { t } = useI18n();
  return (
    <div className="mx-auto mt-6 max-w-sm space-y-3">
      <h1 className="text-xl font-semibold">{t("pendingTitle")}</h1>
      <p className="text-slate-700">{t("pendingBody")}</p>
      <code className="block break-all rounded bg-slate-200 p-3 text-sm">{uid}</code>
    </div>
  );
}
