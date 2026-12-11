-- LetsCatchup v1.0: activity list, blocking, reports and rate limits.

CREATE TABLE activity (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  actor_profile_id TEXT REFERENCES profiles(id) ON DELETE CASCADE,
  ref_id TEXT,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  read_at INTEGER
);
CREATE INDEX activity_profile ON activity(profile_id, created_at);
CREATE INDEX activity_unread ON activity(profile_id, read_at);

CREATE TABLE blocks (
  blocker_profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  blocked_profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (blocker_profile_id, blocked_profile_id)
);
CREATE INDEX blocks_blocked ON blocks(blocked_profile_id);

CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  reporter_profile_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('profile','post','moment')),
  target_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved')),
  created_at INTEGER NOT NULL
);
CREATE INDEX reports_status ON reports(status, created_at);

-- Fixed-window counters: one row per bucket per window.
CREATE TABLE rate_limits (
  bucket TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (bucket, window_start)
);
