export interface Env {
  DB: D1Database;
  MEDIA: R2Bucket;
  ASSETS: Fetcher;
  SESSION_SECRET: string;
  APP_NAME: string;
  EMAIL_FROM: string;
  DEV_SHOW_CODES?: string;
  RESEND_API_KEY?: string;
  /** Comma-separated emails that may open the report review list. */
  ADMIN_EMAILS?: string;
  /** Writes allowed per user per minute (default 60). */
  WRITE_LIMIT_PER_MINUTE?: string;
  /** "off" closes the two demo accounts (personal@trial.com, business@trial.com). On when unset. */
  DEMO_LOGIN?: string;
  /** Workers AI, used to read photos of paper business cards. */
  AI?: { run(model: string, input: Record<string, unknown>): Promise<unknown> };
}

export interface SessionUser {
  id: string;
  email: string;
  /** One of the shared demo accounts. */
  demo?: boolean;
  /** A short id for this sign-in, used to count demo visitors' limits one by one. */
  sid?: string;
}

export interface ProfileRow {
  id: string;
  user_id: string | null;
  kind: "personal" | "business" | "home";
  username: string;
  name: string;
  category: string | null;
  bio: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  website: string | null;
  instagram: string | null;
  address: string | null;
  hours: string | null;
  event_name: string | null;
  stall: string | null;
  card_color: string;
  card_layout: string;
  logo_key: string | null;
  cover_key: string | null;
  /** A business's own card design, shown in place of the built-in card. */
  card_image_key: string | null;
  visibility: string;
  auto_accept: number;
  verified: number;
  created_at: number;
}

export interface ConnectionRow {
  id: string;
  owner_profile_id: string;
  contact_profile_id: string | null;
  status: "accepted" | "pending" | "declined";
  via: string;
  met_at: number;
  place: string | null;
  lat: number | null;
  lng: number | null;
  paper: string | null;
  client_id: string | null;
  created_at: number;
}

export interface MomentRow {
  id: string;
  connection_id: string;
  owner_profile_id: string;
  text: string | null;
  product: string | null;
  price: number | null;
  currency: string | null;
  photo_key: string | null;
  selfie_key: string | null;
  audio_key: string | null;
  video_key: string | null;
  visibility: "private" | "seller" | "public";
  seller_ok: "pending" | "approved" | "declined" | null;
  subject_profile_id: string | null;
  chips: string;
  place: string | null;
  lat: number | null;
  lng: number | null;
  remind_at: number | null;
  client_id: string | null;
  created_at: number;
}

export type AppEnv = {
  Bindings: Env;
  Variables: { user: SessionUser; profile: ProfileRow };
};
