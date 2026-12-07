import type { FirestoreError, QueryDocumentSnapshot, QuerySnapshot } from "firebase/firestore";
import { firebase } from "../auth/session";
import type { Facility, FacilityInput } from "../domain/types";

export type Unsubscribe = () => void;

/** Live list of facilities, sorted by name. Served from the offline cache when needed. */
export function watchFacilities(onData: (list: Facility[]) => void, onError?: (e: Error) => void): Unsubscribe {
  let stop: Unsubscribe | null = null;
  let cancelled = false;
  void (async () => {
    const fb = await firebase();
    const { collection, onSnapshot, orderBy, query } = await import("firebase/firestore");
    if (cancelled) return;
    stop = onSnapshot(
      query(collection(fb.db, "facilities"), orderBy("name")),
      (snap: QuerySnapshot) => onData(snap.docs.map((d: QueryDocumentSnapshot) => ({ ...(d.data() as Omit<Facility, "id">), id: d.id }))),
      (err: FirestoreError) => onError?.(err),
    );
  })();
  return () => {
    cancelled = true;
    stop?.();
  };
}

function clean(input: FacilityInput): FacilityInput {
  return {
    ...input,
    name: input.name.trim(),
    department: input.department.trim(),
    healthDistrict: input.healthDistrict.trim(),
    reportingViaFacilityId: input.connectivity === "offline_template" ? input.reportingViaFacilityId : null,
  };
}

export async function createFacility(input: FacilityInput): Promise<string> {
  const fb = await firebase();
  const { addDoc, collection, serverTimestamp } = await import("firebase/firestore");
  const ref = await addDoc(collection(fb.db, "facilities"), {
    ...clean(input),
    lastReportedAt: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateFacility(id: string, input: FacilityInput): Promise<void> {
  const fb = await firebase();
  const { doc, serverTimestamp, updateDoc } = await import("firebase/firestore");
  await updateDoc(doc(fb.db, "facilities", id), { ...clean(input), updatedAt: serverTimestamp() });
}
