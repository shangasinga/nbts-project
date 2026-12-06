import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { Drop } from "./components/Wordmark";
import { useAuth } from "./lib/auth";
import { Login } from "./pages/Login";
import { Pending } from "./pages/Pending";
import { RoleHome } from "./pages/RoleHome";
import { Donate } from "./pages/Donate";
import { Tests } from "./pages/Tests";
import { NewRequestForm, RequestDetail, RequestsHome } from "./pages/Requests";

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

  if (auth.status === "pending") {
    return (
      <Layout>
        <Pending uid={auth.user.uid} />
      </Layout>
    );
  }

  const { profile, user } = auth;
  const canDonate = profile.role === "regional_staff" && profile.siteId;
  const atSite = profile.role !== "national_admin" && profile.siteId;

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<RoleHome profile={profile} uid={user.uid} />} />
        {canDonate && <Route path="/donate" element={<Donate siteId={profile.siteId!} uid={user.uid} />} />}
        {atSite && <Route path="/requests" element={<RequestsHome siteId={profile.siteId!} />} />}
        {atSite && <Route path="/requests/new" element={<NewRequestForm siteId={profile.siteId!} uid={user.uid} />} />}
        {atSite && <Route path="/requests/:id" element={<RequestDetail siteId={profile.siteId!} uid={user.uid} />} />}
        {canDonate && <Route path="/tests" element={<Tests siteId={profile.siteId!} uid={user.uid} />} />}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
