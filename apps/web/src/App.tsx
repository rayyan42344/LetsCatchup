import { lazy, Suspense, type ReactNode } from "react";
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from "react-router";
import { AppShell } from "./components/AppShell";
import { Spinner } from "./components/ui";
import { useSession } from "./lib/session";
import CardEditor from "./routes/CardEditor";
import Contact from "./routes/Contact";
import Explore from "./routes/Explore";
import Home from "./routes/Home";
import Me from "./routes/Me";
import Menu from "./routes/Menu";
import MomentNew from "./routes/MomentNew";
import Onboarding from "./routes/Onboarding";
import Paper from "./routes/Paper";
import Privacy from "./routes/Privacy";
import PublicProfile from "./routes/PublicProfile";
import Requests from "./routes/Requests";
import Save from "./routes/Save";
import Saved from "./routes/Saved";
import SignIn from "./routes/SignIn";
import Wallet from "./routes/Wallet";
import Welcome from "./routes/Welcome";

// The camera scanner and QR drawing pull in their own libraries, so they load on first use.
const Scan = lazy(() => import("./routes/Scan"));
const MyQR = lazy(() => import("./routes/MyQR"));

function Loading() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <Spinner />
    </div>
  );
}

/** Signed out goes to sign-in (and comes back after); signed in without a profile goes to onboarding. */
function Guard({ needProfile = true, children }: { needProfile?: boolean; children?: ReactNode }) {
  const { loading, user, profile } = useSession();
  const loc = useLocation();
  if (loading) return <Loading />;
  if (!user) return <Navigate to={`/signin?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (needProfile && !profile) return <Navigate to="/onboarding" replace />;
  return <Suspense fallback={<Loading />}>{children ?? <Outlet />}</Suspense>;
}

function Start() {
  const { loading, user, profile } = useSession();
  if (loading) return <Loading />;
  if (!user) return <Welcome />;
  return <Navigate to={profile ? "/home" : "/onboarding"} replace />;
}

function Page() {
  return (
    <div className="mx-auto min-h-dvh max-w-[480px] bg-white">
      <Outlet />
    </div>
  );
}

const router = createBrowserRouter([
  { path: "/", element: <Start /> },
  { path: "/signin", element: <SignIn /> },
  { path: "/onboarding", element: <Guard needProfile={false}><Onboarding /></Guard> },
  {
    element: <Guard />,
    children: [
      {
        element: <AppShell />,
        children: [
          { path: "/home", element: <Home /> },
          { path: "/explore", element: <Explore /> },
          { path: "/wallet", element: <Wallet /> },
          { path: "/wallet/:id", element: <Contact /> },
          { path: "/me", element: <Me /> },
          { path: "/p/:username", element: <PublicProfile /> },
          { path: "/requests", element: <Requests /> },
        ],
      },
      { path: "/scan", element: <Scan /> },
      { path: "/me/qr", element: <MyQR /> },
      {
        element: <Page />,
        children: [
          { path: "/saved/:id", element: <Saved /> },
          { path: "/moment/:id", element: <MomentNew /> },
          { path: "/paper", element: <Paper /> },
          { path: "/save", element: <Save /> },
          { path: "/me/card", element: <CardEditor /> },
          { path: "/me/privacy", element: <Privacy /> },
          { path: "/me/menu", element: <Menu /> },
        ],
      },
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
