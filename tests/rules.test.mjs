// Firestore security rule tests. Run with: npm run test:rules
// (starts the Firestore emulator, runs these tests, then stops it).
import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, it } from "node:test";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import { collection, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";

let env;

const profile = (uid, extra = {}) => ({
  uid,
  email: `${uid}@example.test`,
  displayName: uid,
  role: null,
  facilityId: null,
  regions: [],
  active: false,
  ...extra,
});

const facility = (extra = {}) => ({
  name: "Hôpital Test A",
  type: "district_hospital",
  region: "Centre",
  department: "Mfoundi",
  healthDistrict: "Biyem-Assi",
  connectivity: "online",
  reportingViaFacilityId: null,
  reportingIntervalDays: 1,
  active: true,
  ...extra,
});

const as = (uid) => env.authenticatedContext(uid, { email: `${uid}@example.test` }).firestore();

before(async () => {
  // `firebase emulators:exec` sets FIRESTORE_EMULATOR_HOST to the port in firebase.json.
  const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080").split(":");
  env = await initializeTestEnvironment({
    projectId: "demo-nbts-rules",
    firestore: { rules: readFileSync("firestore.rules", "utf8"), host, port: Number(port) },
  });
});

after(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "users/admin"), profile("admin", { role: "administrator", active: true }));
    await setDoc(doc(db, "users/fac"), profile("fac", { role: "facility_user", facilityId: "f1", active: true }));
    await setDoc(doc(db, "users/pending"), profile("pending"));
    await setDoc(doc(db, "facilities/f1"), facility());
  });
});

describe("users", () => {
  it("a new account can create its own empty, inactive profile", async () => {
    await assertSucceeds(
      setDoc(doc(as("newbie"), "users/newbie"), {
        ...profile("newbie"),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it("a new account cannot give itself a role", async () => {
    await assertFails(
      setDoc(doc(as("sneaky"), "users/sneaky"), {
        ...profile("sneaky", { role: "administrator", active: true }),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it("a user cannot change their own role", async () => {
    await assertFails(updateDoc(doc(as("fac"), "users/fac"), { role: "administrator", updatedAt: serverTimestamp() }));
  });

  it("a user can change their own display name", async () => {
    await assertSucceeds(updateDoc(doc(as("fac"), "users/fac"), { displayName: "Dr Test", updatedAt: serverTimestamp() }));
  });

  it("an administrator can assign a role and scope", async () => {
    await assertSucceeds(
      updateDoc(doc(as("admin"), "users/pending"), {
        role: "regional_reporter",
        regions: ["Centre"],
        facilityId: null,
        active: true,
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it("a regional reporter must have at least one region", async () => {
    await assertFails(
      updateDoc(doc(as("admin"), "users/pending"), {
        role: "regional_reporter",
        regions: [],
        active: true,
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it("an account cannot be active without a role", async () => {
    await assertFails(updateDoc(doc(as("admin"), "users/pending"), { active: true, updatedAt: serverTimestamp() }));
  });

  it("an administrator cannot deactivate themselves", async () => {
    await assertFails(updateDoc(doc(as("admin"), "users/admin"), { active: false, updatedAt: serverTimestamp() }));
  });

  it("only administrators and auditors can list users", async () => {
    await assertSucceeds(getDocs(collection(as("admin"), "users")));
    await assertFails(getDocs(collection(as("fac"), "users")));
  });

  it("a user can read their own profile but not someone else's", async () => {
    await assertSucceeds(getDoc(doc(as("pending"), "users/pending")));
    await assertFails(getDoc(doc(as("pending"), "users/admin")));
  });
});

describe("facilities", () => {
  it("active users can read the registry; pending accounts cannot", async () => {
    await assertSucceeds(getDoc(doc(as("fac"), "facilities/f1")));
    await assertFails(getDoc(doc(as("pending"), "facilities/f1")));
  });

  it("only administrators can add facilities", async () => {
    const data = { ...facility({ name: "Centre de Santé Test" }), lastReportedAt: null, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
    await assertSucceeds(setDoc(doc(as("admin"), "facilities/f2"), data));
    await assertFails(setDoc(doc(as("fac"), "facilities/f3"), data));
  });

  it("an offline facility must name an existing hospital that enters its reports", async () => {
    const base = { lastReportedAt: null, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
    await assertFails(
      setDoc(doc(as("admin"), "facilities/f4"), { ...facility({ connectivity: "offline_template", reportingViaFacilityId: "nope" }), ...base }),
    );
    await assertSucceeds(
      setDoc(doc(as("admin"), "facilities/f5"), { ...facility({ connectivity: "offline_template", reportingViaFacilityId: "f1" }), ...base }),
    );
  });

  it("administrators cannot edit the last-reported date by hand", async () => {
    await assertFails(
      updateDoc(doc(as("admin"), "facilities/f1"), { lastReportedAt: serverTimestamp(), updatedAt: serverTimestamp() }),
    );
  });
});

describe("closed collections", () => {
  it("collections from later steps are closed", async () => {
    await assertFails(getDocs(collection(as("admin"), "allocations")));
    await assertFails(setDoc(doc(as("admin"), "auditLog/x"), { a: 1 }));
  });
});
