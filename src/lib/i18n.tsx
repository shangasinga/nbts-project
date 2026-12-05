import { createContext, useContext, useState, type ReactNode } from "react";

type Lang = "fr" | "en";

const strings = {
  banner: {
    fr: "Prototype — données fictives, non affilié au SNTS/NBTS",
    en: "Prototype — demo data, not affiliated with NBTS",
  },
  appName: { fr: "Visibilité du sang", en: "Blood Visibility" },
  signIn: { fr: "Connexion", en: "Sign in" },
  phoneLabel: { fr: "Numéro de téléphone", en: "Phone number" },
  sendCode: { fr: "Recevoir le code", en: "Send code" },
  codeLabel: { fr: "Code reçu par SMS", en: "Code received by SMS" },
  verify: { fr: "Valider", en: "Verify" },
  orAdmin: { fr: "Administrateurs nationaux", en: "National admins" },
  google: { fr: "Continuer avec Google", en: "Continue with Google" },
  signOut: { fr: "Déconnexion", en: "Sign out" },
  pendingTitle: { fr: "Compte en attente", en: "Account pending" },
  pendingBody: {
    fr: "Votre compte n'a pas encore de rôle. Envoyez cet identifiant à l'administrateur :",
    en: "Your account has no role yet. Send this ID to the administrator:",
  },
  online: { fr: "En ligne", en: "Online" },
  offline: { fr: "Hors ligne", en: "Offline" },
  roleLabTech: { fr: "Technicien de laboratoire", en: "Lab technician" },
  roleRegional: { fr: "Centre régional", en: "Regional centre" },
  roleAdmin: { fr: "Administrateur national", en: "National admin" },
  comingSoon: { fr: "Écran prévu dans la prochaine étape.", en: "Screen coming in a later slice." },
  error: { fr: "Une erreur est survenue", en: "Something went wrong" },
} as const;

export type StringKey = keyof typeof strings;

const I18n = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: (k: StringKey) => string }>(
  null as never,
);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => {
    try {
      return (localStorage.getItem("lang") as Lang) || "fr";
    } catch {
      return "fr";
    }
  });
  const change = (l: Lang) => {
    setLang(l);
    try {
      localStorage.setItem("lang", l);
    } catch {
      /* storage unavailable: keep in memory */
    }
  };
  const t = (k: StringKey) => strings[k][lang];
  return <I18n.Provider value={{ lang, setLang: change, t }}>{children}</I18n.Provider>;
}

export const useI18n = () => useContext(I18n);
