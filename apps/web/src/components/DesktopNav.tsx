import { NavLink, Link, useLocation } from "react-router";
import { useSession } from "../lib/session";
import { useUnread } from "../lib/unread";
import { useChatUnread } from "../lib/chats";
import { useWide } from "../lib/wide";
import { Icon, type IconName } from "./Icon";
import { QrImage } from "./QrImage";

/** Width of the laptop side menu. Pages offset their content by the same amount (lg:ps-[244px]). */
export const SIDE_W = 244;

const ITEMS: { to: string; label: string; icon: IconName; member?: boolean }[] = [
  { to: "/home", label: "Home", icon: "home" },
  { to: "/explore", label: "Explore", icon: "explore" },
  { to: "/scan", label: "Scan", icon: "scan" },
  { to: "/wallet", label: "Network", icon: "people", member: true },
  { to: "/messages", label: "Messages", icon: "chat", member: true },
  { to: "/activity", label: "Activity", icon: "bell", member: true },
  { to: "/me", label: "Profile", icon: "user", member: true },
];

/**
 * The menu down the left side on a laptop (1024px and wider), in place of the phone's bottom tabs.
 * Hidden on phones and tablets, so their layout stays exactly as it was.
 */
export function DesktopNav() {
  const wide = useWide();
  return wide ? <SideMenu /> : null;
}

function UnreadCount({ chats = false }: { chats?: boolean }) {
  const activity = useUnread();
  const chat = useChatUnread();
  const n = (chats ? chat.data : activity.data) ?? 0;
  if (n <= 0) return null;
  return (
    <span className="min-w-5 rounded-full bg-love px-1.5 text-center text-xs font-bold leading-5 text-white">
      {n > 99 ? "99+" : n}
      <span className="sr-only"> new</span>
    </span>
  );
}

function SideMenu() {
  const { user, profile, loading } = useSession();
  const loc = useLocation();
  const member = !!user && !!profile;
  const here = `${location.origin}${loc.pathname}`;
  return (
    <aside aria-label="Main menu" className="fixed inset-y-0 start-0 z-30 hidden w-[244px] flex-col border-e-[0.5px] border-line bg-white px-3 pb-5 pt-7 lg:flex">
      <Link to="/home" className="mb-6 px-3" aria-label="LetsCatchup home">
        <img src="/brand/lockup-light.svg" alt="LetsCatchup" className="block h-[28px] w-auto" />
      </Link>
      <nav aria-label="Main">
        <ul className="flex flex-col gap-1">
          {ITEMS.filter((i) => member || !i.member).map((i) => (
            <li key={i.to}>
              <NavLink
                to={i.to}
                end={i.to === "/me"}
                className={({ isActive }) =>
                  `relative flex h-12 items-center gap-4 rounded-xl px-3 text-[15px] transition-colors hover:bg-fill ${isActive ? "font-bold" : "font-medium"}`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon name={i.icon} size={26} filled={isActive} />
                    <span className="flex-1">{i.label}</span>
                    {i.to === "/activity" && <UnreadCount />}
                    {i.to === "/messages" && <UnreadCount chats />}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      {loading ? (
        <div className="mt-4 h-11" aria-hidden />
      ) : member ? (
        <Link to="/post/new" className="btn-primary mt-4 w-full">
          <Icon name="plus" size={20} />
          {profile.kind === "personal" ? "Share an experience" : "New post"}
        </Link>
      ) : (
        <div className="mt-4 flex flex-col gap-2">
          <Link to={`/signin?next=${encodeURIComponent(loc.pathname)}`} className="btn-primary w-full">
            Sign in
          </Link>
          <Link to={`/signin?new=1&next=${encodeURIComponent(loc.pathname)}`} className="btn-secondary w-full">
            Create account
          </Link>
        </div>
      )}

      <div className="mt-auto flex flex-col gap-3">
        <div className="flex items-center gap-3 rounded-2xl bg-wash p-3">
          <span className="shrink-0 rounded-lg bg-white p-1">
            <QrImage url={here} size={64} label="QR code to open this page on your phone" />
          </span>
          <span className="text-xs leading-4 text-muted">
            <b className="block text-[13px] text-ink">Best on your phone</b>
            Scan to open this page there, then add it to your Home Screen.
          </span>
        </div>
        {member && (
          <NavLink
            to="/me/settings"
            className={({ isActive }) => `flex h-11 items-center gap-4 rounded-xl px-3 text-[15px] hover:bg-fill ${isActive ? "font-bold" : "font-medium"}`}
          >
            <Icon name="settings" size={24} />
            Settings
          </NavLink>
        )}
      </div>
    </aside>
  );
}
