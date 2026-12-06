import { useMemo, useState, type ReactNode } from "react";
import { useI18n, type StringKey } from "../lib/i18n";
import { useSites } from "../lib/stock";
import {
  RULES,
  checkEligibility,
  findDonors,
  newBarcode,
  normalisePhone,
  recordVisit,
  type Answers,
  type NewDonor,
  type Reason,
} from "../lib/donors";
import { displayGroup } from "../components/BloodGroupGrid";
import { INDEFINITE } from "../lib/testing";
import { BLOOD_GROUPS, type BloodGroup, type Donor } from "../types/domain";

type Step = "find" | "register" | "check" | "collect" | "done";

const field =
  "w-full rounded-md border border-line bg-white px-3.5 py-2.5 text-ink focus:border-plasma focus:outline-none focus:ring-2 focus:ring-plasma/20";
const primary =
  "rounded-md bg-plasma px-5 py-3 font-semibold text-white transition-colors hover:bg-plasma-dark disabled:opacity-50";
const secondary = "rounded-md border border-line bg-white px-5 py-3 font-medium text-ink hover:bg-paper";

const reasonKey: Record<Reason, StringKey> = {
  age: "rAge",
  weight: "rWeight",
  hb: "rHb",
  interval: "rInterval",
  unwell: "rUnwell",
  illness: "rIllness",
  pregnancy: "rPregnancy",
  deferred: "rDeferred",
};

