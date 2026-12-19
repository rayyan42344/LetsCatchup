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

/** Who can see a moment. Only me is the default; "seller" shares it with the business the moment is about. */
export const MOMENT_VISIBILITY = ["private", "seller", "public"] as const;
export type MomentVisibility = (typeof MOMENT_VISIBILITY)[number];
export type SellerApproval = "pending" | "approved" | "declined";

export const REACTION_EMOJIS = ["❤️", "😍", "🔥", "👏", "🤩", "😋", "🙏", "💯"] as const;
export type ReactionEmoji = (typeof REACTION_EMOJIS)[number];

export const POST_AUDIENCES = ["private", "met", "followers", "everyone"] as const;
export type PostAudience = (typeof POST_AUDIENCES)[number];
/** Who a business can post to. */
export const BUSINESS_POST_AUDIENCES = ["met", "followers", "everyone"] as const satisfies readonly PostAudience[];
/** Who a personal profile can post to. New personal posts start private. */
export const PERSONAL_POST_AUDIENCES = ["private", "followers", "everyone"] as const satisfies readonly PostAudience[];
export const POST_AUDIENCE_LABELS: Record<PostAudience, string> = {
  private: "Only me",
  met: "People I met",
  followers: "Followers",
  everyone: "Everyone",
};
/** Starter questions in a personal post box, so people know what to share. */
export const EXPERIENCE_PROMPTS = ["Who did you meet?", "What did you buy?", "Where did you go?", "How was the service?"] as const;

export const ORDER_MODES = ["same", "custom"] as const;
export const DELIVERY_MODES = ["collect", "courier"] as const;
export const PARTNER_KINDS = ["stock", "wholesale", "collaborate", "event"] as const;
export type PartnerKind = (typeof PARTNER_KINDS)[number];
export const PARTNER_KIND_LABELS: Record<PartnerKind, string> = {
  stock: "Stock my products",
  wholesale: "Wholesale",
  collaborate: "Collaborate",
  event: "Hire for an event",
};
export const REQUEST_STATUSES = ["pending", "accepted", "declined", "done", "cancelled"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const REPORT_TARGETS = ["profile", "post", "moment"] as const;
export type ReportTarget = (typeof REPORT_TARGETS)[number];

/** Upload limits by kind, in bytes. The API enforces them; the app checks first to save data. */
export const UPLOAD_LIMITS = { image: 2 * 1024 * 1024, audio: 4 * 1024 * 1024, video: 25 * 1024 * 1024 } as const;
export const VOICE_MAX_SECONDS = 120;
export const VIDEO_MAX_SECONDS = 30;

/** A feeling result is shown only once this many people have rated, so no one can be singled out. */
export const FEELING_MIN_RATINGS = 3;
export const FEELING_GOOD_AT = 60;

/** Share of ratings at or above "good", as a whole percent, or null while too few people have rated. */
export function feelingResult(values: number[]): { count: number; goodShare: number | null } {
  const count = values.length;
  if (count < FEELING_MIN_RATINGS) return { count, goodShare: null };
  const good = values.filter((v) => v >= FEELING_GOOD_AT).length;
  return { count, goodShare: Math.round((good / count) * 100) };
}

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
  coverKey?: string;
  /** A business's own card design (a photo or image of its printed card), shown in place of the built-in card. */
  cardImageKey?: string;
  verified: boolean;
  /** Only the fields this viewer may see. */
  contact: Partial<Record<ShareableField, string>>;
  /** Fields that exist but are hidden until the owner approves. */
  hiddenFields: ShareableField[];
  stats: ProfileStats;
}

export interface ProfileStats {
  followers: number;
  metInPerson: number;
  /** People who rated how the visit felt, and the share who felt good (null until enough ratings). */
  feeling?: { count: number; goodShare: number | null };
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
  selfieKey?: string;
  audioKey?: string;
  videoKey?: string;
  visibility: MomentVisibility;
  /** For a public moment with a photo or video: whether the business approved showing it. */
  sellerOk?: SellerApproval;
  chips: string[];
  place?: string;
  remindAt?: number;
  createdAt: number;
}

