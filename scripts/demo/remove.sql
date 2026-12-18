-- Removes every piece of demo content added by migration 0005_demo_content.sql.
-- Real accounts and their own posts stay. Rev's two demo posts go too, because they are marked is_demo.
DELETE FROM posts WHERE is_demo = 1;
DELETE FROM posts WHERE author_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1);
UPDATE posts SET tagged_profile_id = NULL WHERE tagged_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1);
DELETE FROM request_messages WHERE request_id IN (SELECT id FROM requests WHERE from_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1) OR to_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1));
DELETE FROM requests WHERE from_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1) OR to_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1);
DELETE FROM moments WHERE owner_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1) OR subject_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1)
  OR connection_id IN (SELECT id FROM connections WHERE owner_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1) OR contact_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1));
DELETE FROM connections WHERE owner_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1) OR contact_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1);
DELETE FROM feelings WHERE rater_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1) OR business_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1);
DELETE FROM reactions WHERE profile_id IN (SELECT id FROM profiles WHERE is_demo = 1) OR target_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1);
DELETE FROM follows WHERE follower_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1) OR followed_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1);
DELETE FROM activity WHERE profile_id IN (SELECT id FROM profiles WHERE is_demo = 1) OR actor_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1);
DELETE FROM blocks WHERE blocker_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1) OR blocked_profile_id IN (SELECT id FROM profiles WHERE is_demo = 1);
DELETE FROM catalog_items WHERE profile_id IN (SELECT id FROM profiles WHERE is_demo = 1);
DELETE FROM profiles WHERE is_demo = 1;
-- The two shared demo accounts (migration 0008). Their sessions, uploads and any profile a visitor added go with them.
DELETE FROM users WHERE email IN ('personal@trial.com', 'business@trial.com');
