-- Personal profiles can post experiences: a shop they visited, someone they met, a trade or a purchase.
-- Posts gain a 'private' audience (only the author) and an optional tag of one profile.
-- SQLite can't change a CHECK constraint in place, so the table is rebuilt. Dropping the old table
-- would clear requests.post_id (ON DELETE SET NULL), so those links are kept aside and put back.
PRAGMA defer_foreign_keys = true;

CREATE TABLE _keep_request_posts AS SELECT id, post_id FROM requests WHERE post_id IS NOT NULL;

CREATE TABLE posts_new (
  id TEXT PRIMARY KEY,
  author_profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  text TEXT,
  photo_key TEXT,
  catalog_item_id TEXT REFERENCES catalog_items(id) ON DELETE SET NULL,
  audience TEXT NOT NULL CHECK (audience IN ('private','met','followers','everyone')),
  tagged_profile_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL
);
INSERT INTO posts_new (id, author_profile_id, text, photo_key, catalog_item_id, audience, created_at)
  SELECT id, author_profile_id, text, photo_key, catalog_item_id, audience, created_at FROM posts;

DROP TABLE posts;
ALTER TABLE posts_new RENAME TO posts;
CREATE INDEX posts_author ON posts(author_profile_id, created_at);
CREATE INDEX posts_created ON posts(created_at);
CREATE INDEX posts_tagged ON posts(tagged_profile_id, created_at) WHERE tagged_profile_id IS NOT NULL;

UPDATE requests SET post_id = (SELECT k.post_id FROM _keep_request_posts k WHERE k.id = requests.id)
  WHERE id IN (SELECT id FROM _keep_request_posts);
DROP TABLE _keep_request_posts;
