import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { useAuth } from "./lib/auth";
import { Login } from "./pages/Login";
import { Pending } from "./pages/Pending";
import { RoleHome } from "./pages/RoleHome";

export default function App() {
  const auth = useAuth();

  if (auth.status === "loading") {
    return <div className="grid h-full place-items-center text-slate-500">…</div>;
  }

  return (
    <Layout>
      <Routes>
        {auth.status === "signed_out" && <Route path="*" element={<Login />} />}
        {auth.status === "pending" && <Route path="*" element={<Pending uid={auth.user.uid} />} />}
        {auth.status === "ready" && (
          <>
            <Route path="/" element={<RoleHome profile={auth.profile} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </>
        )}
      </Routes>
    </Layout>
  );
}
