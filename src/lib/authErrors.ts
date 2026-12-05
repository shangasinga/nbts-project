import type { Lang } from "./i18n";

// Turns Firebase Auth error codes into a message that says what to do.
// Unknown codes fall through with the code shown, so they can be reported.
const messages: Record<string, { fr: string; en: string }> = {
  "auth/invalid-phone-number": {
    fr: "Numéro invalide. Saisissez les 9 chiffres après +237.",
    en: "That number is not valid. Enter the 9 digits after +237.",
  },
  "auth/missing-phone-number": { fr: "Saisissez un numéro.", en: "Enter a phone number." },
  "auth/operation-not-allowed": {
    fr: "La connexion par téléphone n'est pas activée, ou les SMS vers le Cameroun sont bloqués. Dans Firebase : Authentication → Sign-in method → Phone, puis Settings → SMS region policy.",
    en: "Phone sign-in is turned off, or SMS to Cameroon is blocked. In Firebase: Authentication → Sign-in method → Phone, then Settings → SMS region policy.",
  },
  "auth/billing-not-enabled": {
    fr: "L'envoi de SMS exige le forfait Blaze sur le projet Firebase. Utilisez un numéro de test en attendant.",
    en: "Sending SMS needs the Blaze plan on the Firebase project. Use a test phone number meanwhile.",
  },
  "auth/quota-exceeded": {
    fr: "Quota de SMS atteint. Réessayez plus tard ou utilisez un numéro de test.",
    en: "SMS quota reached. Try later or use a test phone number.",
  },
  "auth/too-many-requests": {
    fr: "Trop de tentatives depuis cet appareil. Attendez quelques minutes.",
    en: "Too many attempts from this device. Wait a few minutes.",
  },
  "auth/invalid-verification-code": {
    fr: "Code incorrect. Vérifiez le SMS et réessayez.",
    en: "That code is wrong. Check the SMS and try again.",
  },
  "auth/code-expired": {
    fr: "Ce code a expiré. Demandez-en un nouveau.",
    en: "This code has expired. Ask for a new one.",
  },
  "auth/captcha-check-failed": {
    fr: "La vérification anti-robot a échoué. Rechargez la page.",
    en: "The robot check failed. Reload the page.",
  },
  "auth/invalid-app-credential": {
    fr: "La vérification anti-robot a échoué. Vérifiez que ce domaine est autorisé dans Firebase (Authentication → Settings → Authorized domains).",
    en: "The robot check failed. Check this domain is listed in Firebase (Authentication → Settings → Authorized domains).",
  },
  "auth/unauthorized-domain": {
    fr: "Ce domaine n'est pas autorisé. Ajoutez-le dans Firebase : Authentication → Settings → Authorized domains.",
    en: "This domain is not allowed. Add it in Firebase: Authentication → Settings → Authorized domains.",
  },
  "auth/network-request-failed": {
    fr: "Pas de connexion. La première connexion nécessite Internet.",
    en: "No connection. The first sign-in needs the internet.",
  },
  "auth/popup-blocked": {
    fr: "Le navigateur a bloqué la fenêtre Google. Autorisez les fenêtres pour ce site.",
    en: "The browser blocked the Google window. Allow pop-ups for this site.",
  },
};

export function authMessage(e: unknown, lang: Lang): string | null {
  const code = (e as { code?: string })?.code ?? "";
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return null;
  const m = messages[code];
  if (m) return m[lang];
  return lang === "fr" ? `Connexion impossible (${code || "erreur inconnue"}).` : `Could not sign in (${code || "unknown error"}).`;
}
