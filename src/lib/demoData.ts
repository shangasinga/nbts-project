import { collection, doc, getDocs, writeBatch, type DocumentReference } from "firebase/firestore";
import { db } from "./firebase";
import { BLOOD_GROUPS, DAY, type BloodGroup, type BloodUnit, type Component, type Donor, type Region, type Site } from "../types/domain";

// Demo data for the prototype: real regions, departments and arrondissements, made-up sites and stock.
// Health district assignments are for the demo only: verify against the official MINSANTE list.
// Never shows a real hospital's name next to invented numbers.

const REGIONS: { id: string; name: string; capital: string }[] = [
  { id: "CE", name: "Centre", capital: "Yaoundé" },
  { id: "LT", name: "Littoral", capital: "Douala" },
  { id: "EN", name: "Far North", capital: "Maroua" },
  { id: "OU", name: "West", capital: "Bafoussam" },
  { id: "AD", name: "Adamawa", capital: "Ngaoundéré" },
  { id: "ES", name: "East", capital: "Bertoua" },
  { id: "NO", name: "North", capital: "Garoua" },
  { id: "NW", name: "Northwest", capital: "Bamenda" },
  { id: "SU", name: "South", capital: "Ebolowa" },
  { id: "SW", name: "Southwest", capital: "Buea" },
];

type SiteSeed = [id: string, type: Site["type"], regionId: string, department: string, arrondissement: string, healthDistrict: string, city: string, lat: number, lng: number];
const SITES: SiteSeed[] = [
  ["CE-NC", "national_centre", "CE", "Mfoundi", "Yaoundé III", "Efoulan", "Yaoundé", 3.835, 11.505],
  ["CE-RC", "regional_centre", "CE", "Mfoundi", "Yaoundé I", "Djoungolo", "Yaoundé", 3.885, 11.52],
  ["CE-H01", "hospital_bank", "CE", "Mfoundi", "Yaoundé II", "Cité Verte", "Yaoundé", 3.882, 11.497],
  ["CE-H02", "hospital_bank", "CE", "Mfoundi", "Yaoundé VI", "Biyem-Assi", "Yaoundé", 3.835, 11.48],
  ["CE-H03", "hospital_bank", "CE", "Mfoundi", "Yaoundé IV", "Nkolndongo", "Yaoundé", 3.84, 11.535],
  ["CE-H04", "hospital_bank", "CE", "Mfoundi", "Yaoundé V", "Djoungolo", "Yaoundé", 3.89, 11.545],
  ["CE-H05", "hospital_bank", "CE", "Mfoundi", "Yaoundé VII", "Nkolbisson", "Yaoundé", 3.87, 11.45],
  ["CE-D01", "depot", "CE", "Lekié", "Obala", "Obala", "Obala", 4.168, 11.533],
  ["LT-RC", "regional_centre", "LT", "Wouri", "Douala I", "Deido", "Douala", 4.06, 9.705],
  ["LT-H01", "hospital_bank", "LT", "Wouri", "Douala II", "New Bell", "Douala", 4.035, 9.71],
  ["LT-H02", "hospital_bank", "LT", "Wouri", "Douala III", "Logbaba", "Douala", 4.02, 9.75],
  ["LT-H03", "hospital_bank", "LT", "Wouri", "Douala V", "Cité des Palmiers", "Douala", 4.07, 9.75],
  ["LT-H04", "hospital_bank", "LT", "Wouri", "Douala IV", "Bonassama", "Douala", 4.07, 9.67],
  ["LT-D01", "depot", "LT", "Moungo", "Nkongsamba I", "Nkongsamba", "Nkongsamba", 4.955, 9.94],
  ["EN-RC", "regional_centre", "EN", "Diamaré", "Maroua I", "Maroua", "Maroua", 10.595, 14.32],
  ["EN-H01", "hospital_bank", "EN", "Diamaré", "Maroua II", "Maroua", "Maroua", 10.58, 14.3],
  ["OU-RC", "regional_centre", "OU", "Mifi", "Bafoussam I", "Bafoussam", "Bafoussam", 5.478, 10.418],
  ["OU-H01", "hospital_bank", "OU", "Mifi", "Bafoussam II", "Bafoussam", "Bafoussam", 5.46, 10.43],
  ["AD-RC", "regional_centre", "AD", "Vina", "Ngaoundéré I", "Ngaoundéré", "Ngaoundéré", 7.327, 13.584],
  ["AD-H01", "hospital_bank", "AD", "Vina", "Ngaoundéré II", "Ngaoundéré", "Ngaoundéré", 7.315, 13.57],
  ["ES-RC", "regional_centre", "ES", "Lom-et-Djérem", "Bertoua I", "Bertoua", "Bertoua", 4.577, 13.684],
  ["ES-H01", "hospital_bank", "ES", "Lom-et-Djérem", "Bertoua II", "Bertoua", "Bertoua", 4.56, 13.67],
  ["NO-RC", "regional_centre", "NO", "Bénoué", "Garoua I", "Garoua", "Garoua", 9.301, 13.397],
  ["NO-H01", "hospital_bank", "NO", "Bénoué", "Garoua II", "Garoua", "Garoua", 9.29, 13.41],
  ["NW-RC", "regional_centre", "NW", "Mezam", "Bamenda I", "Bamenda", "Bamenda", 5.96, 10.146],
  ["NW-H01", "hospital_bank", "NW", "Mezam", "Bamenda II", "Bamenda", "Bamenda", 5.95, 10.16],
  ["SU-RC", "regional_centre", "SU", "Mvila", "Ebolowa I", "Ebolowa", "Ebolowa", 2.9, 11.15],
  ["SU-H01", "hospital_bank", "SU", "Mvila", "Ebolowa II", "Ebolowa", "Ebolowa", 2.91, 11.16],
  ["SW-RC", "regional_centre", "SW", "Fako", "Buea", "Buea", "Buea", 4.155, 9.241],
  ["SW-H01", "hospital_bank", "SW", "Fako", "Limbe I", "Limbe", "Limbe", 4.016, 9.2],
];

