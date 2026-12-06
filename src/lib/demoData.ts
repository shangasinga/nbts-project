import { collection, doc, getDocs, writeBatch, type DocumentReference } from "firebase/firestore";
import { db } from "./firebase";
import { BLOOD_GROUPS, DAY, type BloodGroup, type BloodUnit, type Component, type Donor, type Region, type Site } from "../types/domain";

// Demo data for the prototype: real regions and capitals, made-up sites and stock.
// Never shows a real hospital's name next to invented numbers.

const REGIONS: { id: string; name: string; capital: string; lat: number; lng: number; sites: number }[] = [
  { id: "CE", name: "Centre", capital: "Yaoundé", lat: 3.848, lng: 11.502, sites: 5 },
  { id: "LT", name: "Littoral", capital: "Douala", lat: 4.051, lng: 9.768, sites: 5 },
  { id: "EN", name: "Far North", capital: "Maroua", lat: 10.591, lng: 14.316, sites: 3 },
  { id: "OU", name: "West", capital: "Bafoussam", lat: 5.478, lng: 10.418, sites: 3 },
  { id: "AD", name: "Adamawa", capital: "Ngaoundéré", lat: 7.327, lng: 13.584, sites: 2 },
  { id: "ES", name: "East", capital: "Bertoua", lat: 4.577, lng: 13.684, sites: 2 },
  { id: "NO", name: "North", capital: "Garoua", lat: 9.301, lng: 13.397, sites: 2 },
  { id: "NW", name: "Northwest", capital: "Bamenda", lat: 5.96, lng: 10.146, sites: 2 },
  { id: "SU", name: "South", capital: "Ebolowa", lat: 2.9, lng: 11.15, sites: 2 },
  { id: "SW", name: "Southwest", capital: "Buea", lat: 4.155, lng: 9.241, sites: 2 },
];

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

  for (const r of REGIONS) {
    regions[r.id] = { name: r.name, capital: r.capital };

    const ids: { id: string; type: Site["type"]; name: string }[] = [];
    if (r.id === "CE") ids.push({ id: "CE-NC", type: "national_centre", name: "Demo National Centre — Yaoundé" });
    ids.push({ id: `${r.id}-RC`, type: "regional_centre", name: `Demo Regional Centre — ${r.capital}` });
    for (let i = 1; ids.length < r.sites; i++) {
      ids.push({ id: `${r.id}-H0${i}`, type: "hospital", name: `Demo Hospital ${r.id}-0${i} — ${r.capital}` });
    }

    ids.forEach((s, idx) => {
      sites[s.id] = {
        name: s.name,
        type: s.type,
        regionId: r.id,
        city: r.capital,
        lat: r.lat + (rand() - 0.5) * 0.06,
        lng: r.lng + (rand() - 0.5) * 0.06,
      };

      // Centres hold more; every third hospital is short so alerts show in the demo.
      const n =
        s.type === "national_centre" ? 70 : s.type === "regional_centre" ? int(35, 55) : idx % 3 === 0 ? int(2, 6) : int(12, 28);

      for (let k = 1; k <= n; k++) {
        const barcode = `${s.id}-${String(k).padStart(4, "0")}`;
        const component: Component = rand() < 0.7 ? "whole_blood" : "red_cells";
        const collectedAt = now - int(0, 33) * DAY - int(0, 23) * 3_600_000;
        const shelf = component === "whole_blood" ? 35 : 42;
        units[barcode] = {
          barcode,
          group: pickGroup(),
          component,
          status: s.type !== "hospital" && rand() < 0.1 ? "quarantine" : "available",
          siteId: s.id,
          regionId: r.id,
          collectedAt,
          expiresAt: collectedAt + shelf * DAY,
          updatedAt: now,
        };
      }
    });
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

  for (const name of ["units", "sites", "regions", "donors", "donations"]) {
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
