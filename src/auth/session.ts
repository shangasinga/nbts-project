/**
 * Sign-in state for the whole app.
 *
 * A Firebase Auth account alone grants nothing. Every account has a profile in
 * users/{uid}; new profiles start inactive with no role, and an administrator
 * assigns the role and scope. Firestore rules read the same profile.
 */
import type { User } from "firebase/auth";
import type { DocumentSnapshot, FirestoreError } from "firebase/firestore";
import type { AppUser } from "../domain/types";

type Fb = typeof import("../lib/firebase");

export type SessionState =
  | { kind: "loading" }
  | { kind: "unconfigured"; message: string }
  | { kind: "signed_out" }
  | { kind: "pending"; email: string; uid: string; profile: AppUser | null }
  | { kind: "active"; profile: AppUser };

type Listener = (s: SessionState) => void;

let state: SessionState = { kind: "loading" };
const listeners = new Set<Listener>();
let fbPromise: Promise<Fb> | null = null;
let stopProfile: (() => void) | null = null;
/** Name typed on the sign-up form, used when the profile is first created. */
let nameForNewProfile: string | null = null;

function set(next: SessionState): void {
  state = next;
  listeners.forEach((l) => l(state));
}

export function getSession(): SessionState {
  return state;
}

export function onSession(l: Listener): () => void {
  listeners.add(l);
  l(state);
  return () => listeners.delete(l);
}

export function firebase(): Promise<Fb> {
  if (!fbPromise) fbPromise = import("../lib/firebase");
  return fbPromise;
}

export async function startSession(): Promise<void> {
  let fb: Fb;
  try {
    fb = await firebase();
  } catch (err) {
    set({ kind: "unconfigured", message: err instanceof Error ? err.message : String(err) });
    return;
  }
  const { onAuthStateChanged } = await import("firebase/auth");
  onAuthStateChanged(fb.auth, (user: User | null) => {
    stopProfile?.();
    stopProfile = null;
    if (!user) {
      set({ kind: "signed_out" });
      return;
    }
    void watchProfile(fb, user);
  });
}

async function watchProfile(fb: Fb, user: User): Promise<void> {
  const { doc, onSnapshot, setDoc, serverTimestamp } = await import("firebase/firestore");
  const ref = doc(fb.db, "users", user.uid);
  const email = user.email ?? "";

  stopProfile = onSnapshot(
    ref,
    { includeMetadataChanges: true },
    (snap: DocumentSnapshot) => {
      if (!snap.exists()) {
        // Only create once the server has confirmed there is no profile,
        // so an offline cache miss never overwrites a real one.
        if (!snap.metadata.fromCache) {
          void setDoc(ref, {
            uid: user.uid,
            email,
            displayName: (nameForNewProfile ?? user.displayName ?? email.split("@")[0] ?? "").trim(),
            role: null,
            facilityId: null,
            regions: [],
            active: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }).catch((err: unknown) => console.error("[session] could not create profile", err));
          nameForNewProfile = null;
        }
        if (state.kind !== "pending") set({ kind: "pending", email, uid: user.uid, profile: null });
        return;
      }
      const profile = { ...(snap.data() as Omit<AppUser, "uid">), uid: user.uid } as AppUser;
      if (profile.active && profile.role) set({ kind: "active", profile });
      else set({ kind: "pending", email, uid: user.uid, profile });
    },
    (err: FirestoreError) => {
      console.error("[session] profile listener failed", err);
      set({ kind: "pending", email, uid: user.uid, profile: null });
    },
  );
}

/* ---------- Actions used by the sign-in page ---------- */

export async function signIn(email: string, password: string): Promise<void> {
  const fb = await firebase();
  const { signInWithEmailAndPassword } = await import("firebase/auth");
  await signInWithEmailAndPassword(fb.auth, email.trim(), password);
}

export async function register(name: string, email: string, password: string): Promise<void> {
  const fb = await firebase();
  const { createUserWithEmailAndPassword, updateProfile } = await import("firebase/auth");
  nameForNewProfile = name.trim();
  const cred = await createUserWithEmailAndPassword(fb.auth, email.trim(), password);
  await updateProfile(cred.user, { displayName: name.trim() });
}

export async function resetPassword(email: string): Promise<void> {
  const fb = await firebase();
  const { sendPasswordResetEmail } = await import("firebase/auth");
  await sendPasswordResetEmail(fb.auth, email.trim());
}

export async function signOut(): Promise<void> {
  const fb = await firebase();
  const { signOut: fbSignOut } = await import("firebase/auth");
  await fbSignOut(fb.auth);
}

/** Plain-language messages for common Firebase Auth errors. */
export function authMessage(err: unknown): string {
  const code = typeof err === "object" && err && "code" in err ? String((err as { code: unknown }).code) : "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Email or password is incorrect.";
    case "auth/email-already-in-use":
      return "An account already exists for this email. Sign in instead.";
    case "auth/weak-password":
      return "Use a password of at least 8 characters.";
    case "auth/invalid-email":
      return "Enter a valid email address.";
    case "auth/too-many-requests":
      return "Too many attempts. Wait a few minutes and try again.";
    case "auth/network-request-failed":
      return "No connection. Check your internet and try again.";
    default:
      return "Something went wrong. Try again.";
  }
}
