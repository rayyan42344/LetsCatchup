export interface Env {
  DB: D1Database;
  MEDIA: R2Bucket;
  ASSETS: Fetcher;
  SESSION_SECRET: string;
  APP_NAME: string;
  EMAIL_FROM: string;
  DEV_SHOW_CODES?: string;
  RESEND_API_KEY?: string;
}

export interface SessionUser {
  id: string;
  email: string;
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
