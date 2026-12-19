-- LetsCatchup v1.0: richer moments, feelings, reactions, posts, orders and partner requests.

-- Business pages get a cover photo for the shop-front layout.
ALTER TABLE profiles ADD COLUMN cover_key TEXT;

-- Moments: selfie, voice and video, who can see them, and the seller's approval for public media.
ALTER TABLE moments ADD COLUMN selfie_key TEXT;
ALTER TABLE moments ADD COLUMN audio_key TEXT;
ALTER TABLE moments ADD COLUMN video_key TEXT;
ALTER TABLE moments ADD COLUMN visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private','seller','public'));
-- NULL when no approval is needed; otherwise pending, approved or declined.
ALTER TABLE moments ADD COLUMN seller_ok TEXT CHECK (seller_ok IN ('pending','approved','declined'));
-- The business or person the moment is about, copied from the connection so the seller can find it.
ALTER TABLE moments ADD COLUMN subject_profile_id TEXT REFERENCES profiles(id) ON DELETE SET NULL;
CREATE INDEX moments_subject ON moments(subject_profile_id, visibility, created_at);
CREATE INDEX moments_owner_public ON moments(owner_profile_id, visibility, created_at);

-- One slider value per visitor who met the business in person; changeable.
CREATE TABLE feelings (
  rater_profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  business_profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  value INTEGER NOT NULL CHECK (value BETWEEN 0 AND 100),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (rater_profile_id, business_profile_id)
);
CREATE INDEX feelings_business ON feelings(business_profile_id);

-- One emoji per person per page.
CREATE TABLE reactions (
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  target_profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  emoji TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (profile_id, target_profile_id)
);
CREATE INDEX reactions_target ON reactions(target_profile_id, emoji);

CREATE TABLE posts (
  id TEXT PRIMARY KEY,
  author_profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  text TEXT,
  photo_key TEXT,
  catalog_item_id TEXT REFERENCES catalog_items(id) ON DELETE SET NULL,
  audience TEXT NOT NULL CHECK (audience IN ('met','followers','everyone')),
  created_at INTEGER NOT NULL
);
CREATE INDEX posts_author ON posts(author_profile_id, created_at);
CREATE INDEX posts_created ON posts(created_at);

-- Orders and partner requests share one inbox, statuses and message thread.
CREATE TABLE requests (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('order','partner')),
  from_profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  to_profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined','done','cancelled')),
  item TEXT,
  catalog_item_id TEXT REFERENCES catalog_items(id) ON DELETE SET NULL,
  post_id TEXT REFERENCES posts(id) ON DELETE SET NULL,
  mode TEXT,
  quantity INTEGER,
  delivery TEXT,
  gift_wrap INTEGER NOT NULL DEFAULT 0,
  partner_kind TEXT,
  note TEXT,
  client_id TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX requests_to ON requests(to_profile_id, updated_at);
CREATE INDEX requests_from ON requests(from_profile_id, updated_at);
CREATE UNIQUE INDEX requests_client ON requests(from_profile_id, client_id) WHERE client_id IS NOT NULL;

CREATE TABLE request_messages (
  id TEXT PRIMARY KEY,
  request_id TEXT NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  from_profile_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  text TEXT,
  delivery_fee REAL,
  currency TEXT,
  payment_link TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX request_messages_request ON request_messages(request_id, created_at);

-- Moments saved before this migration: copy who they are about from their connection.
UPDATE moments SET subject_profile_id = (SELECT contact_profile_id FROM connections WHERE connections.id = moments.connection_id);
