import type { FirestoreError, QueryDocumentSnapshot, QuerySnapshot } from "firebase/firestore";
import { firebase } from "../auth/session";
import type { AppUser } from "../domain/types";
import type { UserScopeInput } from "../domain/validate";
import type { Unsubscribe } from "./facilities";

/** All user profiles. Firestore rules allow this for administrators and auditors only. */
export function watchUsers(onData: (list: AppUser[]) => void, onError?: (e: Error) => void): Unsubscribe {
  let stop: Unsubscribe | null = null;
  let cancelled = false;
  void (async () => {
    const fb = await firebase();
    const { collection, onSnapshot, orderBy, query } = await import("firebase/firestore");
    if (cancelled) return;
    stop = onSnapshot(
      query(collection(fb.db, "users"), orderBy("displayName")),
      (snap: QuerySnapshot) => onData(snap.docs.map((d: QueryDocumentSnapshot) => ({ ...(d.data() as Omit<AppUser, "uid">), uid: d.id }))),
      (err: FirestoreError) => onError?.(err),
    );
  })();
  return () => {
    cancelled = true;
    stop?.();
  };
}

/** Administrator sets role, scope and activation. Scope fields that do not apply are cleared. */
export async function updateUserAccess(uid: string, input: UserScopeInput): Promise<void> {
  const fb = await firebase();
  const { doc, serverTimestamp, updateDoc } = await import("firebase/firestore");
  const role = input.role;
  await updateDoc(doc(fb.db, "users", uid), {
    role,
    facilityId: role === "facility_user" ? input.facilityId : null,
    regions: role === "facility_user" || role === "administrator" ? [] : input.regions,
    active: input.active,
    updatedAt: serverTimestamp(),
  });
}