const TYPE_LABEL: Record<Site["type"], string> = {
  national_centre: "Demo National Centre",
  regional_centre: "Demo Regional Centre",
  hospital_bank: "Demo Hospital Blood Bank",
  depot: "Demo Blood Depot",
};

// Demo weights only, not real Cameroon figures: replace with a published distribution.
const GROUP_WEIGHTS: Record<BloodGroup, number> = {
  "O+": 46, "A+": 24, "B+": 20, "AB+": 4, "O-": 3, "A-": 1.5, "B-": 1, "AB-": 0.5,
};

// Same "random" data on every run, so demos are repeatable.
function prng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildDemoData(now = Date.now()) {
  const rand = prng(237);
  const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
  const total = Object.values(GROUP_WEIGHTS).reduce((a, b) => a + b, 0);
  const pickGroup = (): BloodGroup => {
    let r = rand() * total;
    for (const g of BLOOD_GROUPS) if ((r -= GROUP_WEIGHTS[g]) <= 0) return g;
    return "O+";
  };

  const regions: Record<string, Region> = {};
  const sites: Record<string, Site> = {};
  const units: Record<string, Omit<BloodUnit, "id">> = {};

  for (const r of REGIONS) regions[r.id] = { name: r.name, capital: r.capital };

  // CE-H02 and LT-H03 are kept short so shortages and requests show in the demo.
  const SHORT = new Set(["CE-H02", "LT-H03"]);

  for (const [id, type, regionId, department, arrondissement, healthDistrict, city, lat, lng] of SITES) {
    const code = id.split("-")[1];
    sites[id] = {
      name: `${TYPE_LABEL[type]} ${code} — ${city}`,
      type,
      regionId,
      department,
      arrondissement,
      healthDistrict,
      city,
      lat,
      lng,
      phone: `+2376990${String(Object.keys(sites).length + 1).padStart(5, "0")}`,
    };

    const n =
      type === "national_centre" ? 80 : type === "regional_centre" ? int(35, 55) : type === "depot" ? int(4, 10) : SHORT.has(id) ? int(2, 5) : int(12, 28);

    for (let k = 1; k <= n; k++) {
      const barcode = `${id}-${String(k).padStart(4, "0")}`;
      const component: Component = rand() < 0.7 ? "whole_blood" : "red_cells";
      const collectedAt = now - int(0, 33) * DAY - int(0, 23) * 3_600_000;
      const shelf = component === "whole_blood" ? 35 : 42;
      units[barcode] = {
        barcode,
        group: pickGroup(),
        component,
        status: (type === "regional_centre" || type === "national_centre") && rand() < 0.1 ? "quarantine" : "available",
        siteId: id,
        regionId,
        collectedAt,
        expiresAt: collectedAt + shelf * DAY,
        updatedAt: now,
      };
    }
  }
  // 12 demo donors registered at the Centre regional centre. Search them by phone: 690 000 001 to 690 000 012.
  const FIRST = ["Amina", "Jean", "Brigitte", "Paul", "Clarisse", "Emmanuel", "Mireille", "Samuel", "Nadège", "Hervé", "Sandrine", "Ibrahim"];
  const LAST = ["Demo", "Exemple", "Test"];
  const donors: Record<string, Omit<Donor, "id">> = {};
  FIRST.forEach((first, i) => {
    const sex: Donor["sex"] = i % 2 === 0 ? "F" : "M";
    // Donor 2 gave 30 days ago (too recent), donor 4 is deferred, the rest can give.
    const last = i === 1 ? now - 30 * DAY : i % 3 === 0 ? null : now - int(130, 400) * DAY;
    donors[`demo-donor-${i + 1}`] = {
      code: `D-DEMO${String(i + 1).padStart(2, "0")}`,
      firstName: first,
      lastName: LAST[i % LAST.length],
      sex,
      dateOfBirth: `${1975 + int(0, 25)}-0${int(1, 9)}-1${int(0, 9)}`,
      phone: `+237690000${String(i + 1).padStart(3, "0")}`,
      group: i === 5 ? null : pickGroup(),
      lastDonationAt: last,
      deferredUntil: i === 3 ? now + 10 * DAY : null,
      deferralReason: i === 3 ? "hb" : null,
      donations: last ? int(1, 8) : 0,
      createdAt: now - 400 * DAY,
      createdBy: "demo",
      siteId: "CE-RC",
    };
  });

  return { regions, sites, units, donors };
}

