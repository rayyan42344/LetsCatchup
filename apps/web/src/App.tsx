import { lazy, Suspense, type ReactNode } from "react";
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from "react-router";
import { AppShell, useLaptopWidth } from "./components/AppShell";
import { DesktopNav } from "./components/DesktopNav";
import { WideIntro } from "./components/WideIntro";
import { RouteError } from "./components/RouteError";
import { Spinner } from "./components/ui";
import { useSession } from "./lib/session";
import Contact from "./routes/Contact";
import Explore, { EventPage } from "./routes/Explore";
import Home from "./routes/Home";
import Me from "./routes/Me";
import Follows from "./routes/Follows";
import Onboarding from "./routes/Onboarding";
import Paper from "./routes/Paper";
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
// Screens used less often load on first visit, which keeps the first load small on market Wi-Fi.
const CardEditor = lazy(() => import("./routes/CardEditor"));
const Menu = lazy(() => import("./routes/Menu"));
const Privacy = lazy(() => import("./routes/Privacy"));
const MomentNew = lazy(() => import("./routes/MomentNew"));
const PrintCard = lazy(() => import("./routes/PrintCard"));
const PostNew = lazy(() => import("./routes/PostNew"));
const Settings = lazy(() => import("./routes/Settings"));
const AdminReports = lazy(() => import("./routes/Settings").then((m) => ({ default: m.AdminReports })));
const Activity = lazy(() => import("./routes/Activity").then((m) => ({ default: m.Activity })));
const SharedWithMe = lazy(() => import("./routes/Activity").then((m) => ({ default: m.SharedWithMe })));
const OrderNew = lazy(() => import("./routes/Order").then((m) => ({ default: m.OrderNew })));
const PartnerNew = lazy(() => import("./routes/Order").then((m) => ({ default: m.PartnerNew })));
const Orders = lazy(() => import("./routes/Orders").then((m) => ({ default: m.Orders })));
const OrderThread = lazy(() => import("./routes/Orders").then((m) => ({ default: m.OrderThread })));
const Messages = lazy(() => import("./routes/Messages").then((m) => ({ default: m.Messages })));
const ChatThread = lazy(() => import("./routes/Messages").then((m) => ({ default: m.ChatThread })));
const NewChat = lazy(() => import("./routes/Messages").then((m) => ({ default: m.NewChat })));
const MetList = lazy(() => import("./routes/Messages").then((m) => ({ default: m.MetList })));
const PrivacyPolicy = lazy(() => import("./routes/Legal").then((m) => ({ default: m.PrivacyPolicy })));
const Terms = lazy(() => import("./routes/Legal").then((m) => ({ default: m.Terms })));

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

/** A screen of its own without the phone's bottom tabs. On a laptop it keeps the side menu. */
function Page() {
  const width = useLaptopWidth();
  return (
    <div className="mx-auto min-h-dvh max-w-[480px] bg-white lg:max-w-none lg:ps-[244px]">
      <DesktopNav />
      <div className={`lg:mx-auto lg:px-4 ${width}`}>
        <Outlet />
      </div>
    </div>
  );
}

/** Pages anyone can open, signed in or not. Actions inside them ask for sign-in when needed. */
function Open({ children }: { children?: ReactNode }) {
  return <Suspense fallback={<Loading />}>{children ?? <Outlet />}</Suspense>;
}

const routes = [
  { path: "/", element: <><WideIntro /><Start /></> },
  { path: "/signin", element: <><WideIntro /><SignIn /></> },
  { path: "/legal/privacy", element: <Open><PrivacyPolicy /></Open> },
  { path: "/legal/terms", element: <Open><Terms /></Open> },
  // A new business can fill in its page first and sign in at the end to save it.
  { path: "/onboarding", element: <><WideIntro /><Open><Onboarding /></Open></> },
  { path: "/scan", element: <Open><Scan /></Open> },
  {
    element: <AppShell />,
    children: [
      { path: "/home", element: <Home />, handle: { width: "wide" } },
      { path: "/explore", element: <Explore />, handle: { width: "wide" } },
      { path: "/events/:name", element: <EventPage /> },
      { path: "/p/:username", element: <PublicProfile />, handle: { width: "profile" } },
      {
        element: <Guard />,
        children: [
          { path: "/wallet", element: <Wallet /> },
          { path: "/wallet/:id", element: <Contact /> },
          { path: "/me", element: <Me />, handle: { width: "profile" } },
          { path: "/requests", element: <Requests /> },
          { path: "/activity", element: <Activity /> },
          { path: "/orders", element: <Orders /> },
          { path: "/messages", element: <Messages /> },
        ],
      },
    ],
  },
  {
    element: <Page />,
    children: [{ path: "/save", element: <Save /> }],
  },
  {
    element: <Guard />,
    children: [
      { path: "/me/qr", element: <MyQR /> },
      {
        element: <Page />,
        children: [
          { path: "/me/follows", element: <Follows /> },
          { path: "/saved/:id", element: <Saved /> },
          { path: "/moment/:id", element: <MomentNew /> },
          { path: "/paper", element: <Paper /> },
          { path: "/me/card", element: <CardEditor /> },
          { path: "/me/privacy", element: <Privacy /> },
          { path: "/me/menu", element: <Menu /> },
          { path: "/me/shared", element: <SharedWithMe /> },
          { path: "/me/settings", element: <Settings /> },
          { path: "/me/print", element: <PrintCard /> },
          { path: "/admin/reports", element: <AdminReports /> },
          { path: "/order/:username", element: <OrderNew /> },
          { path: "/partner/:username", element: <PartnerNew /> },
          { path: "/orders/:id", element: <OrderThread /> },
          { path: "/messages/new", element: <NewChat /> },
          { path: "/messages/:id", element: <ChatThread /> },
          { path: "/me/met", element: <MetList /> },
          { path: "/post/new", element: <PostNew /> },
        ],
      },
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
];

// Every screen falls back to a friendly error page with a Reload button, never the raw router error.
const router = createBrowserRouter([{ errorElement: <RouteError />, children: routes }]);

export default function App() {
  return <RouterProvider router={router} />;
}
