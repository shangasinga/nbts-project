import { useEffect, useRef, useState } from "react";
import {
  GoogleAuthProvider,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signInWithPopup,
  type ConfirmationResult,
} from "firebase/auth";
import { auth } from "../lib/firebase";
import { LangSwitch, useI18n } from "../lib/i18n";
import { authMessage } from "../lib/authErrors";
import { Wordmark } from "../components/Wordmark";
import { BloodGroupGrid } from "../components/BloodGroupGrid";

const btnPrimary =
  "w-full rounded-md bg-plasma py-3.5 font-semibold text-white transition-colors hover:bg-plasma-dark disabled:opacity-60";
const field =
  "w-full rounded-md border border-line bg-white px-3.5 py-3 text-lg text-ink placeholder:text-muted/60 focus:border-plasma focus:outline-none focus:ring-2 focus:ring-plasma/20";

// Lab technicians and regional staff: phone + SMS code. National admins: Google.
export function Login() {
  const { t, lang } = useI18n();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [confirm, setConfirm] = useState<ConfirmationResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const verifier = useRef<RecaptchaVerifier | null>(null);

  useEffect(() => {
    verifier.current = new RecaptchaVerifier(auth, "recaptcha", { size: "invisible" });
    return () => {
      verifier.current?.clear();
      verifier.current = null;
    };
  }, []);

  const digits = phone.replace(/\D/g, "");
  const fullNumber = "+237" + digits;
  const pretty = digits.replace(/(\d)(\d{2})(\d{2})(\d{2})(\d{2})/, "$1 $2 $3 $4 $5");

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      console.error(e);
      setError(authMessage(e, lang));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-full lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* What the product is: shown before anyone signs in. */}
      <aside className="flex flex-col gap-8 bg-plasma px-6 py-8 text-white sm:px-10 lg:px-14 lg:py-14">
        <div className="flex items-center justify-between">
          <Wordmark onDark />
          <span className="lg:hidden">
            <LangSwitch onDark />
          </span>
        </div>

        <div>
          <h1 className="max-w-[15ch] text-3xl font-semibold leading-[1.1] tracking-tight sm:text-4xl lg:text-[2.75rem]">
            {t("heroTitle")}
          </h1>
          <p className="mt-4 max-w-[46ch] leading-relaxed text-white/70">{t("heroBody")}</p>
        </div>

        <figure className="hidden max-w-md sm:block">
          <BloodGroupGrid
            onDark
            levels={{ "O-": "low", "O+": "available", "A-": "none", "A+": "available", "B-": "low", "B+": "available", "AB-": "none", "AB+": "available" }}
          />
          <figcaption className="mt-3 text-xs text-white/50">{t("gridCaption")}</figcaption>
        </figure>

        <p className="mt-auto text-xs text-white/50">{t("banner")}</p>
      </aside>

      <section className="flex flex-col px-6 py-10 sm:px-10">
        <div className="hidden justify-end lg:flex">
          <LangSwitch />
        </div>

        <div className="mx-auto my-auto w-full max-w-sm">
          {!confirm ? (
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                run(async () => setConfirm(await signInWithPhoneNumber(auth, fullNumber, verifier.current!)));
              }}
            >
              <h2 className="text-2xl font-semibold tracking-tight">{t("signInTitle")}</h2>
              <p className="mt-1.5 text-muted">{t("signInHelp")}</p>

              <label htmlFor="phone" className="mt-8 block text-sm font-medium">
                {t("phoneLabel")}
              </label>
              <div className="relative mt-2">
                <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-lg text-muted">
                  +237
                </span>
                <input
                  id="phone"
                  className={`${field} pl-16 tabular-nums`}
                  inputMode="tel"
                  autoComplete="tel-national"
                  placeholder="6 XX XX XX XX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoFocus
                />
              </div>

              <button className={`${btnPrimary} mt-5`} disabled={busy || digits.length !== 9}>
                {busy ? t("sending") : t("sendCode")}
              </button>
            </form>
          ) : (
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                run(async () => void (await confirm.confirm(code)));
              }}
            >
              <h2 className="text-2xl font-semibold tracking-tight">{t("codeTitle")}</h2>
              <p className="mt-1.5 text-muted">
                {t("codeHelp")} <span className="font-medium text-ink tabular-nums">+237 {pretty}</span>
              </p>

              <label htmlFor="code" className="mt-8 block text-sm font-medium">
                {t("codeLabel")}
              </label>
              <input
                id="code"
                className={`${field} mt-2 text-center text-2xl tracking-[0.5em] tabular-nums`}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                autoFocus
              />

              <button className={`${btnPrimary} mt-5`} disabled={busy || code.length !== 6}>
                {busy ? t("verifying") : t("verify")}
              </button>
              <button
                type="button"
                className="mt-3 w-full py-2 text-sm font-medium text-muted hover:text-ink"
                onClick={() => {
                  setConfirm(null);
                  setCode("");
                  setError(null);
                }}
              >
                {t("changeNumber")}
              </button>
            </form>
          )}

          {error && (
            <p role="alert" className="mt-5 rounded-md border border-plasma/20 bg-plasma-tint px-3.5 py-3 text-sm text-plasma-dark">
              {error}
            </p>
          )}

          <div className="mt-10 border-t border-line pt-6">
            <p className="text-sm text-muted">{t("adminTitle")}</p>
            <button
              className="mt-3 flex w-full items-center justify-center gap-2.5 rounded-md border border-line bg-white py-3 font-medium text-ink transition-colors hover:bg-paper disabled:opacity-60"
              disabled={busy}
              onClick={() => run(async () => void (await signInWithPopup(auth, new GoogleAuthProvider())))}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z" />
                <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
                <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1z" />
                <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" />
              </svg>
              {t("google")}
            </button>
          </div>
        </div>
      </section>
      <div id="recaptcha" />
    </div>
  );
}
