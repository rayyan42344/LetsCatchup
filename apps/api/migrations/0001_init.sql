-- LetsCatchup: initial schema (Cloudflare D1 / SQLite)

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL
);

CREATE TABLE login_codes (
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX login_codes_email ON login_codes(email, created_at);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);

CREATE TABLE profiles (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('personal','business','home')),
  username TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT,
  bio TEXT,
  phone TEXT,
  whatsapp TEXT,
  email TEXT,
  website TEXT,
  instagram TEXT,
  address TEXT,
  hours TEXT,
  event_name TEXT,
  stall TEXT,
  card_color TEXT NOT NULL DEFAULT 'ocean',
  card_layout TEXT NOT NULL DEFAULT 'classic',
  logo_key TEXT,
  visibility TEXT NOT NULL DEFAULT '{}',
  auto_accept INTEGER NOT NULL DEFAULT 0,
  verified INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX profiles_user ON profiles(user_id);
CREATE INDEX profiles_name ON profiles(name);

-- One row per "owner saved contact". A scan with mutual exchange makes two rows.
CREATE TABLE connections (
  id TEXT PRIMARY KEY,
  owner_profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  contact_profile_id TEXT REFERENCES profiles(id) ON DELETE CASCADE,
  -- accepted: owner sees the contact's approved fields; pending: name only until the contact approves
  status TEXT NOT NULL CHECK (status IN ('accepted','pending','declined')),
  via TEXT NOT NULL,
  met_at INTEGER NOT NULL,
  place TEXT,
  lat REAL,
  lng REAL,
  paper TEXT,
  client_id TEXT,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX connections_pair ON connections(owner_profile_id, contact_profile_id) WHERE contact_profile_id IS NOT NULL;
CREATE UNIQUE INDEX connections_client ON connections(owner_profile_id, client_id) WHERE client_id IS NOT NULL;
CREATE INDEX connections_contact ON connections(contact_profile_id, status);

CREATE TABLE moments (
  id TEXT PRIMARY KEY,
  connection_id TEXT NOT NULL REFERENCES connections(id) ON DELETE CASCADE,
  owner_profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  text TEXT,
  product TEXT,
  price REAL,
  currency TEXT,
  photo_key TEXT,
  chips TEXT NOT NULL DEFAULT '[]',
  place TEXT,
  lat REAL,
  lng REAL,
  remind_at INTEGER,
  client_id TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX moments_connection ON moments(connection_id, created_at);
CREATE UNIQUE INDEX moments_client ON moments(owner_profile_id, client_id) WHERE client_id IS NOT NULL;

CREATE TABLE catalog_items (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price REAL,
  currency TEXT,
  photo_key TEXT,
  position INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX catalog_profile ON catalog_items(profile_id, position);

CREATE TABLE follows (
  follower_profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  followed_profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (follower_profile_id, followed_profile_id)
);
CREATE INDEX follows_followed ON follows(followed_profile_id);

CREATE TABLE uploads (
  key TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content_type TEXT NOT NULL,
  size INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
