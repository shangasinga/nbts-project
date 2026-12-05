import { useEffect, useRef, useState } from "react";
import {
  GoogleAuthProvider,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signInWithPopup,
  type ConfirmationResult,
} from "firebase/auth";
import { auth } from "../lib/firebase";
import { useI18n } from "../lib/i18n";

// Lab technicians and regional staff sign in by phone + SMS code.
// National admins may also use Google.
export function Login() {
  const { t } = useI18n();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [confirm, setConfirm] = useState<ConfirmationResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const verifier = useRef<RecaptchaVerifier | null>(null);

  useEffect(() => {
    verifier.current = new RecaptchaVerifier(auth, "recaptcha", { size: "invisible" });
    return () => verifier.current?.clear();
  }, []);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("error"));
    } finally {
      setBusy(false);
    }
  };

  // Cameroon numbers: 9 digits after +237.
  const fullNumber = "+237" + phone.replace(/\D/g, "");

  return (
    <div className="mx-auto mt-6 max-w-sm space-y-6">
      <h1 className="text-xl font-semibold">{t("signIn")}</h1>

      {!confirm ? (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => setConfirm(await signInWithPhoneNumber(auth, fullNumber, verifier.current!)));
          }}
        >
          <label className="block text-sm font-medium">{t("phoneLabel")}</label>
          <div className="flex">
            <span className="rounded-l border border-r-0 bg-slate-100 px-3 py-3 text-slate-600">+237</span>
            <input
              className="w-full rounded-r border px-3 py-3 text-lg"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder="6XX XX XX XX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </div>
          <button className="w-full rounded bg-red-700 py-3 font-medium text-white disabled:opacity-50" disabled={busy}>
            {t("sendCode")}
          </button>
        </form>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              await confirm.confirm(code);
            });
          }}
        >
          <label className="block text-sm font-medium">{t("codeLabel")}</label>
          <input
            className="w-full rounded border px-3 py-3 text-center text-2xl tracking-widest"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
          />
          <button className="w-full rounded bg-red-700 py-3 font-medium text-white disabled:opacity-50" disabled={busy}>
            {t("verify")}
          </button>
        </form>
      )}

      <div className="border-t pt-4">
        <p className="mb-2 text-sm text-slate-600">{t("orAdmin")}</p>
        <button
          className="w-full rounded border bg-white py-3 font-medium disabled:opacity-50"
          disabled={busy}
          onClick={() => run(async () => void (await signInWithPopup(auth, new GoogleAuthProvider())))}
        >
          {t("google")}
        </button>
      </div>

      {error && <p className="rounded bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <div id="recaptcha" />
    </div>
  );
}