// Replaces all demo data. Firestore batches hold at most 500 writes.
export async function loadDemoData(onProgress: (done: number, total: number) => void) {
  const data = buildDemoData();
  const ops: ((b: ReturnType<typeof writeBatch>) => void)[] = [];

  for (const name of ["units", "sites", "regions", "donors", "donations", "requests", "testResults"]) {
    const snap = await getDocs(collection(db, name));
    snap.forEach((d) => ops.push((b) => b.delete(d.ref)));
  }
  const put = (ref: DocumentReference, value: object) => ops.push((b) => b.set(ref, value));
  Object.entries(data.regions).forEach(([id, v]) => put(doc(db, "regions", id), v));
  Object.entries(data.sites).forEach(([id, v]) => put(doc(db, "sites", id), v));
  Object.entries(data.units).forEach(([id, v]) => put(doc(db, "units", id), v));
  Object.entries(data.donors).forEach(([id, v]) => put(doc(db, "donors", id), v));

  for (let i = 0; i < ops.length; i += 450) {
    const batch = writeBatch(db);
    ops.slice(i, i + 450).forEach((op) => op(batch));
    await batch.commit();
    onProgress(Math.min(i + 450, ops.length), ops.length);
  }
  return { sites: Object.keys(data.sites).length, units: Object.keys(data.units).length };
}
