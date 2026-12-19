-- Private chats between a business and someone they met in person (one of them scanned the other's QR).
-- Each pair has one chat. a_profile_id is always the smaller id, so the pair is stored one way only.
CREATE TABLE chats (
  id TEXT PRIMARY KEY,
  a_profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  b_profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  started_by TEXT NOT NULL,
  last_text TEXT,
  last_from TEXT,
  a_read_at INTEGER NOT NULL DEFAULT 0,
  b_read_at INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  CHECK (a_profile_id < b_profile_id)
);
CREATE UNIQUE INDEX chats_pair ON chats(a_profile_id, b_profile_id);
CREATE INDEX chats_a ON chats(a_profile_id, updated_at);
CREATE INDEX chats_b ON chats(b_profile_id, updated_at);

CREATE TABLE chat_messages (
  id TEXT PRIMARY KEY,
  chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  from_profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX chat_messages_chat ON chat_messages(chat_id, created_at);
