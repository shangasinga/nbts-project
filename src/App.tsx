import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { Drop } from "./components/Wordmark";
import { useAuth } from "./lib/auth";
import { Login } from "./pages/Login";
import { Pending } from "./pages/Pending";
import { RoleHome } from "./pages/RoleHome";

export default function App() {
  const auth = useAuth();

  if (auth.status === "loading") {
    return (
      <div className="grid h-full place-items-center">
        <Drop className="h-8 w-8 animate-pulse text-plasma motion-reduce:animate-none" />
      </div>
    );
  }

  // The sign-in screen has its own full-page layout.
  if (auth.status === "signed_out") return <Login />;

  return (
    <Layout>
      <Routes>
        {auth.status === "pending" ? (
          <Route path="*" element={<Pending uid={auth.user.uid} />} />
        ) : (
          <>
            <Route path="/" element={<RoleHome profile={auth.profile} uid={auth.user.uid} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </>
        )}
      </Routes>
    </Layout>
  );
}