// Regional centre staff: find or register a donor, check eligibility, record the bag.
export function Donate({ siteId, uid }: { siteId: string; uid: string }) {
  const { t, lang } = useI18n();
  const sites = useSites();
  const regionId = sites[siteId]?.regionId ?? siteId.slice(0, 2);

  const [step, setStep] = useState<Step>("find");
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<Donor[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [donor, setDonor] = useState<Donor | null>(null);
  const [newDonor, setNewDonor] = useState<NewDonor>({
    firstName: "",
    lastName: "",
    sex: "F",
    dateOfBirth: "",
    phone: "",
    group: null,
  });
  const [weight, setWeight] = useState("");
  const [hb, setHb] = useState("");
  const [answers, setAnswers] = useState<Answers>({ feelsWell: true, recentIllness: false, pregnantOrBreastfeeding: false });
  const [barcode, setBarcode] = useState("");
  const [summary, setSummary] = useState<{ collected: boolean; barcode?: string; until?: number | null } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const person = donor ?? { ...newDonor, lastDonationAt: null, deferredUntil: null };
  const ready = weight !== "" && hb !== "";
  const result = useMemo(
    () => (ready ? checkEligibility(person, Number(weight), Number(hb), answers) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, weight, hb, answers, donor, newDonor],
  );
  const date = (ms: number) =>
    ms >= INDEFINITE
      ? t("untilConfirmed")
      : new Date(ms).toLocaleDateString(lang === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "long", year: "numeric" });

  const reset = () => {
    setStep("find");
    setSearch("");
    setResults(null);
    setDonor(null);
    setNewDonor({ firstName: "", lastName: "", sex: "F", dateOfBirth: "", phone: "", group: null });
    setWeight("");
    setHb("");
    setAnswers({ feelsWell: true, recentIllness: false, pregnantOrBreastfeeding: false });
    setBarcode("");
    setSummary(null);
    setError(null);
  };

  const save = (collect: boolean) => {
    if (!result) return;
    const { done } = recordVisit({
      donor,
      newDonor: donor ? undefined : newDonor,
      siteId,
      regionId,
      by: uid,
      weightKg: Number(weight),
      hb: Number(hb),
      answers,
      result,
      barcode: collect ? barcode : null,
    });
    done.catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
    setSummary({ collected: collect, barcode: collect ? barcode : undefined, until: result.until });
    setStep("done");
  };

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-semibold tracking-tight">{t("donateTitle")}</h1>
      <Stepper step={step} />

      {step === "find" && (
        <section className="mt-6">
          <form
            className="flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              setSearching(true);
              setError(null);
              try {
                setResults(await findDonors(search));
              } catch (err) {
                setError(err instanceof Error ? err.message : String(err));
              } finally {
                setSearching(false);
              }
            }}
          >
            <label htmlFor="search" className="sr-only">
              {t("searchLabel")}
            </label>
            <input
              id="search"
              className={field}
              placeholder={t("searchLabel")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
            />
            <button className={primary} disabled={searching || search.trim().length < 3}>
              {t("searchBtn")}
            </button>
          </form>
          <p className="mt-2 text-sm text-muted">{t("searchHelp")}</p>

          {results && (
            <div className="mt-6">
              {results.length === 0 ? (
                <p className="text-muted">{t("noDonor")}</p>
              ) : (
                <ul className="divide-y divide-line overflow-hidden rounded-md border border-line bg-white">
                  {results.map((d) => {
                    const deferred = d.deferredUntil && d.deferredUntil > Date.now();
                    return (
                      <li key={d.id}>
                        <button
                          className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-paper"
                          onClick={() => {
                            setDonor(d);
                            setStep("check");
                          }}
                        >
                          <span>
                            <span className="block font-medium">
                              {d.firstName} {d.lastName}
                            </span>
                            <span className="text-sm text-muted tabular-nums">
                              {d.code}, {d.group ? displayGroup(d.group) : t("groupUnknown")}, {d.donations} {t("donationsCount")}
                            </span>
                          </span>
                          <span
                            className={`shrink-0 rounded px-2 py-1 text-xs font-medium ${deferred ? "bg-plasma-tint text-plasma-dark" : "bg-emerald-50 text-ok"}`}
                          >
                            {deferred ? `${t("deferredUntil")} ${date(d.deferredUntil!)}` : t("canCheck")}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <button
                className={`${secondary} mt-4`}
                onClick={() => {
                  setNewDonor((n) => ({ ...n, phone: /^D-/i.test(search) ? "" : search }));
                  setStep("register");
                }}
              >
                {t("registerNew")}
              </button>
            </div>
          )}
        </section>
      )}

      {step === "register" && (
        <form
          className="mt-6 grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            setNewDonor((n) => ({ ...n, phone: normalisePhone(n.phone) }));
            setStep("check");
          }}
        >
          <Field label={t("firstName")}>
            <input className={field} required value={newDonor.firstName} onChange={(e) => setNewDonor({ ...newDonor, firstName: e.target.value })} />
          </Field>
          <Field label={t("lastName")}>
            <input className={field} required value={newDonor.lastName} onChange={(e) => setNewDonor({ ...newDonor, lastName: e.target.value })} />
          </Field>
          <Field label={t("sex")}>
            <div className="flex gap-2">
              {(["F", "M"] as const).map((s) => (
                <button
                  type="button"
                  key={s}
                  aria-pressed={newDonor.sex === s}
                  onClick={() => setNewDonor({ ...newDonor, sex: s })}
                  className={`flex-1 rounded-md border px-3 py-2.5 font-medium ${newDonor.sex === s ? "border-plasma bg-plasma-tint text-plasma-dark" : "border-line bg-white"}`}
                >
                  {s === "F" ? t("female") : t("male")}
                </button>
              ))}
            </div>
          </Field>
          <Field label={t("dob")}>
            <input type="date" className={field} required value={newDonor.dateOfBirth} onChange={(e) => setNewDonor({ ...newDonor, dateOfBirth: e.target.value })} />
          </Field>
          <Field label={t("phoneLabel")}>
            <input className={field} inputMode="tel" required placeholder="6 XX XX XX XX" value={newDonor.phone} onChange={(e) => setNewDonor({ ...newDonor, phone: e.target.value })} />
          </Field>
          <Field label={t("knownGroup")}>
            <select
              className={field}
              value={newDonor.group ?? ""}
              onChange={(e) => setNewDonor({ ...newDonor, group: (e.target.value || null) as BloodGroup | null })}
            >
              <option value="">{t("groupUnknown")}</option>
              {BLOOD_GROUPS.map((g) => (
                <option key={g} value={g}>
                  {displayGroup(g)}
                </option>
              ))}
            </select>
          </Field>
          <div className="flex gap-3 sm:col-span-2">
            <button type="button" className={secondary} onClick={() => setStep("find")}>
              {t("back")}
            </button>
            <button className={primary}>{t("continue")}</button>
          </div>
        </form>
      )}

      {step === "check" && (
        <section className="mt-6 space-y-6">
          <DonorCard donor={donor} newDonor={newDonor} />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={`${t("weight")} (kg)`}>
              <input className={field} inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value.replace(",", "."))} autoFocus />
            </Field>
            <Field label={`${t("hbLabel")} (g/dL)`}>
              <input className={field} inputMode="decimal" value={hb} onChange={(e) => setHb(e.target.value.replace(",", "."))} />
            </Field>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">{t("questions")}</legend>
            <YesNo label={t("qWell")} value={answers.feelsWell} onChange={(v) => setAnswers({ ...answers, feelsWell: v })} />
            <YesNo label={t("qIllness")} value={answers.recentIllness} onChange={(v) => setAnswers({ ...answers, recentIllness: v })} />
            {person.sex === "F" && (
              <YesNo
                label={t("qPregnant")}
                value={answers.pregnantOrBreastfeeding}
                onChange={(v) => setAnswers({ ...answers, pregnantOrBreastfeeding: v })}
              />
            )}
          </fieldset>

          {result && (
            <div
              role="status"
              className={`rounded-md border p-4 ${result.eligible ? "border-ok/30 bg-emerald-50" : "border-plasma/30 bg-plasma-tint"}`}
            >
              <p className={`font-semibold ${result.eligible ? "text-ok" : "text-plasma-dark"}`}>
                {result.eligible ? t("eligible") : t("notEligible")}
              </p>
              {!result.eligible && (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink">
                  {result.reasons.map((r) => (
                    <li key={r}>{t(reasonKey[r])}</li>
                  ))}
                </ul>
              )}
              {!result.eligible && result.until && (
                <p className="mt-2 text-sm">
                  {t("canReturn")} <span className="font-medium">{date(result.until)}</span>
                </p>
              )}
            </div>
          )}

          <p className="text-xs text-muted">
            {t("rulesNote")} {RULES.minAge}–{RULES.maxAge} {t("years")}, ≥ {RULES.minWeightKg} kg, Hb ≥ {RULES.minHb.F} (F) / {RULES.minHb.M} (M).
          </p>

          <div className="flex flex-wrap gap-3">
            <button className={secondary} onClick={() => setStep(donor ? "find" : "register")}>
              {t("back")}
            </button>
            {result?.eligible ? (
              <button
                className={primary}
                onClick={() => {
                  setBarcode(newBarcode(siteId));
                  setStep("collect");
                }}
              >
                {t("toCollection")}
              </button>
            ) : (
              <button className={primary} disabled={!result} onClick={() => save(false)}>
                {t("recordDeferral")}
              </button>
            )}
          </div>
        </section>
      )}

      {step === "collect" && (
        <section className="mt-6 space-y-5">
          <DonorCard donor={donor} newDonor={newDonor} />
          <Field label={t("bagBarcode")}>
            <div className="flex gap-2">
              <input className={`${field} tabular-nums`} value={barcode} onChange={(e) => setBarcode(e.target.value.trim())} />
              <button type="button" className={secondary} onClick={() => setBarcode(newBarcode(siteId))}>
                {t("generate")}
              </button>
            </div>
          </Field>
          <p className="text-sm text-muted">{t("collectHelp")}</p>
          <div className="flex gap-3">
            <button className={secondary} onClick={() => setStep("check")}>
              {t("back")}
            </button>
            <button className={primary} disabled={barcode.length < 6} onClick={() => save(true)}>
              {t("recordDonation")}
            </button>
          </div>
        </section>
      )}

      {step === "done" && summary && (
        <section className="mt-6 rounded-md border border-line bg-white p-6">
          <p className={`text-lg font-semibold ${summary.collected ? "text-ok" : "text-plasma-dark"}`}>
            {summary.collected ? t("donationRecorded") : t("deferralRecorded")}
          </p>
          <p className="mt-2 text-muted">
            {summary.collected ? (
              <>
                {t("bagInQuarantine1")} <span className="font-medium text-ink tabular-nums">{summary.barcode}</span>{" "}
                {t("bagInQuarantine2")}
              </>
            ) : (
              summary.until && (
                <>
                  {t("canReturn")} <span className="font-medium text-ink">{date(summary.until)}</span>
                </>
              )
            )}
          </p>
          {error && <p className="mt-3 text-sm text-plasma">{error}</p>}
          <button className={`${primary} mt-5`} onClick={reset}>
            {t("nextDonor")}
          </button>
        </section>
      )}

      {error && step !== "done" && <p className="mt-4 text-sm text-plasma">{error}</p>}
    </div>
  );
}

