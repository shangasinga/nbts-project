import { createContext, useContext, useState, type ReactNode } from "react";

export type Lang = "fr" | "en";

const strings = {
  banner: {
    fr: "Prototype avec données fictives. Non affilié au SNTS/NBTS.",
    en: "Prototype with demo data. Not affiliated with NBTS.",
  },
  appName: { fr: "Réseau Sang", en: "Blood Network" },

  heroTitle: {
    fr: "Chaque poche de sang, visible depuis chaque site.",
    en: "Every bag of blood, visible from every site.",
  },
  heroBody: {
    fr: "Les banques de sang enregistrent leur stock au fil des mouvements. Hôpitaux, centres régionaux et niveau national voient la même image, même avec une connexion faible.",
    en: "Blood banks record stock as it moves. Hospitals, regional centres and the national level see the same picture, even on a weak connection.",
  },
  gridCaption: { fr: "Exemple de stock d'un site", en: "Example of one site's stock" },
  levelAvailable: { fr: "Disponible", en: "Available" },
  levelLow: { fr: "Faible", en: "Low" },
  levelNone: { fr: "Épuisé", en: "None" },

  signInTitle: { fr: "Connexion", en: "Sign in" },
  signInHelp: {
    fr: "Utilisez le numéro enregistré par l'administrateur de votre site.",
    en: "Use the phone number your site administrator registered.",
  },
  phoneLabel: { fr: "Numéro de téléphone", en: "Phone number" },
  sendCode: { fr: "Recevoir le code", en: "Send code" },
  sending: { fr: "Envoi…", en: "Sending…" },
  codeTitle: { fr: "Entrez le code", en: "Enter the code" },
  codeHelp: { fr: "Code à 6 chiffres envoyé au", en: "6-digit code sent to" },
  codeLabel: { fr: "Code de vérification", en: "Verification code" },
  verify: { fr: "Se connecter", en: "Sign in" },
  verifying: { fr: "Vérification…", en: "Checking…" },
  changeNumber: { fr: "Changer de numéro", en: "Change number" },
  adminTitle: { fr: "Administrateurs nationaux", en: "National administrators" },
  google: { fr: "Se connecter avec Google", en: "Sign in with Google" },

  signOut: { fr: "Se déconnecter", en: "Sign out" },
  online: { fr: "En ligne", en: "Online" },
  offline: { fr: "Hors ligne, les saisies seront envoyées plus tard", en: "Offline, entries will be sent later" },
  offlineShort: { fr: "Hors ligne", en: "Offline" },

  pendingTitle: { fr: "Votre compte attend un rôle", en: "Your account is waiting for a role" },
  pendingBody: {
    fr: "Envoyez cet identifiant à l'administrateur. L'application s'ouvrira dès que votre rôle sera attribué.",
    en: "Send this ID to your administrator. The app opens as soon as your role is assigned.",
  },
  copy: { fr: "Copier", en: "Copy" },
  copied: { fr: "Copié", en: "Copied" },

  roleLabTech: { fr: "Technicien de laboratoire", en: "Lab technician" },
  roleRegional: { fr: "Centre régional", en: "Regional centre" },
  roleAdmin: { fr: "Administration nationale", en: "National administration" },
  site: { fr: "Site", en: "Site" },
  stockTitle: { fr: "Stock du site", en: "Site stock" },
  stockSoon: {
    fr: "Le stock réel s'affichera ici dans la prochaine version.",
    en: "Live stock appears here in the next version.",
  },
  nationalSoon: {
    fr: "La carte nationale des stocks arrive dans une prochaine version.",
    en: "The national stock map arrives in a later version.",
  },

  bagsAvailable: { fr: "poches disponibles", en: "bags available" },
  pickGroup: { fr: "Touchez un groupe pour voir ses poches.", en: "Tap a group to see its bags." },
  bagsOf: { fr: "Poches", en: "Bags" },
  noBags: { fr: "Aucune poche disponible pour ce groupe.", en: "No bags available in this group." },
  expiresIn: { fr: "expire dans", en: "expires in" },
  days: { fr: "j", en: "d" },
  expired: { fr: "périmée", en: "expired" },
  wholeBlood: { fr: "Sang total", en: "Whole blood" },
  redCells: { fr: "Globules rouges", en: "Red cells" },
  issue: { fr: "Délivrer", en: "Issue" },
  discard: { fr: "Détruire", en: "Discard" },
  discardWhy: { fr: "Raison de la destruction", en: "Reason for discarding" },
  reasonExpired: { fr: "Périmée", en: "Expired" },
  reasonDamaged: { fr: "Endommagée", en: "Damaged" },
  reasonColdChain: { fr: "Rupture de la chaîne du froid", en: "Cold chain broken" },
  cancel: { fr: "Annuler", en: "Cancel" },
  issuedToast: { fr: "Poche délivrée", en: "Bag issued" },
  discardedToast: { fr: "Poche détruite", en: "Bag discarded" },
  expiringSoon: { fr: "Expirent dans 7 jours", en: "Expire within 7 days" },
  noStockYet: {
    fr: "Aucun stock enregistré pour ce site. Un administrateur national peut charger les données de démonstration.",
    en: "No stock recorded for this site yet. A national administrator can load the demo data.",
  },
  noSite: {
    fr: "Votre profil n'a pas de site. Demandez à l'administrateur d'en attribuer un.",
    en: "Your profile has no site. Ask the administrator to assign one.",
  },
  waiting: { fr: "en attente d'envoi", en: "waiting to sync" },
  loadError: { fr: "Lecture impossible", en: "Could not load" },

  navStock: { fr: "Stock", en: "Stock" },
  untilConfirmed: { fr: "le test de confirmation", en: "confirmatory testing" },
  navRequests: { fr: "Demandes", en: "Requests" },
  requestsTitle: { fr: "Demandes de sang", en: "Blood requests" },
  newRequest: { fr: "Nouvelle demande", en: "New request" },
  incoming: { fr: "Reçues, à traiter", en: "Incoming, to handle" },
  outgoing: { fr: "Envoyées par ce site", en: "Sent by this site" },
  closedRequests: { fr: "Terminées récemment", en: "Recently closed" },
  noIncoming: { fr: "Aucune demande à traiter.", en: "No requests to handle." },
  noOutgoing: { fr: "Aucune demande en cours.", en: "No open requests." },
  noClosed: { fr: "Rien pour l'instant.", en: "Nothing yet." },
  noSupplierYet: { fr: "Fournisseur à choisir", en: "Supplier to choose" },
  late: { fr: "en retard", en: "late" },
  lateHelp: { fr: "délai cible dépassé :", en: "past target of" },
  groupUnknownShort: { fr: "groupe inconnu", en: "unknown group" },
  plasma: { fr: "Plasma", en: "Plasma" },
  platelets: { fr: "Plaquettes", en: "Platelets" },
  uLife: { fr: "Urgence vitale", en: "Life-threatening" },
  u6h: { fr: "Sous 6 h", en: "Within 6 h" },
  uPlanned: { fr: "Programmée", en: "Planned" },
  rsObstetric: { fr: "Hémorragie obstétricale", en: "Obstetric bleeding" },
  rsTrauma: { fr: "Traumatisme", en: "Trauma" },
  rsAnaemia: { fr: "Anémie sévère", en: "Severe anaemia" },
  rsSurgery: { fr: "Chirurgie", en: "Surgery" },
  rsOther: { fr: "Autre", en: "Other" },
  stOpen: { fr: "À envoyer", en: "To send" },
  stSent: { fr: "Envoyée", en: "Sent" },
  stAccepted: { fr: "Acceptée, poches réservées", en: "Accepted, bags reserved" },
  stDispatched: { fr: "En route", en: "On the way" },
  stReceived: { fr: "Reçue", en: "Received" },
  stCancelled: { fr: "Annulée", en: "Cancelled" },
  fGroup: { fr: "Groupe sanguin du patient", en: "Patient's blood group" },
  unknown: { fr: "Inconnu", en: "Unknown" },
  unknownHelp: {
    fr: "Groupe inconnu : seul du O− est proposé (règle de démonstration, à confirmer par le SNTS).",
    en: "Unknown group: only O− is proposed (demo rule, to confirm with NBTS).",
  },
  fProduct: { fr: "Produit", en: "Product" },
  fUnits: { fr: "Nombre de poches", en: "Number of bags" },
  fUrgency: { fr: "Urgence", en: "Urgency" },
  fPatientRef: { fr: "Référence du patient", en: "Patient reference" },
  fPatientRefHint: { fr: "N° de dossier hospitalier", en: "Hospital file number" },
  fPatientRefHelp: { fr: "Jamais le nom du patient.", en: "Never the patient's name." },
  fReason: { fr: "Motif", en: "Reason" },
  optional: { fr: "facultatif", en: "optional" },
  findBlood: { fr: "Trouver le sang", en: "Find blood" },
  requestNotFound: { fr: "Demande introuvable.", en: "Request not found." },
  patient: { fr: "patient", en: "patient" },
  stepRaised: { fr: "Créée", en: "Raised" },
  stepSent: { fr: "Envoyée", en: "Sent" },
  stepAccepted: { fr: "Acceptée", en: "Accepted" },
  stepDispatched: { fr: "Expédiée", en: "Dispatched" },
  stepReceived: { fr: "Reçue", en: "Received" },
  whoHasIt: { fr: "Sites qui ont ce sang, du plus proche au plus loin", en: "Sites that have this blood, nearest first" },
  compatibleShown: { fr: "Groupes compatibles recherchés :", en: "Compatible groups searched:" },
  noSupplier: {
    fr: "Aucun site n'a de sang compatible en stock. Le coordinateur régional est alerté.",
    en: "No site has compatible blood in stock. The regional coordinator is alerted.",
  },
  compatibleBags: { fr: "poches compatibles", en: "compatible bags" },
  partial: { fr: "couvre une partie", en: "covers part" },
  sendHere: { fr: "Envoyer la demande", en: "Send request" },
  acceptHelp: {
    fr: "Accepter réserve les poches compatibles qui expirent en premier, pour qu'aucun autre service ne les prenne.",
    en: "Accepting reserves the compatible bags that expire first, so no one else can take them.",
  },
  acceptReserve: { fr: "Accepter et réserver", en: "Accept and reserve" },
  dispatchHelp: { fr: "Poches réservées :", en: "Reserved bags:" },
  dispatch: { fr: "Expédier", en: "Dispatch" },
  receiveHelp: { fr: "Scannez à l'arrivée :", en: "Scan on arrival:" },
  receive: { fr: "Confirmer la réception", en: "Confirm receipt" },
  waitingFor: { fr: "En attente de", en: "Waiting for" },
  cancelRequest: { fr: "Annuler la demande", en: "Cancel request" },
  navTests: { fr: "Tests", en: "Tests" },
  testsTitle: { fr: "Tests et libération", en: "Test and release" },
  inQuarantine: { fr: "poches en quarantaine", en: "bags in quarantine" },
  testsHelp: {
    fr: "Une poche n'entre dans le stock que si les quatre marqueurs sont non réactifs. Une poche réactive est détruite et le donneur est ajourné jusqu'au test de confirmation.",
    en: "A bag enters stock only when all four markers are non-reactive. A reactive bag is discarded and the donor is deferred until confirmatory testing.",
  },
  queueEmpty: { fr: "Aucune poche en attente de résultats.", en: "No bags waiting for results." },
  collected: { fr: "Prélevée il y a", en: "Collected" },
  daysAgo: { fr: "j", en: "days ago" },
  declared: { fr: "groupe déclaré", en: "declared group" },
  enterResults: { fr: "Saisir les résultats", en: "Enter results" },
  close: { fr: "Fermer", en: "Close" },
  groupingResult: { fr: "Groupage ABO/RhD", en: "ABO/RhD grouping" },
  screening: { fr: "Dépistage", en: "Screening" },
  mHiv: { fr: "VIH 1 et 2", en: "HIV 1 and 2" },
  mHbv: { fr: "Hépatite B (AgHBs)", en: "Hepatitis B (HBsAg)" },
  mHcv: { fr: "Hépatite C", en: "Hepatitis C" },
  mSyphilis: { fr: "Syphilis", en: "Syphilis" },
  reactive: { fr: "Réactif", en: "Reactive" },
  nonReactive: { fr: "Non réactif", en: "Non-reactive" },
  willRelease: { fr: "La poche entrera dans le stock en", en: "The bag will enter stock as" },
  willDiscard: { fr: "La poche sera détruite", en: "The bag will be discarded" },
  discardNote: {
    fr: "Le donneur sera ajourné dans le registre national jusqu'au test de confirmation. Informez-le de manière confidentielle selon la procédure du SNTS.",
    en: "The donor will be deferred in the national registry until confirmatory testing. Inform them confidentially following NBTS procedure.",
  },
  releaseToStock: { fr: "Libérer dans le stock", en: "Release to stock" },
  discardAndDefer: { fr: "Détruire et ajourner le donneur", en: "Discard and defer donor" },
  releasedToast: { fr: "Poche libérée dans le stock", en: "Bag released to stock" },
  discardedReactiveToast: { fr: "Poche détruite, donneur ajourné", en: "Bag discarded, donor deferred" },
  navNational: { fr: "Vue nationale", en: "National view" },
  viewAs: { fr: "Voir en tant que", en: "View as" },
  asNational: { fr: "Administration nationale", en: "National administration" },
  asRegional: { fr: "Centre régional, Yaoundé (CE-RC)", en: "Regional centre, Yaoundé (CE-RC)" },
  asLab: { fr: "Banque de sang, hôpital Yaoundé II (CE-H01)", en: "Blood bank, hospital Yaoundé II (CE-H01)" },
  asLabShort: { fr: "Banque de sang en pénurie, Yaoundé VI (CE-H02)", en: "Blood bank short of stock, Yaoundé VI (CE-H02)" },
  navDonate: { fr: "Don", en: "Donate" },
  donateTitle: { fr: "Enregistrer un don", en: "Record a donation" },
  stepDonor: { fr: "Donneur", en: "Donor" },
  stepCheck: { fr: "Éligibilité", en: "Eligibility" },
  stepCollect: { fr: "Prélèvement", en: "Collection" },
  searchLabel: { fr: "Téléphone ou code donneur (D-…)", en: "Phone or donor code (D-…)" },
  searchBtn: { fr: "Rechercher", en: "Search" },
  searchHelp: {
    fr: "Le registre est national : un donneur enregistré ailleurs apparaît ici aussi.",
    en: "The registry is national: a donor registered at another site shows here too.",
  },
  noDonor: { fr: "Aucun donneur trouvé.", en: "No donor found." },
  registerNew: { fr: "Enregistrer un nouveau donneur", en: "Register a new donor" },
  groupUnknown: { fr: "groupe inconnu", en: "group unknown" },
  donationsCount: { fr: "dons", en: "donations" },
  deferredUntil: { fr: "Ajourné jusqu'au", en: "Deferred until" },
  canCheck: { fr: "À vérifier", en: "Ready to check" },
  firstName: { fr: "Prénom", en: "First name" },
  lastName: { fr: "Nom", en: "Last name" },
  sex: { fr: "Sexe", en: "Sex" },
  female: { fr: "Femme", en: "Female" },
  male: { fr: "Homme", en: "Male" },
  dob: { fr: "Date de naissance", en: "Date of birth" },
  knownGroup: { fr: "Groupe sanguin connu", en: "Known blood group" },
  back: { fr: "Retour", en: "Back" },
  continue: { fr: "Continuer", en: "Continue" },
  newDonor: { fr: "Nouveau", en: "New" },
  weight: { fr: "Poids", en: "Weight" },
  hbLabel: { fr: "Hémoglobine", en: "Haemoglobin" },
  questions: { fr: "Questions avant le don", en: "Pre-donation questions" },
  qWell: { fr: "Se sent bien aujourd'hui", en: "Feels well today" },
  qIllness: { fr: "Fièvre ou paludisme ces 2 dernières semaines", en: "Fever or malaria in the last 2 weeks" },
  qPregnant: { fr: "Enceinte ou allaitante", en: "Pregnant or breastfeeding" },
  yes: { fr: "Oui", en: "Yes" },
  no: { fr: "Non", en: "No" },
  eligible: { fr: "Éligible au don", en: "Eligible to donate" },
  notEligible: { fr: "Pas éligible aujourd'hui", en: "Not eligible today" },
  rAge: { fr: "Âge hors de la tranche autorisée", en: "Age outside the allowed range" },
  rWeight: { fr: "Poids insuffisant", en: "Weight too low" },
  rHb: { fr: "Hémoglobine trop basse", en: "Haemoglobin too low" },
  rInterval: { fr: "Dernier don trop récent", en: "Last donation too recent" },
  rUnwell: { fr: "Ne se sent pas bien", en: "Does not feel well" },
  rIllness: { fr: "Fièvre ou paludisme récent", en: "Recent fever or malaria" },
  rPregnancy: { fr: "Grossesse ou allaitement", en: "Pregnancy or breastfeeding" },
  rDeferred: { fr: "Déjà ajourné", en: "Already deferred" },
  canReturn: { fr: "Peut revenir à partir du", en: "Can return from" },
  rulesNote: { fr: "Règles de démonstration, à remplacer par celles du SNTS :", en: "Demo rules, to replace with NBTS's:" },
  years: { fr: "ans", en: "years" },
  toCollection: { fr: "Passer au prélèvement", en: "Go to collection" },
  recordDeferral: { fr: "Enregistrer l'ajournement", en: "Record deferral" },
  bagBarcode: { fr: "Code-barres de la poche", en: "Bag barcode" },
  generate: { fr: "Générer", en: "Generate" },
  collectHelp: {
    fr: "Scannez l'étiquette de la poche, ou générez un code pour la démonstration. La poche reste en quarantaine jusqu'aux résultats des tests.",
    en: "Scan the bag label, or generate a code for the demo. The bag stays in quarantine until test results are in.",
  },
  recordDonation: { fr: "Enregistrer le don", en: "Record donation" },
  donationRecorded: { fr: "Don enregistré", en: "Donation recorded" },
  deferralRecorded: { fr: "Ajournement enregistré", en: "Deferral recorded" },
  bagInQuarantine1: { fr: "La poche", en: "Bag" },
  bagInQuarantine2: {
    fr: "est en quarantaine jusqu'à la saisie des résultats des tests.",
    en: "is in quarantine until test results are entered.",
  },
  nextDonor: { fr: "Donneur suivant", en: "Next donor" },

  demoTitle: { fr: "Données de démonstration", en: "Demo data" },
  demoBody: {
    fr: "Charge 10 régions, 30 sites fictifs, environ 600 poches et 12 donneurs fictifs. Remplace les données de démonstration existantes.",
    en: "Loads 10 regions, 30 made-up sites, about 600 bags and 12 made-up donors. Replaces any existing demo data.",
  },
  demoLoad: { fr: "Charger les données", en: "Load demo data" },
  demoLoading: { fr: "Chargement", en: "Loading" },
  demoDone: { fr: "Chargé", en: "Loaded" },
  nationalTitle: { fr: "Stock national disponible", en: "National available stock" },
  region: { fr: "Région", en: "Region" },
  total: { fr: "Total", en: "Total" },
  shortSites: { fr: "Sites en pénurie", en: "Sites short" },
  shortHelp: {
    fr: "Sites en pénurie : moins de 10 poches disponibles. Le tableau se met à jour en direct.",
    en: "Sites short: fewer than 10 bags available. The table updates live.",
  },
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
    document.documentElement.lang = l;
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

export function LangSwitch({ onDark = false }: { onDark?: boolean }) {
  const { lang, setLang } = useI18n();
  const base = "rounded px-2 py-1 text-xs font-medium";
  const on = onDark ? "bg-white/15 text-white" : "bg-ink text-white";
  const off = onDark ? "text-white/60 hover:text-white" : "text-muted hover:text-ink";
  return (
    <div className="inline-flex gap-0.5" role="group" aria-label="Language">
      {(["fr", "en"] as const).map((l) => (
        <button key={l} className={`${base} ${lang === l ? on : off}`} aria-pressed={lang === l} onClick={() => setLang(l)}>
          {l === "fr" ? "Français" : "English"}
        </button>
      ))}
    </div>
  );
}
