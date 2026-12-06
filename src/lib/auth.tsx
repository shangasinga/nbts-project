import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "./firebase";
import { UserProfile } from "../types/user";

// "View as": a national admin can show any role's screens with one login (for demos).
// Security is unchanged: Firestore rules still check the real role, and admins may do everything.
export type ViewAs = { role: UserProfile["role"]; siteId: string | null } | null;

type AuthState =
  | { status: "loading" }
  | { status: "signed_out" }
  | { status: "pending"; user: User } // signed in, but no valid profile yet
  | { status: "ready"; user: User; profile: UserProfile; realProfile: UserProfile };

type AuthContextValue = AuthState & {
  logout: () => Promise<void>;
  viewAs: ViewAs;
  setViewAs: (v: ViewAs) => void;
};

const AuthContext = createContext<AuthContextValue>(null as never);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<
    { status: "loading" } | { status: "signed_out" } | { status: "pending"; user: User } | { status: "ready"; user: User; profile: UserProfile }
  >({ status: "loading" });
  const [viewAs, setViewAsState] = useState<ViewAs>(() => {
    try {
      return JSON.parse(localStorage.getItem("viewAs") ?? "null");
    } catch {
      return null;
    }
  });
  const setViewAs = (v: ViewAs) => {
    setViewAsState(v);
    try {
      localStorage.setItem("viewAs", JSON.stringify(v));
    } catch {
      /* storage unavailable: keep in memory */
    }
  };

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

  let value: AuthState;
  if (state.status === "ready") {
    const isAdmin = state.profile.role === "national_admin";
    const effective = isAdmin && viewAs ? { ...state.profile, role: viewAs.role, siteId: viewAs.siteId } : state.profile;
    value = { status: "ready", user: state.user, profile: effective, realProfile: state.profile };
  } else {
    value = state;
  }

  return (
    <AuthContext.Provider value={{ ...value, logout: () => signOut(auth), viewAs, setViewAs }}>{children}</AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
