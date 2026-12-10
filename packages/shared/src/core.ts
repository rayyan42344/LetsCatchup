/** Constants, types and helpers with no runtime dependencies, safe for the browser bundle. */

/** Kinds of profile one login can hold. */
export const PROFILE_KINDS = ["personal", "business", "home"] as const;
export type ProfileKind = (typeof PROFILE_KINDS)[number];

/** Who may see a contact field. Name, photo and username are always public. */
export const VISIBILITY = ["public", "approval", "private"] as const;
export type Visibility = (typeof VISIBILITY)[number];

export const SHAREABLE_FIELDS = ["phone", "whatsapp", "email", "website", "instagram", "address"] as const;
export type ShareableField = (typeof SHAREABLE_FIELDS)[number];

export const CARD_COLORS = ["ink", "ocean", "forest", "rose", "paper", "spice"] as const;
export type CardColor = (typeof CARD_COLORS)[number];

export const CARD_LAYOUTS = ["classic", "centred", "minimal"] as const;
export type CardLayout = (typeof CARD_LAYOUTS)[number];

export const QUICK_CHIPS = ["Loved it", "Follow up", "Bought", "Gift idea"] as const;

export type VisibilityMap = Partial<Record<ShareableField, Visibility>>;

export const defaultVisibility = (kind: ProfileKind): Required<VisibilityMap> =>
  kind === "personal"
    ? { phone: "approval", whatsapp: "approval", email: "approval", website: "public", instagram: "public", address: "private" }
    : { phone: "public", whatsapp: "public", email: "public", website: "public", instagram: "public", address: "public" };

export interface PublicProfile {
  id: string;
  kind: ProfileKind;
  username: string;
  name: string;
  category?: string;
  bio?: string;
  hours?: string;
  eventName?: string;
  stall?: string;
  cardColor: CardColor;
  cardLayout: CardLayout;
  logoKey?: string;
  verified: boolean;
  /** Only the fields this viewer may see. */
  contact: Partial<Record<ShareableField, string>>;
  /** Fields that exist but are hidden until the owner approves. */
  hiddenFields: ShareableField[];
  stats: { followers: number; metInPerson: number };
}

export interface OwnProfile extends Omit<PublicProfile, "contact" | "hiddenFields"> {
  phone?: string;
  whatsapp?: string;
  email?: string;
  website?: string;
  instagram?: string;
  address?: string;
  visibility: Required<VisibilityMap>;
  autoAccept: boolean;
}

export type ConnectionStatus = "accepted" | "pending" | "declined";

export interface Moment {
  id: string;
  connectionId: string;
  text?: string;
  product?: string;
  price?: number;
  currency?: string;
  photoKey?: string;
  chips: string[];
  place?: string;
  remindAt?: number;
  createdAt: number;
}

export interface WalletEntry {
  id: string;
  status: ConnectionStatus;
  via: string;
  metAt: number;
  place?: string;
  /** Linked app profile, or null for a contact saved from a paper card. */
  profile: PublicProfile | null;
  paper?: { name: string; business?: string; phone?: string; email?: string };
  momentCount: number;
  lastMoment?: Moment;
}

export interface ContactDetail extends WalletEntry {
  moments: Moment[];
}

export interface IncomingRequest {
  id: string;
  from: PublicProfile;
  metAt: number;
  place?: string;
}

export const displayName = (e: Pick<WalletEntry, "profile" | "paper">) =>
  e.profile?.name ?? e.paper?.business ?? e.paper?.name ?? "Unknown";

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w))
    .slice(0, 2)
    .map((w) => [...w][0]?.toUpperCase() ?? "")
    .join("") || "?";