function Stepper({ step }: { step: Step }) {
  const { t } = useI18n();
  const steps: { id: Step[]; label: StringKey }[] = [
    { id: ["find", "register"], label: "stepDonor" },
    { id: ["check"], label: "stepCheck" },
    { id: ["collect", "done"], label: "stepCollect" },
  ];
  const current = steps.findIndex((s) => s.id.includes(step));
  return (
    <ol className="mt-4 flex gap-2 text-sm">
      {steps.map((s, i) => (
        <li
          key={s.label}
          aria-current={i === current ? "step" : undefined}
          className={`flex flex-1 items-center gap-2 border-t-2 pt-2 ${i <= current ? "border-plasma text-ink" : "border-line text-muted"}`}
        >
          <span className="tabular-nums">{i + 1}.</span> {t(s.label)}
        </li>
      ))}
    </ol>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}

function YesNo({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const { t } = useI18n();
  return (
    <div className="flex items-center justify-between gap-4 rounded-md border border-line bg-white px-4 py-2.5">
      <span>{label}</span>
      <div className="flex shrink-0 gap-1">
        {[true, false].map((v) => (
          <button
            type="button"
            key={String(v)}
            aria-pressed={value === v}
            onClick={() => onChange(v)}
            className={`rounded px-3 py-1.5 text-sm font-medium ${value === v ? "bg-ink text-white" : "text-muted hover:text-ink"}`}
          >
            {v ? t("yes") : t("no")}
          </button>
        ))}
      </div>
    </div>
  );
}

function DonorCard({ donor, newDonor }: { donor: Donor | null; newDonor: NewDonor }) {
  const { t } = useI18n();
  const d = donor ?? newDonor;
  return (
    <div className="rounded-md border border-line bg-white px-4 py-3">
      <p className="font-medium">
        {d.firstName} {d.lastName}
        {!donor && <span className="ml-2 rounded bg-paper px-2 py-0.5 text-xs text-muted">{t("newDonor")}</span>}
      </p>
      <p className="text-sm text-muted tabular-nums">
        {donor?.code ? `${donor.code}, ` : ""}
        {d.group ? displayGroup(d.group) : t("groupUnknown")}, {d.sex === "F" ? t("female") : t("male")}, {d.dateOfBirth}
      </p>
    </div>
  );
}
