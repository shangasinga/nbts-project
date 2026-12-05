import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "./firebase";
import { UserProfile } from "../types/user";

type AuthState =
  | { status: "loading" }
  | { status: "signed_out" }
  | { status: "pending"; user: User } // signed in, but no valid profile yet
  | { status: "ready"; user: User; profile: UserProfile };

const AuthContext = createContext<AuthState & { logout: () => Promise<void> }>(null as never);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading" });

  useEffect(() => {
    let stopProfile: (() => void) | undefined;

    const stopAuth = onAuthStateChanged(auth, (user) => {
      stopProfile?.();
      if (!user) {
        setState({ status: "signed_out" });
        return;
      }
      // Listen to the profile so a role given by the admin applies without re-login.
      stopProfile = onSnapshot(
        doc(db, "users", user.uid),
        (snap) => {
          const parsed = UserProfile.safeParse(snap.data());
          setState(parsed.success ? { status: "ready", user, profile: parsed.data } : { status: "pending", user });
        },
        () => setState({ status: "pending", user }),
      );
    });

    return () => {
      stopProfile?.();
      stopAuth();
    };
  }, []);

  return <AuthContext.Provider value={{ ...state, logout: () => signOut(auth) }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