/** A moment as someone other than its owner sees it. */
export interface SharedMoment extends Moment {
  by: Pick<PublicProfile, "id" | "username" | "name" | "kind" | "logoKey">;
  about?: Pick<PublicProfile, "id" | "username" | "name" | "kind" | "logoKey">;
}

export interface ReactionSummary {
  total: number;
  counts: { emoji: ReactionEmoji; n: number }[];
  mine?: ReactionEmoji;
}

export interface Post {
  id: string;
  author: Pick<PublicProfile, "id" | "username" | "name" | "kind" | "logoKey" | "category">;
  text?: string;
  photoKey?: string;
  item?: { id: string; name: string; price?: number; currency?: string; photoKey?: string };
  audience: PostAudience;
  /** The one shop, business or person the post is about. */
  tag?: Pick<PublicProfile, "id" | "username" | "name" | "kind" | "logoKey">;
  /** What the app knows really happened between the author and the tagged profile. */
  proof?: { met: boolean; ordered: boolean };
  createdAt: number;
  mine: boolean;
}

export interface RequestMessage {
  id: string;
  fromMe: boolean;
  text?: string;
  deliveryFee?: number;
  currency?: string;
  paymentLink?: string;
  createdAt: number;
}

export interface TradeRequest {
  id: string;
  kind: "order" | "partner";
  status: RequestStatus;
  /** The side the viewer is on. */
  role: "buyer" | "seller";
  other: Pick<PublicProfile, "id" | "username" | "name" | "kind" | "logoKey">;
  met: boolean;
  item?: string;
  catalogItemId?: string;
  postId?: string;
  mode?: "same" | "custom";
  quantity?: number;
  delivery?: "collect" | "courier";
  giftWrap?: boolean;
  partnerKind?: PartnerKind;
  note?: string;
  createdAt: number;
  updatedAt: number;
  messages?: RequestMessage[];
}

/** A private chat between a seller and someone they met in person (one of them scanned the other's QR). */
export interface ChatMessage {
  id: string;
  fromMe: boolean;
  text: string;
  createdAt: number;
}

export interface Chat {
  id: string;
  other: Pick<PublicProfile, "id" | "username" | "name" | "kind" | "logoKey">;
  lastText?: string;
  lastFromMe: boolean;
  unread: boolean;
  /** True when one of them scanned the other's QR in person. */
  met?: boolean;
  /** A sample page from the app's demo content: nobody reads its messages. */
  sample?: boolean;
  /** Where and when they met in person, from the scan. */
  place?: string;
  metAt?: number;
  /** Either side has blocked the other: the chat stays readable but closed. */
  blocked?: boolean;
  /** The one who started can send this many more messages before the other side replies (absent when there is no limit). */
  sendsLeft?: number;
  updatedAt: number;
  messages?: ChatMessage[];
}

/** Someone you can start a chat with, and why: met in person, following, follower, saved (in your network) or saved_you. */
export interface ChatContact {
  profile: Pick<PublicProfile, "id" | "username" | "name" | "kind" | "logoKey" | "category">;
  reasons: ("met" | "following" | "follower" | "saved" | "saved_you")[];
  chatId?: string;
}

/** Someone who saved this business by scanning its QR in person, with their public profile. */
export interface Saver {
  profile: PublicProfile;
  metAt: number;
  place?: string;
  chatId?: string;
}

export type ActivityKind =
  | "order"
  | "partner"
  | "request_status"
  | "request_message"
  | "moment_shared"
  | "approval_asked"
  | "approval_given"
  | "follow"
  | "contact_request"
  | "contact_accepted"
  | "card_shared"
  | "tagged"
  | "chat_message";

export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  actor?: Pick<PublicProfile, "id" | "username" | "name" | "kind" | "logoKey">;
  refId?: string;
  text: string;
  createdAt: number;
  read: boolean;
}

export interface WalletEntry {
  id: string;
  status: ConnectionStatus;
  via: string;
  metAt: number;
  place?: string;
  /** Linked app profile, or null for a contact saved from a paper card. */
  profile: PublicProfile | null;
  paper?: {
    name: string;
    business?: string;
    phone?: string;
    email?: string;
    title?: string;
    whatsapp?: string;
    website?: string;
    instagram?: string;
    address?: string;
    other?: string;
  };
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
