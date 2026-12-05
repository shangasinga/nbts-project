import { useState } from "react";
import { useI18n } from "../lib/i18n";

export function Pending({ uid }: { uid: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  return (
    <div className="mx-auto mt-6 max-w-md">
      <h1 className="text-2xl font-semibold tracking-tight">{t("pendingTitle")}</h1>
      <p className="mt-2 leading-relaxed text-muted">{t("pendingBody")}</p>
      <div className="mt-6 flex items-stretch overflow-hidden rounded-md border border-line bg-white">
        <code className="flex-1 break-all px-3.5 py-3 text-sm">{uid}</code>
        <button
          className="border-l border-line px-4 text-sm font-medium text-plasma hover:bg-plasma-tint"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(uid);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              /* clipboard blocked: the ID stays selectable */
            }
          }}
        >
          {copied ? t("copied") : t("copy")}
        </button>
      </div>
    </div>
  );
}
